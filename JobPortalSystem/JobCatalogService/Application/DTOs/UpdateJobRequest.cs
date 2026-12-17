namespace JobCatalogService.Application.DTOs;

public class UpdateJobRequest
{
    public string? Title { get; set; }
    public string? Description { get; set; }
    public string? Location { get; set; }
    /// <summary>Optional list of locations. When provided, Location is set to the comma-joined value.</summary>
    public List<string>? Locations { get; set; }
    public string? JobType { get; set; }
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
}
