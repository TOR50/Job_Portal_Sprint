using Microsoft.EntityFrameworkCore;
using PaymentService.Application.Interfaces;
using PaymentService.Domain.Entities;
using PaymentService.Infrastructure.Persistence;

namespace PaymentService.Infrastructure.Repositories;

public class PointsDeductionRuleRepository(PaymentDbContext db) : IPointsDeductionRuleRepository
{
    public Task<PointsDeductionRule?> GetByActionAsync(string action)
        => db.PointsDeductionRules.FirstOrDefaultAsync(r => r.Action == action && r.IsActive);

    public Task<bool> AnyAsync() => db.PointsDeductionRules.AnyAsync();

    public async Task AddRangeAsync(IEnumerable<PointsDeductionRule> rules)
        => await db.PointsDeductionRules.AddRangeAsync(rules);

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
