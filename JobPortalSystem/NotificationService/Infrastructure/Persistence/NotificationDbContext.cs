using Microsoft.EntityFrameworkCore;
using NotificationService.Domain.Entities;

namespace NotificationService.Infrastructure.Persistence;

public class NotificationDbContext(DbContextOptions<NotificationDbContext> options) : DbContext(options)
{
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Notification>(e =>
        {
            e.HasKey(n => n.Id);
            e.HasIndex(n => n.UserId);
            e.HasIndex(n => n.TargetRole);
            e.HasIndex(n => new { n.UserId, n.IsRead });
            e.Property(n => n.Type).HasMaxLength(100);
            e.Property(n => n.Title).HasMaxLength(200);
            e.Property(n => n.Message).HasMaxLength(1000);
            e.Property(n => n.Link).HasMaxLength(500);
            e.Property(n => n.TargetRole).HasMaxLength(50);
        });
    }
}
