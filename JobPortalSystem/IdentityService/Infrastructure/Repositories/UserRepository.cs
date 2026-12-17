using IdentityService.Application.Interfaces;
using IdentityService.Domain.Entities;
using IdentityService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IdentityService.Infrastructure.Repositories;

public class UserRepository(IdentityDbContext db) : IUserRepository
{
    public async Task<User?> GetByIdAsync(Guid id)
        => await db.Users.FindAsync(id);

    public async Task<User?> GetByEmailAsync(string email)
        => await db.Users.IgnoreQueryFilters()
            .Include(u => u.RefreshTokens)
            .FirstOrDefaultAsync(u => u.Email == email.ToLowerInvariant());

    public async Task<User?> GetByVerificationTokenAsync(string token)
        => await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.EmailVerificationToken == token);

    public async Task<User?> GetByResetTokenAsync(string token)
        => await db.Users.FirstOrDefaultAsync(u => u.PasswordResetToken == token);

    public async Task<bool> ExistsAsync(string email)
        => await db.Users.AnyAsync(u => u.Email == email);

    public async Task AddAsync(User user)
        => await db.Users.AddAsync(user);

    public Task UpdateAsync(User user)
    {
        db.Users.Update(user);
        return Task.CompletedTask;
    }

    public async Task SaveChangesAsync()
        => await db.SaveChangesAsync();
}
