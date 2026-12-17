using PaymentService.Domain.Entities;

namespace PaymentService.Application.Interfaces;

public interface IPointsDeductionRuleRepository
{
    Task<PointsDeductionRule?> GetByActionAsync(string action);
    Task<bool> AnyAsync();
    Task AddRangeAsync(IEnumerable<PointsDeductionRule> rules);
    Task SaveChangesAsync();
}
