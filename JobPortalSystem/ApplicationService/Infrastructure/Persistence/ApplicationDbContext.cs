using Microsoft.EntityFrameworkCore;
using AppEntity = ApplicationService.Domain.Entities.Application;

namespace ApplicationService.Infrastructure.Persistence;

public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : DbContext(options)
{
    public DbSet<AppEntity> Applications => Set<AppEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AppEntity>(e =>
        {
            e.HasKey(a => a.Id);
            e.HasIndex(a => new { a.JobSeekerId, a.JobId }).IsUnique();
            e.HasIndex(a => new { a.JobSeekerId, a.Status });
            e.HasIndex(a => new { a.JobId, a.Status });
            e.HasIndex(a => new { a.RecruiterId, a.JobId });
            e.Property(a => a.Status).HasConversion<string>();
        });
    }
}
