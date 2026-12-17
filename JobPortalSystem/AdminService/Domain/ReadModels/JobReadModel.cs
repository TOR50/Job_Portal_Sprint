namespace AdminService.Domain.ReadModels;

public class JobReadModel
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Guid PostedByRecruiterId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string JobType { get; set; } = string.Empty;
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
    public string ModerationStatus { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Navigation — populated via join in JobReadDbContext
    public CompanyReadModel? Company { get; set; }
}

public class CompanyReadModel
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
}
