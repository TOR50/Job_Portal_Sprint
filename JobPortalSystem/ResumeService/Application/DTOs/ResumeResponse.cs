namespace ResumeService.Application.DTOs;

public class ResumeResponse
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string TemplateId { get; set; } = string.Empty;
    public string? Certifications { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
