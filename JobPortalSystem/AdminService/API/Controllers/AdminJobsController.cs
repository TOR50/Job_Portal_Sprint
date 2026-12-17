using AdminService.API.Common;
using AdminService.Application.DTOs;
using AdminService.Application.Interfaces;
using AdminService.Domain.Entities;
using AdminService.Infrastructure.Persistence;
using AdminService.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Net.Http.Json;
using System.Security.Claims;

namespace AdminService.API.Controllers;

[ApiController]
[Route("admin/jobs")]
[Authorize(Roles = "Admin")]
public class AdminJobsController(
    IAuditLogRepository auditLogRepo,
    JobReadDbContext jobDb,
    IdentityReadDbContext identityDb,
    AdminEventPublisher eventPublisher,
    IHttpClientFactory httpClientFactory) : ControllerBase
{
    private Guid GetAdminId() => Guid.Parse(
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

    private JobModerationResponse MapJob(Domain.ReadModels.JobReadModel j,
        Dictionary<Guid, string> recruiterNames) => new()
    {
        Id = j.Id,
        CompanyId = j.CompanyId,
        PostedByRecruiterId = j.PostedByRecruiterId,
        Title = j.Title,
        Description = j.Description,
        CompanyName = j.Company?.Name ?? j.CompanyId.ToString(),
        PostedBy = recruiterNames.TryGetValue(j.PostedByRecruiterId, out var name) ? name : null,
        Location = j.Location,
        JobType = j.JobType,
        SalaryMin = j.SalaryMin,
        SalaryMax = j.SalaryMax,
        ModerationStatus = j.ModerationStatus,
        CreatedAt = j.CreatedAt
    };

    private async Task<Dictionary<Guid, string>> GetRecruiterNamesAsync(IEnumerable<Guid> recruiterIds)
    {
        var ids = recruiterIds.Distinct().ToList();
        if (!ids.Any()) return new Dictionary<Guid, string>();
        var users = await identityDb.Users
            .Where(u => ids.Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName, u.Email })
            .ToListAsync();
        return users.ToDictionary(u => u.Id, u => u.DisplayName ?? u.Email);
    }

    /// <summary>Get all jobs with optional status filter.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllJobs([FromQuery] string? status = null)
    {
        var query = jobDb.Jobs.Include(j => j.Company).AsQueryable();
        if (!string.IsNullOrEmpty(status))
            query = query.Where(j => j.ModerationStatus == status);

        var jobs = await query.OrderByDescending(j => j.CreatedAt).ToListAsync();
        var recruiterNames = await GetRecruiterNamesAsync(jobs.Select(j => j.PostedByRecruiterId));
        var response = jobs.Select(j => MapJob(j, recruiterNames)).ToList();
        return Ok(ResponseEnvelope<object>.Ok(response, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get jobs pending moderation.</summary>
    [HttpGet("moderation-queue")]
    public async Task<IActionResult> GetModerationQueue()
    {
        var jobs = await jobDb.Jobs.Include(j => j.Company)
            .Where(j => j.ModerationStatus == "Pending")
            .OrderByDescending(j => j.CreatedAt)
            .ToListAsync();
        var recruiterNames = await GetRecruiterNamesAsync(jobs.Select(j => j.PostedByRecruiterId));
        var response = jobs.Select(j => MapJob(j, recruiterNames)).ToList();
        return Ok(ResponseEnvelope<object>.Ok(response, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Approve a job listing.</summary>
    [HttpPost("{jobId:guid}/approve")]
    public async Task<IActionResult> ApproveJob(Guid jobId)
    {
        var traceId = HttpContext.TraceIdentifier;
        var job = await jobDb.Jobs.FindAsync(jobId);
        if (job == null) return NotFound(ResponseEnvelope<object>.Fail("Job not found.", traceId));

        job.ModerationStatus = "Approved";
        job.UpdatedAt = DateTime.UtcNow;
        await jobDb.SaveChangesAsync();

        await auditLogRepo.AddAsync(new AuditLog
        {
            AdminId = GetAdminId(), Action = "ApproveJob", TargetType = "Job", TargetId = jobId
        });
        await auditLogRepo.SaveChangesAsync();

        // Sync moderation status to JobCatalogService so Elasticsearch is updated
        _ = SyncModerationStatusAsync(jobId, "Approved");

        // Notify the recruiter their job was approved
        eventPublisher.Publish("job.moderation.approved", new
        {
            JobId = jobId,
            RecruiterId = job.PostedByRecruiterId,
            JobTitle = job.Title,
            Action = "Approved",
            OccurredAt = DateTime.UtcNow
        });

        return Ok(ResponseEnvelope<object>.Ok(new { jobId, status = "Approved" }, traceId: traceId));
    }

    /// <summary>Flag a job listing.</summary>
    [HttpPost("{jobId:guid}/flag")]
    public async Task<IActionResult> FlagJob(Guid jobId, [FromBody] FlagJobRequest? req = null)
    {
        var traceId = HttpContext.TraceIdentifier;
        var job = await jobDb.Jobs.FindAsync(jobId);
        if (job == null) return NotFound(ResponseEnvelope<object>.Fail("Job not found.", traceId));

        job.ModerationStatus = "Flagged";
        job.UpdatedAt = DateTime.UtcNow;
        await jobDb.SaveChangesAsync();

        await auditLogRepo.AddAsync(new AuditLog
        {
            AdminId = GetAdminId(),
            Action = "FlagJob",
            TargetType = "Job",
            TargetId = jobId,
            Details = req?.Reason != null ? $"{{\"reason\":\"{req.Reason}\"}}" : null
        });
        await auditLogRepo.SaveChangesAsync();

        // Sync moderation status to JobCatalogService so Elasticsearch is updated
        _ = SyncModerationStatusAsync(jobId, "Flagged");

        // Notify the recruiter their job was flagged
        eventPublisher.Publish("job.moderation.flagged", new
        {
            JobId = jobId,
            RecruiterId = job.PostedByRecruiterId,
            JobTitle = job.Title,
            Action = "Flagged",
            Reason = req?.Reason,
            OccurredAt = DateTime.UtcNow
        });

        return Ok(ResponseEnvelope<object>.Ok(new { jobId, status = "Flagged" }, traceId: traceId));
    }

    /// <summary>
    /// Fire-and-forget: notify JobCatalogService of the new moderation status so it can update Elasticsearch.
    /// Runs in background — failures are logged but do not affect the admin response.
    /// </summary>
    private async Task SyncModerationStatusAsync(Guid jobId, string status)
    {
        try
        {
            var client = httpClientFactory.CreateClient("jobcatalog");
            var response = await client.PatchAsJsonAsync($"/jobs/{jobId}/status", new { status });
            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync();
                // Log at Warning level — JobSyncService will reconcile on next restart
                Console.Error.WriteLine($"[AdminService] SyncModerationStatus failed for job {jobId}: HTTP {(int)response.StatusCode} — {body}");
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[AdminService] SyncModerationStatus exception for job {jobId}: {ex.Message}");
            /* best-effort — JobSyncService will reconcile on next restart */
        }
    }
}

public record FlagJobRequest(string? Reason);
