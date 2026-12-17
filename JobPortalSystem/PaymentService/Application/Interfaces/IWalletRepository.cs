using PaymentService.Domain.Entities;

namespace PaymentService.Application.Interfaces;

public interface IWalletRepository
{
    Task<RecruiterWallet?> GetByRecruiterIdAsync(Guid recruiterId);
    Task AddAsync(RecruiterWallet wallet);
    Task SaveChangesAsync();

    // Unlock tracking
    Task<bool> IsUnlockedAsync(Guid recruiterId, Guid resourceId, string resourceType);
    Task RecordUnlockAsync(Guid recruiterId, Guid resourceId, string resourceType);
    Task<Dictionary<string, bool>> GetUnlockStatusAsync(Guid recruiterId, List<Guid> resourceIds, string resourceType);
}
