using Microsoft.EntityFrameworkCore;
using PaymentService.Domain.Entities;
using PaymentService.Infrastructure.Persistence;

namespace PaymentService.Infrastructure.Services;

public class DeductionRuleSeedService(IServiceProvider services, ILogger<DeductionRuleSeedService> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PaymentDbContext>();

        var desired = new[]
        {
            new { Action = "ResumeView",       Points = 100 },
            new { Action = "ContactUnlock",     Points = 20  },
            new { Action = "ResumePdfDownload", Points = 50  },
        };

        foreach (var d in desired)
        {
            var existing = await db.PointsDeductionRules
                .FirstOrDefaultAsync(r => r.Action == d.Action, cancellationToken);

            if (existing == null)
            {
                db.PointsDeductionRules.Add(new PointsDeductionRule
                {
                    Action = d.Action,
                    Points = d.Points
                });
            }
            else if (existing.Points != d.Points)
            {
                existing.Points = d.Points;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Ensured PointsDeductionRules: ResumeView=100, ContactUnlock=20, ResumePdfDownload=50");
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
