namespace NotificationService.Domain.Entities;

public class Notification
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>The user this notification belongs to. Null = broadcast to all Admins.</summary>
    public Guid? UserId { get; set; }

    /// <summary>Target role when UserId is null (e.g. "Admin").</summary>
    public string? TargetRole { get; set; }

    public string Type { get; set; } = string.Empty;   // e.g. "ApplicationStatusChanged"
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;

    /// <summary>Optional deep-link for the frontend.</summary>
    public string? Link { get; set; }

    public bool IsRead { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
