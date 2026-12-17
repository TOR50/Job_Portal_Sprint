using ApplicationService.Application.Interfaces;
using ApplicationService.Domain.Enums;
using ApplicationService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using AppEntity = ApplicationService.Domain.Entities.Application;

namespace ApplicationService.Infrastructure.Repositories;

public class ApplicationRepository(ApplicationDbContext db) : IApplicationRepository
{
    public Task<AppEntity?> GetByIdAsync(Guid id) =>
        db.Applications.FindAsync(id).AsTask();

    public Task<bool> ExistsAsync(Guid jobSeekerId, Guid jobId) =>
        db.Applications.AnyAsync(a => a.JobSeekerId == jobSeekerId && a.JobId == jobId);

    public Task<List<AppEntity>> GetByJobSeekerIdAsync(Guid jobSeekerId) =>
        db.Applications.Where(a => a.JobSeekerId == jobSeekerId).ToListAsync();

    public Task<List<AppEntity>> GetByJobIdAsync(Guid jobId, ApplicationStatus? status = null, bool? shortlisted = null)
    {
        var query = db.Applications.Where(a => a.JobId == jobId);
        if (status.HasValue)
            query = query.Where(a => a.Status == status.Value);
        if (shortlisted.HasValue && shortlisted.Value)
            query = query.Where(a => a.Status == ApplicationStatus.Shortlisted);
        return query.ToListAsync();
    }

    public Task<List<AppEntity>> GetAllAsync(Guid? jobId = null)
    {
        var query = db.Applications.AsQueryable();
        if (jobId.HasValue)
            query = query.Where(a => a.JobId == jobId.Value);
        return query.OrderByDescending(a => a.AppliedAt).ToListAsync();
    }

    public Task<List<AppEntity>> GetByRecruiterAsync(Guid recruiterId, Guid? jobId = null)
    {
        var query = db.Applications.Where(a => a.RecruiterId == recruiterId);
        if (jobId.HasValue)
            query = query.Where(a => a.JobId == jobId.Value);
        return query.OrderByDescending(a => a.AppliedAt).ToListAsync();
    }

    public Task<Dictionary<Guid, int>> GetCountsByRecruiterAsync(Guid recruiterId) =>
        db.Applications
            .Where(a => a.RecruiterId == recruiterId)
            .GroupBy(a => a.JobId)
            .Select(g => new { JobId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.JobId, x => x.Count);

    public async Task AddAsync(AppEntity application) =>
        await db.Applications.AddAsync(application);

    public Task UpdateAsync(AppEntity application)
    {
        db.Applications.Update(application);
        return Task.CompletedTask;
    }

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
