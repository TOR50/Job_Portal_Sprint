namespace ApplicationService.Application.DTOs;

/// <summary>
/// Fields the client is allowed to supply when applying to a job.
/// RecruiterId, JobTitle, and Email are resolved server-side and must NOT be accepted from the client.
/// </summary>
public class CreateApplicationRequest
{
    public Guid JobId { get; set; }
    public string? CoverLetter { get; set; }
    public string PhoneNumber { get; set; } = string.Empty;
    public Guid? ResumeId { get; set; }
}
