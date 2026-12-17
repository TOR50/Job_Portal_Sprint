using IdentityService.Application.Interfaces;
using IdentityService.Domain.Entities;
using IdentityService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IdentityService.Infrastructure.Repositories;

public class RefreshTokenRepository(IdentityDbContext db) : IRefreshTokenRepository
{
    public async Task<RefreshToken?> GetActiveByUserIdAsync(Guid userId)
        => await db.RefreshTokens
            .Where(r => r.UserId == userId && !r.IsRevoked && r.ExpiresAt > DateTime.UtcNow)
            .OrderByDescending(r => r.CreatedAt)
            .FirstOrDefaultAsync();

    public async Task<RefreshToken?> GetByHashAsync(string hash)
    {
        // Caller is responsible for bcrypt verification; we load all active candidates
        // and let the caller match. This method returns the token matching the exact hash.
        var candidates = await db.RefreshTokens
            .Include(r => r.User)
            .Where(r => !r.IsRevoked && r.ExpiresAt > DateTime.UtcNow)
            .ToListAsync();

        return candidates.FirstOrDefault(r =>
            BCrypt.Net.BCrypt.Verify(hash, r.TokenHash));
    }

    public async Task AddAsync(RefreshToken token)
        => await db.RefreshTokens.AddAsync(token);

    public async Task RevokeAsync(Guid tokenId)
    {
        var token = await db.RefreshTokens.FindAsync(tokenId);
        if (token != null)
            token.IsRevoked = true;
    }

    public async Task SaveChangesAsync()
        => await db.SaveChangesAsync();
}
