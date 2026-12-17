using AdminService.API.Common;
using AdminService.Application.DTOs;
using AdminService.Application.Interfaces;
using AdminService.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AdminService.API.Controllers;

[ApiController]
[Route("admin")]
[Authorize(Roles = "Admin")]
public class AdminReportsController(
    IAuditLogRepository auditLogRepo,
    PaymentReadDbContext paymentDb,
    IdentityReadDbContext identityDb) : ControllerBase
{
    /// <summary>Get paginated audit logs.</summary>
    [HttpGet("audit-logs")]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] Guid? adminId, [FromQuery] string? action,
        [FromQuery] DateTime? from, [FromQuery] DateTime? to,
        [FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        var (logs, total) = await auditLogRepo.GetPagedAsync(adminId, action, from, to, page, limit);

        // Resolve admin display names
        var adminIds = logs.Select(l => l.AdminId).Distinct().ToList();
        var adminNames = await identityDb.Users
            .Where(u => adminIds.Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName, u.Email })
            .ToDictionaryAsync(u => u.Id, u => u.DisplayName ?? u.Email);

        var response = logs.Select(a => new AuditLogResponse
        {
            Id = a.Id,
            AdminId = a.AdminId,
            AdminName = adminNames.TryGetValue(a.AdminId, out var name) ? name : null,
            Action = a.Action,
            TargetType = a.TargetType,
            TargetId = a.TargetId,
            Details = a.Details,
            CreatedAt = a.CreatedAt
        }).ToList();
        return Ok(ResponseEnvelope<object>.Ok(response, new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    /// <summary>Get all platform transactions, optionally filtered by number of days.</summary>
    [HttpGet("reports/transactions")]
    public async Task<IActionResult> GetTransactions(
        [FromQuery] int? days,
        [FromQuery] int page = 1,
        [FromQuery] int limit = 20)
    {
        var query = paymentDb.Transactions.AsQueryable();
        if (days.HasValue && days.Value > 0)
        {
            var cutoff = DateTime.UtcNow.AddDays(-days.Value);
            query = query.Where(t => t.CreatedAt >= cutoff);
        }

        var total = await query.CountAsync();
        var txns = await query
            .OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * limit).Take(limit)
            .ToListAsync();

        // Resolve recruiter names via wallet → user lookup
        var walletIds = txns.Select(t => t.WalletId).Distinct().ToList();
        var recruiterIds = await paymentDb.RecruiterWallets
            .Where(w => walletIds.Contains(w.Id))
            .Select(w => new { w.Id, w.RecruiterId })
            .ToDictionaryAsync(w => w.Id, w => w.RecruiterId);

        var allRecruiterIds = recruiterIds.Values.Distinct().ToList();
        var recruiterNames = await identityDb.Users
            .Where(u => allRecruiterIds.Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName, u.Email })
            .ToDictionaryAsync(u => u.Id, u => u.DisplayName ?? u.Email);

        var response = txns.Select(t =>
        {
            string? recruiterName = null;
            if (recruiterIds.TryGetValue(t.WalletId, out var rid))
                recruiterNames.TryGetValue(rid, out recruiterName);

            return new TransactionSummaryResponse
            {
                Id = t.Id,
                WalletId = t.WalletId,
                RecruiterId = recruiterIds.TryGetValue(t.WalletId, out var rId) ? rId : null,
                RecruiterName = recruiterName,
                Type = t.Type,
                Points = t.Points,
                Description = t.Description,
                AmountPaid = t.AmountPaid,
                Currency = t.Currency,
                CreatedAt = t.CreatedAt
            };
        }).ToList();

        return Ok(ResponseEnvelope<object>.Ok(response, new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    /// <summary>Get revenue report grouped by date, filtered by number of days.</summary>
    [HttpGet("reports/revenue")]
    public async Task<IActionResult> GetRevenue([FromQuery] int? days)
    {
        var query = paymentDb.Transactions
            .Where(t => (t.Type == "Credit" || t.Type == "TopUp") && t.AmountPaid.HasValue);

        if (days.HasValue && days.Value > 0)
        {
            var cutoff = DateTime.UtcNow.AddDays(-days.Value);
            query = query.Where(t => t.CreatedAt >= cutoff);
        }

        var revenue = await query
            .GroupBy(t => t.CreatedAt.Date)
            .Select(g => new RevenueReportResponse
            {
                Date = g.Key,
                TotalAmount = g.Sum(t => t.AmountPaid ?? 0),
                Count = g.Count()
            })
            .OrderBy(r => r.Date)
            .ToListAsync();

        return Ok(ResponseEnvelope<object>.Ok(revenue, traceId: HttpContext.TraceIdentifier));
    }
}
