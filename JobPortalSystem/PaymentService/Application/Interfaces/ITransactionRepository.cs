using PaymentService.Application.DTOs;
using PaymentService.Domain.Entities;

namespace PaymentService.Application.Interfaces;

public interface ITransactionRepository
{
    Task<List<Transaction>> GetByWalletIdAsync(Guid walletId, int page, int limit);
    Task<List<Transaction>> GetAllPagedAsync(int page, int limit);
    Task<int> CountAllAsync();
    Task<List<RevenueByDayDto>> GetRevenueByDayAsync();
    Task SaveChangesAsync();
}
