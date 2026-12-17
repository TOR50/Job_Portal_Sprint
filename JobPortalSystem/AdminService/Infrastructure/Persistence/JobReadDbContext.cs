using AdminService.Domain.ReadModels;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Infrastructure.Persistence;

public class JobReadDbContext(DbContextOptions<JobReadDbContext> options) : DbContext(options)
{
    public DbSet<JobReadModel> Jobs => Set<JobReadModel>();
    public DbSet<CompanyReadModel> Companies => Set<CompanyReadModel>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CompanyReadModel>(e =>
        {
            e.ToTable("Companies");
            e.HasKey(c => c.Id);
        });

        modelBuilder.Entity<JobReadModel>(e =>
        {
            e.ToTable("Jobs");
            e.HasKey(j => j.Id);
            e.HasOne(j => j.Company)
             .WithMany()
             .HasForeignKey(j => j.CompanyId)
             .IsRequired(false);
        });
    }
}
