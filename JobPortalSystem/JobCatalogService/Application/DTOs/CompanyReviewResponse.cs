namespace JobCatalogService.Application.DTOs;

public class CompanyReviewResponse
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Guid ReviewerId { get; set; }
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public bool IsApproved { get; set; }
    public DateTime CreatedAt { get; set; }
}
