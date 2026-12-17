namespace IdentityService.Application.Interfaces;

public interface IRedisBlocklistService
{
    Task AddToBlocklistAsync(string jti, TimeSpan ttl);
    Task<bool> IsBlockedAsync(string jti);
}
