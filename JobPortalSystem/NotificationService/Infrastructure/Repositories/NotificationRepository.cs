using Microsoft.EntityFrameworkCore;
using NotificationService.Application.Interfaces;
using NotificationService.Domain.Entities;
using NotificationService.Infrastructure.Persistence;

namespace NotificationService.Infrastructure.Repositories;

public class NotificationRepository(NotificationDbContext db) : INotificationRepository
{
    public async Task AddAsync(Notification notification)
    {
        await db.Notifications.AddAsync(notification);
    }

    public async Task<List<Notification>> GetForUserAsync(Guid userId, string userRole, int limit = 50)
    {
        return await db.Notifications
            .Where(n => n.UserId == userId || n.TargetRole == userRole)
            .OrderByDescending(n => n.CreatedAt)
            .Take(limit)
            .ToListAsync();
    }

    public async Task<int> GetUnreadCountAsync(Guid userId, string userRole)
    {
        return await db.Notifications
            .CountAsync(n => !n.IsRead && (n.UserId == userId || n.TargetRole == userRole));
    }

    public async Task MarkReadAsync(Guid notificationId, Guid userId, string userRole)
    {
        var notif = await db.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId &&
                                      (n.UserId == userId || n.TargetRole == userRole));
        if (notif != null)
        {
            notif.IsRead = true;
            db.Notifications.Update(notif);
        }
    }

    public async Task MarkAllReadAsync(Guid userId, string userRole)
    {
        var unread = await db.Notifications
            .Where(n => !n.IsRead && (n.UserId == userId || n.TargetRole == userRole))
            .ToListAsync();

        foreach (var n in unread)
            n.IsRead = true;
    }

    public async Task SaveChangesAsync()
    {
        await db.SaveChangesAsync();
    }
}
