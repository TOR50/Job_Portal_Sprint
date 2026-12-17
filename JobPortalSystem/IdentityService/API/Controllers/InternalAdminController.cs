using IdentityService.API.Common;
using IdentityService.Application.DTOs;
using IdentityService.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using IdentityService.Infrastructure.Persistence;

namespace IdentityService.API.Controllers;

/// <summary>
/// Internal controller for AdminService to manage users without direct DB access.
/// Secured with the Admin role — only AdminService (acting as an authenticated Admin) may call these.
/// </summary>
[ApiController]
[Route("internal/users")]
[Authorize(Roles = "Admin")]
public class InternalAdminController(
    IdentityDbContext db,
    ILogger<InternalAdminController> logger) : ControllerBase
{
    /// <summary>List users with optional role/search filter (paginated).</summary>
    [HttpGet]
    public async Task<IActionResult> GetUsers(
        [FromQuery] string? role, [FromQuery] string? search,
        [FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        var query = db.Users.IgnoreQueryFilters().AsQueryable();
        if (!string.IsNullOrEmpty(role)) query = query.Where(u => u.Role == role);
        if (!string.IsNullOrEmpty(search))
            query = query.Where(u => u.Email.Contains(search) || (u.DisplayName != null && u.DisplayName.Contains(search)));

        var total = await query.CountAsync();
        var users = await query.OrderByDescending(u => u.CreatedAt)
            .Skip((page - 1) * limit).Take(limit).ToListAsync();

        var response = users.Select(u => new UserAdminResponse
        {
            Id = u.Id,
            Email = u.Email,
            Role = u.Role,
            DisplayName = u.DisplayName,
            EmailVerified = u.EmailVerified,
            IsDeleted = u.IsDeleted,
            CreatedAt = u.CreatedAt
        });

        return Ok(ResponseEnvelope<object>.Ok(response, new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    /// <summary>Update a user's role.</summary>
    [HttpPut("{userId:guid}/role")]
    public async Task<IActionResult> UpdateRole(Guid userId, [FromBody] UpdateRoleRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var validRoles = new[] { "JobSeeker", "Recruiter", "Admin" };
        if (!validRoles.Contains(req.Role))
            return BadRequest(ResponseEnvelope<object>.Fail(
                $"Invalid role. Must be one of: {string.Join(", ", validRoles)}", traceId));

        var user = await db.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return NotFound(ResponseEnvelope<object>.Fail("User not found.", traceId));

        var oldRole = user.Role;
        user.Role = req.Role;
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        logger.LogInformation("User {UserId} role changed from {OldRole} to {NewRole}", userId, oldRole, req.Role);
        return Ok(ResponseEnvelope<object>.Ok(new { userId, role = req.Role }, traceId: traceId));
    }

    /// <summary>Soft-delete a user.</summary>
    [HttpDelete("{userId:guid}")]
    public async Task<IActionResult> DeleteUser(Guid userId)
    {
        var traceId = HttpContext.TraceIdentifier;
        var user = await db.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return NotFound(ResponseEnvelope<object>.Fail("User not found.", traceId));

        user.IsDeleted = true;
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        logger.LogInformation("User {UserId} ({Email}) soft-deleted", userId, user.Email);
        return Ok(ResponseEnvelope<object>.Ok(new { userId, deleted = true }, traceId: traceId));
    }
}
