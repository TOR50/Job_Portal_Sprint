namespace NotificationService.Application.DTOs;

/// <summary>Published by ApplicationService when an application status changes.</summary>
public class ApplicationStatusChangedEvent
{
    public Guid ApplicationId { get; set; }
    public Guid JobSeekerId { get; set; }
    public Guid JobId { get; set; }
    public string OldStatus { get; set; } = string.Empty;
    public string NewStatus { get; set; } = string.Empty;
    public string? JobTitle { get; set; }
    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Published by AdminService when a job is approved or flagged.</summary>
public class JobModerationEvent
{
    public Guid JobId { get; set; }
    public Guid RecruiterId { get; set; }
    public string JobTitle { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty; // "Approved" | "Flagged"
    public string? Reason { get; set; }
    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Published by IdentityService when a new user registers.</summary>
public class UserRegisteredEvent
{
    public Guid UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public DateTime RegisteredAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Published by AdminService when a user is deleted.</summary>
public class UserDeletedEvent
{
    public Guid UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public Guid AdminId { get; set; }
    public DateTime DeletedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Published by JobCatalogService when a new job is submitted for moderation.</summary>
public class JobSubmittedEvent
{
    public Guid JobId { get; set; }
    public Guid RecruiterId { get; set; }
    public string JobTitle { get; set; } = string.Empty;
    public string CompanyName { get; set; } = string.Empty;
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
}
