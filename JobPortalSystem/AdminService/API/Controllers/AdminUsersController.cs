using AdminService.API.Common;
using AdminService.Application.DTOs;
using AdminService.Application.Interfaces;
using AdminService.Domain.Entities;
using AdminService.Infrastructure.Persistence;
using AdminService.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace AdminService.API.Controllers;

[ApiController]
[Route("admin/users")]
[Authorize(Roles = "Admin")]
public class AdminUsersController(
    IAuditLogRepository auditLogRepo,
    IdentityReadDbContext identityDb,
    AdminEventPublisher eventPublisher) : ControllerBase
{
    private Guid GetAdminId() => Guid.Parse(
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

    /// <summary>List all users (paginated).</summary>
    [HttpGet]
    public async Task<IActionResult> GetUsers(
        [FromQuery] string? role, [FromQuery] string? search,
        [FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        var query = identityDb.Users.IgnoreQueryFilters().AsQueryable();
        if (!string.IsNullOrEmpty(role)) query = query.Where(u => u.Role == role);
        if (!string.IsNullOrEmpty(search)) query = query.Where(u => u.Email.Contains(search) || (u.DisplayName != null && u.DisplayName.Contains(search)));

        var total = await query.CountAsync();
        var users = await query.OrderByDescending(u => u.CreatedAt).Skip((page - 1) * limit).Take(limit).ToListAsync();
        var response = users.Select(u => new UserAdminResponse
        {
            Id = u.Id,
            Email = u.Email,
            Role = u.Role,
            DisplayName = u.DisplayName,
            EmailVerified = u.EmailVerified,
            IsDeleted = u.IsDeleted,
            CreatedAt = u.CreatedAt
        }).ToList();
        return Ok(ResponseEnvelope<object>.Ok(response, new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    /// <summary>Update user role.</summary>
    [HttpPut("{userId:guid}/role")]
    public async Task<IActionResult> UpdateRole(Guid userId, [FromBody] UpdateRoleRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var validRoles = new[] { "JobSeeker", "Recruiter", "Admin" };
        if (!validRoles.Contains(req.Role))
            return BadRequest(ResponseEnvelope<object>.Fail($"Invalid role. Must be one of: {string.Join(", ", validRoles)}", traceId));

        var user = await identityDb.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return NotFound(ResponseEnvelope<object>.Fail("User not found.", traceId));

        var oldRole = user.Role;
        user.Role = req.Role;
        user.UpdatedAt = DateTime.UtcNow;
        await identityDb.SaveChangesAsync();

        await auditLogRepo.AddAsync(new AuditLog
        {
            AdminId = GetAdminId(),
            Action = "UpdateUserRole",
            TargetType = "User",
            TargetId = userId,
            Details = $"{{\"oldRole\":\"{oldRole}\",\"newRole\":\"{req.Role}\"}}"
        });
        await auditLogRepo.SaveChangesAsync();

        return Ok(ResponseEnvelope<object>.Ok(new { userId, role = req.Role }, traceId: traceId));
    }

    /// <summary>Soft-delete a user.</summary>
    [HttpDelete("{userId:guid}")]
    public async Task<IActionResult> DeleteUser(Guid userId)
    {
        var traceId = HttpContext.TraceIdentifier;
        var user = await identityDb.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return NotFound(ResponseEnvelope<object>.Fail("User not found.", traceId));

        user.IsDeleted = true;
        user.UpdatedAt = DateTime.UtcNow;
        await identityDb.SaveChangesAsync();

        await auditLogRepo.AddAsync(new AuditLog
        {
            AdminId = GetAdminId(),
            Action = "DeleteUser",
            TargetType = "User",
            TargetId = userId,
            Details = $"{{\"email\":\"{user.Email}\"}}"
        });
        await auditLogRepo.SaveChangesAsync();

        // Notify other admins
        eventPublisher.Publish("user.deleted", new
        {
            UserId = userId,
            Email = user.Email,
            AdminId = GetAdminId(),
            DeletedAt = DateTime.UtcNow
        });

        return Ok(ResponseEnvelope<object>.Ok(new { userId, deleted = true }, traceId: traceId));
    }
}
