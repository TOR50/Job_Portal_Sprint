namespace PaymentService.Application.DTOs;

public class UnlockStatusRequest
{
    public List<Guid> ResourceIds { get; set; } = new();

    /// <summary>The resource type to check: "ResumeView", "ResumePdfDownload", "ContactUnlock".</summary>
    public string? ResourceType { get; set; } = "ResumeView";
}
