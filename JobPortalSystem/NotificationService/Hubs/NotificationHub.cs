using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using NotificationService.API.Common;
using NotificationService.Application.Interfaces;

namespace NotificationService.Hubs;

[Authorize]
public class NotificationHub(INotificationRepository repo, ILogger<NotificationHub> logger) : Hub
{
    public override async Task OnConnectedAsync()
    {
        var userId = Context.User.GetUserIdFromClaims();
        var role = Context.User.GetRoleFromClaims();

        if (userId != Guid.Empty)
        {
            // Each user joins their own group for targeted delivery
            await Groups.AddToGroupAsync(Context.ConnectionId, $"user:{userId}");

            // Admins also join the admin broadcast group
            if (role == "Admin")
                await Groups.AddToGroupAsync(Context.ConnectionId, "role:Admin");

            logger.LogInformation("SignalR connected: user={UserId} role={Role}", userId, role);
        }

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        logger.LogInformation("SignalR disconnected: {ConnectionId}", Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>Client calls this to get their unread count on reconnect.</summary>
    public async Task<int> GetUnreadCount()
    {
        var userId = Context.User.GetUserIdFromClaims();
        var role = Context.User.GetRoleFromClaims();
        return await repo.GetUnreadCountAsync(userId, role);
    }
}
