using AdminService.Application.Interfaces;
using AdminService.Domain.Entities;
using AdminService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Infrastructure.Repositories;

public class AuditLogRepository(AdminDbContext db) : IAuditLogRepository
{
    public async Task AddAsync(AuditLog log)
    {
        await db.AuditLogs.AddAsync(log);
    }

    public async Task<(List<AuditLog> items, int total)> GetPagedAsync(
        Guid? adminId, string? action, DateTime? from, DateTime? to, int page, int limit)
    {
        var query = db.AuditLogs.AsQueryable();
        if (adminId.HasValue) query = query.Where(a => a.AdminId == adminId.Value);
        if (!string.IsNullOrEmpty(action)) query = query.Where(a => a.Action == action);
        if (from.HasValue) query = query.Where(a => a.CreatedAt >= from.Value);
        if (to.HasValue) query = query.Where(a => a.CreatedAt <= to.Value);

        var total = await query.CountAsync();
        var items = await query.OrderByDescending(a => a.CreatedAt)
            .Skip((page - 1) * limit).Take(limit).ToListAsync();
        return (items, total);
    }

    public async Task SaveChangesAsync()
    {
        await db.SaveChangesAsync();
    }
}
