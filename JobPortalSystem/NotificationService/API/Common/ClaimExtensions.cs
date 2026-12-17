using System.Security.Claims;

namespace NotificationService.API.Common;

/// <summary>Helper extensions for extracting claims from ClaimsPrincipal.</summary>
public static class ClaimExtensions
{
    /// <summary>Safely extract user ID from claims, trying multiple claim types.</summary>
    public static Guid GetUserIdFromClaims(this ClaimsPrincipal? user)
    {
        if (user == null) return Guid.Empty;

        var sub = user.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? user.FindFirstValue("sub");

        return Guid.TryParse(sub, out var id) ? id : Guid.Empty;
    }

    /// <summary>Safely extract role from claims, trying multiple claim types.</summary>
    public static string GetRoleFromClaims(this ClaimsPrincipal? user)
    {
        if (user == null) return string.Empty;

        const string roleClaimKey = "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";
        return user.FindFirstValue(roleClaimKey)
               ?? user.FindFirstValue(ClaimTypes.Role)
               ?? user.FindFirstValue("role")
               ?? string.Empty;
    }
}
