using IdentityService.Domain.Entities;

namespace IdentityService.Application.Interfaces;

public interface IRefreshTokenRepository
{
    Task<RefreshToken?> GetActiveByUserIdAsync(Guid userId);
    Task<RefreshToken?> GetByHashAsync(string hash);
    Task AddAsync(RefreshToken token);
    Task RevokeAsync(Guid tokenId);
    Task SaveChangesAsync();
}
