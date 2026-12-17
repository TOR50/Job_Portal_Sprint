using JobCatalogService.Domain.Entities;

namespace JobCatalogService.Application.Interfaces;

public interface IElasticsearchService
{
    Task IndexJobAsync(Job job, string companyName);
    Task UpdateJobAsync(Job job, string companyName);
    Task RemoveJobAsync(Guid jobId);
    Task<(IEnumerable<JobSearchResult> Items, long Total)> SearchAsync(string? q, string? location, string? jobType, decimal? salaryMin, decimal? salaryMax, int page, int limit, string? sort = "newest");
    Task<bool> IsAvailableAsync();
    Task BulkIndexAsync(IEnumerable<(Job job, string companyName)> jobs);
    /// <summary>Returns all document IDs currently stored in the jobs index.</summary>
    Task<HashSet<string>> GetAllIndexedIdsAsync();
    /// <summary>Deletes all documents whose IDs are in the given set.</summary>
    Task BulkDeleteAsync(IEnumerable<string> ids);
}

public class JobSearchResult
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string JobType { get; set; } = string.Empty;
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
