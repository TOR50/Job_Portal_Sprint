using Microsoft.EntityFrameworkCore;
using PaymentService.Application.DTOs;
using PaymentService.Application.Interfaces;
using PaymentService.Domain.Entities;
using PaymentService.Domain.Enums;
using PaymentService.Infrastructure.Persistence;

namespace PaymentService.Infrastructure.Repositories;

public class TransactionRepository(PaymentDbContext db) : ITransactionRepository
{
    public Task<List<Transaction>> GetByWalletIdAsync(Guid walletId, int page, int limit)
        => db.Transactions
            .Where(t => t.WalletId == walletId)
            .OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * limit).Take(limit)
            .ToListAsync();

    public Task<List<Transaction>> GetAllPagedAsync(int page, int limit)
        => db.Transactions
            .OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * limit).Take(limit)
            .ToListAsync();

    public Task<int> CountAllAsync() => db.Transactions.CountAsync();

    public Task<List<RevenueByDayDto>> GetRevenueByDayAsync()
        => db.Transactions
            .Where(t => t.Type == TransactionType.Credit && t.AmountPaid.HasValue)
            .GroupBy(t => t.CreatedAt.Date)
            .Select(g => new RevenueByDayDto
            {
                Date = g.Key,
                TotalAmount = g.Sum(t => t.AmountPaid ?? 0),
                Count = g.Count()
            })
            .OrderByDescending(r => r.Date)
            .ToListAsync();

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
