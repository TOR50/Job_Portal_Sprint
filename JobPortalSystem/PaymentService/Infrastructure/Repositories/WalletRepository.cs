using Microsoft.EntityFrameworkCore;
using PaymentService.Application.Interfaces;
using PaymentService.Domain.Entities;
using PaymentService.Infrastructure.Persistence;

namespace PaymentService.Infrastructure.Repositories;

public class WalletRepository(PaymentDbContext db) : IWalletRepository
{
    public Task<RecruiterWallet?> GetByRecruiterIdAsync(Guid recruiterId)
        => db.RecruiterWallets.FirstOrDefaultAsync(w => w.RecruiterId == recruiterId);

    public async Task AddAsync(RecruiterWallet wallet)
        => await db.RecruiterWallets.AddAsync(wallet);

    public Task SaveChangesAsync() => db.SaveChangesAsync();

    public Task<bool> IsUnlockedAsync(Guid recruiterId, Guid resourceId, string resourceType)
        => db.UnlockRecords.AnyAsync(u =>
            u.RecruiterId == recruiterId &&
            u.ResourceId == resourceId &&
            u.ResourceType == resourceType);

    public async Task RecordUnlockAsync(Guid recruiterId, Guid resourceId, string resourceType)
    {
        // Ignore if already exists (race condition safety)
        var exists = await IsUnlockedAsync(recruiterId, resourceId, resourceType);
        if (exists) return;

        db.UnlockRecords.Add(new UnlockRecord
        {
            RecruiterId = recruiterId,
            ResourceId = resourceId,
            ResourceType = resourceType
        });
        await db.SaveChangesAsync();
    }

    public async Task<Dictionary<string, bool>> GetUnlockStatusAsync(
        Guid recruiterId, List<Guid> resourceIds, string resourceType)
    {
        var unlocked = await db.UnlockRecords
            .Where(u => u.RecruiterId == recruiterId &&
                        u.ResourceType == resourceType &&
                        resourceIds.Contains(u.ResourceId))
            .Select(u => u.ResourceId)
            .ToListAsync();

        var unlockedSet = unlocked.ToHashSet();
        return resourceIds.ToDictionary(id => id.ToString(), id => unlockedSet.Contains(id));
    }
}
