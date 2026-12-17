using JobCatalogService.Application.Interfaces;
using JobCatalogService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace JobCatalogService.Infrastructure.Services;

/// <summary>
/// Startup hosted service that reconciles the Elasticsearch jobs index with the database.
///
/// Strategy (Option C + A):
///   1. Fetch all approved jobs from DB.
///   2. Bulk-index them into ES (upsert — safe to re-run).
///   3. Fetch every document ID currently in the ES index.
///   4. Compute the orphan set: IDs in ES that are NOT in the DB approved set.
///   5. Bulk-delete the orphans from ES.
///
/// This handles:
///   - Jobs deleted directly from the database (bypassing the API).
///   - Jobs deleted via the Admin service (which has no ES hook).
///   - Failed fire-and-forget RemoveJobAsync calls from previous runs.
///   - Any other source of ES/DB drift.
/// </summary>
public class JobSyncService(IServiceProvider services, ILogger<JobSyncService> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<JobDbContext>();
            var es = scope.ServiceProvider.GetRequiredService<IElasticsearchService>();

            if (!await es.IsAvailableAsync())
            {
                logger.LogWarning("Elasticsearch unavailable at startup — skipping reconciliation");
                return;
            }

            // Step 1: load all approved jobs from DB
            var approvedJobs = await db.Jobs
                .Include(j => j.Company)
                .Where(j => j.ModerationStatus == "Approved")
                .ToListAsync(cancellationToken);

            var dbApprovedIds = approvedJobs
                .Select(j => j.Id.ToString())
                .ToHashSet();

            logger.LogInformation("Reconciliation: {Count} approved jobs in DB", approvedJobs.Count);

            // Step 2: upsert all approved jobs into ES
            var jobsToIndex = approvedJobs
                .Select(j => (j, j.Company?.Name ?? "Unknown"))
                .ToList();

            await es.BulkIndexAsync(jobsToIndex);

            // Step 3: get every ID currently in the ES index
            var esIds = await es.GetAllIndexedIdsAsync();
            logger.LogInformation("Reconciliation: {Count} documents currently in ES index", esIds.Count);

            // Step 4: find orphans — in ES but not in DB approved set
            var orphanIds = esIds.Except(dbApprovedIds).ToList();

            if (orphanIds.Count == 0)
            {
                logger.LogInformation("Reconciliation complete: ES index is clean, no orphans found");
                return;
            }

            logger.LogWarning("Reconciliation: found {Count} orphaned documents in ES — deleting", orphanIds.Count);

            // Step 5: bulk-delete orphans
            await es.BulkDeleteAsync(orphanIds);

            logger.LogInformation("Reconciliation complete: {Indexed} jobs indexed, {Deleted} orphans removed",
                approvedJobs.Count, orphanIds.Count);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Job sync/reconciliation failed on startup — Elasticsearch may be unavailable");
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
