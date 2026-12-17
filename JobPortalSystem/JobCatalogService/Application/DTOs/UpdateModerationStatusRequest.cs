namespace JobCatalogService.Application.DTOs;

public class UpdateModerationStatusRequest
{
    public string Status { get; set; } = string.Empty; // "Pending"|"Approved"|"Flagged"
}
