namespace ApplicationService.Application.DTOs;

public class ApplicationResponse
{
    public Guid Id { get; set; }
    public Guid JobSeekerId { get; set; }
    public Guid JobId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? CoverLetter { get; set; }
    public string PhoneNumber { get; set; } = string.Empty;
    public Guid? ResumeId { get; set; }
    public string JobSeekerEmail { get; set; } = string.Empty;
    public string? ApplicantName { get; set; }
    public string? JobTitle { get; set; }
    public DateTime AppliedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
