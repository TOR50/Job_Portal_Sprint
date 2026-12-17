using JobCatalogService.Domain.Entities;

namespace JobCatalogService.Application.Interfaces;

public interface IJobRepository
{
    Task<Job?> GetByIdAsync(Guid id);
    Task<Job?> GetByIdWithCompanyAsync(Guid id);
    Task<List<Job>> GetByRecruiterIdAsync(Guid recruiterId);
    Task<List<Job>> GetByCompanyIdAsync(Guid companyId, string moderationStatus = "Approved");
    Task<(List<Job> Items, int Total)> SearchAsync(string? q, string? location, string? jobType, decimal? salaryMin, decimal? salaryMax, int page, int limit, string sort = "newest");
    Task AddAsync(Job job);
    Task UpdateAsync(Job job);
    Task DeleteAsync(Job job);
    Task SaveChangesAsync();
}
