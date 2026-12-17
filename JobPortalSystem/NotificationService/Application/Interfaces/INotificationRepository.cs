using NotificationService.Domain.Entities;

namespace NotificationService.Application.Interfaces;

public interface INotificationRepository
{
    Task AddAsync(Notification notification);
    Task<List<Notification>> GetForUserAsync(Guid userId, string userRole, int limit = 50);
    Task<int> GetUnreadCountAsync(Guid userId, string userRole);
    Task MarkReadAsync(Guid notificationId, Guid userId, string userRole);
    Task MarkAllReadAsync(Guid userId, string userRole);
    Task SaveChangesAsync();
}
