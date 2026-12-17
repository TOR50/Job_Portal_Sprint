using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NotificationService.API.Common;
using NotificationService.Application.DTOs;
using NotificationService.Application.Interfaces;

namespace NotificationService.API.Controllers;

[ApiController]
[Route("notifications")]
[Authorize]
public class NotificationsController(
    INotificationRepository repo,
    ILogger<NotificationsController> logger) : ControllerBase
{
    /// <summary>Get notifications for the current user (last 50).</summary>
    [HttpGet]
    public async Task<IActionResult> GetNotifications([FromQuery] int limit = 50)
    {
        var userId = User.GetUserIdFromClaims();
        var role = User.GetRoleFromClaims();
        var notifications = await repo.GetForUserAsync(userId, role, Math.Clamp(limit, 1, 100));
        var response = notifications.Select(n => new NotificationResponse
        {
            Id = n.Id,
            Type = n.Type,
            Title = n.Title,
            Message = n.Message,
            Link = n.Link,
            IsRead = n.IsRead,
            CreatedAt = n.CreatedAt
        });
        return Ok(ResponseEnvelope<object>.Ok(response, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get unread notification count.</summary>
    [HttpGet("unread-count")]
    public async Task<IActionResult> GetUnreadCount()
    {
        var userId = User.GetUserIdFromClaims();
        var role = User.GetRoleFromClaims();
        var count = await repo.GetUnreadCountAsync(userId, role);
        return Ok(ResponseEnvelope<object>.Ok(new { count }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Mark a single notification as read.</summary>
    [HttpPatch("{notificationId:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid notificationId)
    {
        var userId = User.GetUserIdFromClaims();
        var role = User.GetRoleFromClaims();
        await repo.MarkReadAsync(notificationId, userId, role);
        await repo.SaveChangesAsync();
        return Ok(ResponseEnvelope<object>.Ok(new { notificationId, read = true }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Mark all notifications as read.</summary>
    [HttpPatch("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        var userId = User.GetUserIdFromClaims();
        var role = User.GetRoleFromClaims();
        await repo.MarkAllReadAsync(userId, role);
        await repo.SaveChangesAsync();
        return Ok(ResponseEnvelope<object>.Ok(new { success = true }, traceId: HttpContext.TraceIdentifier));
    }
}
