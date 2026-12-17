using AdminService.Domain.ReadModels;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Infrastructure.Persistence;

// Read-only view of IdentityDb — no migrations owned here
public class IdentityReadDbContext(DbContextOptions<IdentityReadDbContext> options) : DbContext(options)
{
    public DbSet<UserReadModel> Users => Set<UserReadModel>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<UserReadModel>(e =>
        {
            e.ToTable("Users");
            e.HasKey(u => u.Id);
            e.HasQueryFilter(u => !u.IsDeleted);
        });
    }
}
