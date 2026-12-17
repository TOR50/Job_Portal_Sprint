namespace PaymentService.Domain.Entities;

/// <summary>
/// Tracks resources (resumes, contacts) that a recruiter has already paid to unlock,
/// preventing double-charging on repeat views.
/// </summary>
public class UnlockRecord
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>The recruiter who paid for access.</summary>
    public Guid RecruiterId { get; set; }

    /// <summary>The resource that was unlocked (e.g. a resume ID or job seeker ID).</summary>
    public Guid ResourceId { get; set; }

    /// <summary>The type of resource: "ResumeView", "ResumePdfDownload", "ContactUnlock".</summary>
    public string ResourceType { get; set; } = string.Empty;

    public DateTime UnlockedAt { get; set; } = DateTime.UtcNow;
}
