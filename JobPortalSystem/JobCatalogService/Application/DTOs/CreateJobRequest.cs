namespace JobCatalogService.Application.DTOs;

public class CreateJobRequest
{
    public Guid CompanyId { get; set; }       // optional if CompanyName provided
    public string? CompanyName { get; set; }  // auto-creates company if CompanyId not given
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    /// <summary>Optional list of locations. When provided, Location is set to the comma-joined value.</summary>
    public List<string>? Locations { get; set; }
    public string JobType { get; set; } = string.Empty;
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
}
