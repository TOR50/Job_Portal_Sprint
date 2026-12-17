namespace AdminService.Application.DTOs;
public class AuditLogResponse
{
    public Guid Id { get; set; }
    public Guid AdminId { get; set; }
    public string? AdminName { get; set; }
    public string Action { get; set; } = string.Empty;
    public string TargetType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public string? Details { get; set; }
    public DateTime CreatedAt { get; set; }
}
