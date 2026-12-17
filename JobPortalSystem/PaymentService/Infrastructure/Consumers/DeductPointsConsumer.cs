using JobPortalSystem.Messages;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using PaymentService.Domain.Entities;
using PaymentService.Domain.Enums;
using PaymentService.Infrastructure.Persistence;

namespace PaymentService.Infrastructure.Consumers;

public class DeductPointsConsumer(PaymentDbContext db, ILogger<DeductPointsConsumer> logger)
    : IConsumer<DeductPointsCommand>
{
    public async Task Consume(ConsumeContext<DeductPointsCommand> context)
    {
        var msg = context.Message;

        // Optimistic concurrency retry logic
        for (int i = 0; i < 3; i++)
        {
            var wallet = await db.RecruiterWallets.FirstOrDefaultAsync(w => w.RecruiterId == msg.RecruiterId);
            if (wallet == null)
            {
                logger.LogWarning("Wallet not found for recruiter {RecruiterId}", msg.RecruiterId);
                await context.Publish(new PointsDeductionFailed(msg.CorrelationId, "WALLET_NOT_FOUND"));
                return;
            }

            if (wallet.PointsBalance < msg.PointsToDeduct)
            {
                logger.LogWarning("Insufficient points for {RecruiterId}", msg.RecruiterId);
                await context.Publish(new PointsDeductionFailed(msg.CorrelationId, "INSUFFICIENT_POINTS"));
                return;
            }

            wallet.PointsBalance -= msg.PointsToDeduct;
            wallet.UpdatedAt = DateTime.UtcNow;

            db.Transactions.Add(new Transaction
            {
                WalletId = wallet.Id,
                Type = TransactionType.Debit,
                Points = msg.PointsToDeduct,
                BalanceAfter = wallet.PointsBalance,
                IdempotencyKey = $"SAGA-DEDUCT-{msg.CorrelationId}",
                CreatedAt = DateTime.UtcNow
            });

            try
            {
                await db.SaveChangesAsync();
                logger.LogInformation("Deducted {Points} from {RecruiterId} for saga {CorrelationId}",
                    msg.PointsToDeduct, msg.RecruiterId, msg.CorrelationId);
                await context.Publish(new PointsDeducted(msg.CorrelationId));
                return;
            }
            catch (DbUpdateConcurrencyException)
            {
                logger.LogWarning("Concurrency exception on deduct for saga {CorrelationId}, retry {Retry}",
                    msg.CorrelationId, i);
                db.ChangeTracker.Clear();
            }
        }

        await context.Publish(new PointsDeductionFailed(msg.CorrelationId, "CONCURRENCY_ERROR"));
    }
}
