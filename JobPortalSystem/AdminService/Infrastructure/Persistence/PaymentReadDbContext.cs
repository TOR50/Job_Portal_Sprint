using AdminService.Domain.ReadModels;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Infrastructure.Persistence;

public class PaymentReadDbContext(DbContextOptions<PaymentReadDbContext> options) : DbContext(options)
{
    public DbSet<TransactionReadModel> Transactions => Set<TransactionReadModel>();
    public DbSet<WalletReadModel> RecruiterWallets => Set<WalletReadModel>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<TransactionReadModel>(e =>
        {
            e.ToTable("Transactions");
            e.HasKey(t => t.Id);
        });
        modelBuilder.Entity<WalletReadModel>(e =>
        {
            e.ToTable("RecruiterWallets");
            e.HasKey(w => w.Id);
        });
    }
}
