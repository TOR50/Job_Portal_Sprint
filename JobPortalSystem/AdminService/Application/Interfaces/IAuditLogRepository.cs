using AdminService.Domain.Entities;

namespace AdminService.Application.Interfaces;

public interface IAuditLogRepository
{
    Task AddAsync(AuditLog log);
    Task<(List<AuditLog> items, int total)> GetPagedAsync(Guid? adminId, string? action, DateTime? from, DateTime? to, int page, int limit);
    Task SaveChangesAsync();
}
