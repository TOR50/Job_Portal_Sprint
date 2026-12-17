using JobCatalogService.Application.Interfaces;
using JobCatalogService.Domain.Entities;
using JobCatalogService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace JobCatalogService.Infrastructure.Repositories;

public class JobRepository(JobDbContext db) : IJobRepository
{
    public Task<Job?> GetByIdAsync(Guid id) =>
        db.Jobs.FindAsync(id).AsTask();

    public Task<Job?> GetByIdWithCompanyAsync(Guid id) =>
        db.Jobs.Include(j => j.Company).FirstOrDefaultAsync(j => j.Id == id);

    public Task<List<Job>> GetByRecruiterIdAsync(Guid recruiterId) =>
        db.Jobs
            .Include(j => j.Company)
            .Where(j => j.PostedByRecruiterId == recruiterId)
            .OrderByDescending(j => j.CreatedAt)
            .ToListAsync();

    public Task<List<Job>> GetByCompanyIdAsync(Guid companyId, string moderationStatus = "Approved") =>
        db.Jobs
            .Include(j => j.Company)
            .Where(j => j.CompanyId == companyId && j.ModerationStatus == moderationStatus)
            .ToListAsync();

    /// <summary>
    /// DB fallback search — used when Elasticsearch is unavailable.
    /// Supports keyword (title/description/company), location, jobType (comma-separated), salary range, pagination, and sort.
    /// </summary>
    public async Task<(List<Job> Items, int Total)> SearchAsync(
        string? q, string? location, string? jobType,
        decimal? salaryMin, decimal? salaryMax,
        int page, int limit, string sort = "newest")
    {
        var query = db.Jobs
            .Include(j => j.Company)
            .Where(j => j.ModerationStatus == "Approved")
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(q))
        {
            var lower = q.ToLower();
            query = query.Where(j =>
                j.Title.ToLower().Contains(lower) ||
                j.Description.ToLower().Contains(lower) ||
                j.Company.Name.ToLower().Contains(lower));
        }

        if (!string.IsNullOrWhiteSpace(location))
        {
            var lower = location.ToLower();
            query = query.Where(j => j.Location.ToLower().Contains(lower));
        }

        if (!string.IsNullOrWhiteSpace(jobType))
        {
            var types = jobType.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            if (types.Length > 0)
                query = query.Where(j => types.Contains(j.JobType));
        }

        if (salaryMin.HasValue)
            query = query.Where(j => j.SalaryMax == null || j.SalaryMax >= salaryMin.Value);

        if (salaryMax.HasValue)
            query = query.Where(j => j.SalaryMin == null || j.SalaryMin <= salaryMax.Value);

        var total = await query.CountAsync();

        query = sort == "oldest"
            ? query.OrderBy(j => j.CreatedAt)
            : query.OrderByDescending(j => j.CreatedAt);

        var items = await query
            .Skip((page - 1) * limit)
            .Take(limit)
            .ToListAsync();

        return (items, total);
    }

    public async Task AddAsync(Job job) => await db.Jobs.AddAsync(job);

    public Task UpdateAsync(Job job)
    {
        db.Jobs.Update(job);
        return Task.CompletedTask;
    }

    public Task DeleteAsync(Job job)
    {
        db.Jobs.Remove(job);
        return Task.CompletedTask;
    }

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
