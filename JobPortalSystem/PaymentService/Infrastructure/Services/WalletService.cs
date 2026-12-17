using Microsoft.EntityFrameworkCore;
using PaymentService.Application.Interfaces;
using PaymentService.Domain.Entities;
using PaymentService.Domain.Enums;
using PaymentService.Infrastructure.Persistence;

namespace PaymentService.Infrastructure.Services;

public class WalletService(PaymentDbContext db, ILogger<WalletService> logger) : IWalletService
{
    public async Task EnsureWalletExistsAsync(Guid recruiterId)
    {
        if (!await db.RecruiterWallets.AnyAsync(w => w.RecruiterId == recruiterId))
        {
            db.RecruiterWallets.Add(new RecruiterWallet { RecruiterId = recruiterId });
            await db.SaveChangesAsync();
        }
    }

    public async Task<int> GetBalanceAsync(Guid recruiterId)
    {
        var wallet = await db.RecruiterWallets.FirstOrDefaultAsync(w => w.RecruiterId == recruiterId);
        return wallet?.PointsBalance ?? 0;
    }

    public async Task<(bool success, string error)> DeductAsync(Guid recruiterId, string action)
    {
        var rule = await db.PointsDeductionRules.FirstOrDefaultAsync(r => r.Action == action && r.IsActive);
        if (rule == null) return (false, $"No deduction rule found for action '{action}'.");

        const int maxRetries = 3;
        for (int attempt = 0; attempt < maxRetries; attempt++)
        {
            try
            {
                var wallet = await db.RecruiterWallets.FirstOrDefaultAsync(w => w.RecruiterId == recruiterId);
                if (wallet == null) return (false, "Wallet not found.");
                if (wallet.PointsBalance < rule.Points)
                    return (false, $"Insufficient points. Required: {rule.Points}, Available: {wallet.PointsBalance}.");

                wallet.PointsBalance -= rule.Points;
                wallet.UpdatedAt = DateTime.UtcNow;

                db.Transactions.Add(new Transaction
                {
                    WalletId = wallet.Id,
                    Type = TransactionType.Debit,
                    Points = rule.Points,
                    BalanceAfter = wallet.PointsBalance,
                    Description = action
                });

                await db.SaveChangesAsync();
                return (true, string.Empty);
            }
            catch (DbUpdateConcurrencyException ex)
            {
                logger.LogWarning(ex, "Concurrency conflict on deduction attempt {Attempt} for recruiter {RecruiterId}", attempt + 1, recruiterId);
                foreach (var entry in ex.Entries) await entry.ReloadAsync();
                if (attempt == maxRetries - 1)
                    return (false, "Concurrent modification conflict. Please retry.");
            }
        }

        return (false, "Deduction failed after retries.");
    }

    public async Task<bool> CreditAsync(Guid recruiterId, int points, string idempotencyKey,
        string? razorpayPaymentId = null, decimal? amountPaid = null)
    {
        // Check idempotency
        if (await db.Transactions.AnyAsync(t => t.IdempotencyKey == idempotencyKey))
        {
            logger.LogInformation("Duplicate webhook idempotency key {Key} — skipping credit", idempotencyKey);
            return false; // already processed
        }

        await EnsureWalletExistsAsync(recruiterId);
        var wallet = await db.RecruiterWallets.FirstAsync(w => w.RecruiterId == recruiterId);

        wallet.PointsBalance += points;
        wallet.UpdatedAt = DateTime.UtcNow;

        db.Transactions.Add(new Transaction
        {
            WalletId = wallet.Id,
            Type = TransactionType.Credit,
            Points = points,
            BalanceAfter = wallet.PointsBalance,
            IdempotencyKey = idempotencyKey,
            RazorpayPaymentId = razorpayPaymentId,
            AmountPaid = amountPaid,
            Currency = "INR",
            Description = "Points purchase"
        });

        await db.SaveChangesAsync();
        return true;
    }
}
