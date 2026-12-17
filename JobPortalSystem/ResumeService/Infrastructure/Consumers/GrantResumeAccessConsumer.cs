using JobPortalSystem.Messages;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using ResumeService.Domain.Entities;
using ResumeService.Infrastructure.Persistence;

namespace ResumeService.Infrastructure.Consumers;

public class GrantResumeAccessConsumer(ResumeDbContext db, ILogger<GrantResumeAccessConsumer> logger)
    : IConsumer<GrantResumeAccessCommand>
{
    public async Task Consume(ConsumeContext<GrantResumeAccessCommand> context)
    {
        var msg = context.Message;

        var request = await db.ResumeUnlockRequests.FirstOrDefaultAsync(r =>
            r.CorrelationId == msg.CorrelationId && r.Status == "Pending");

        if (request != null)
        {
            request.Status = "Granted";
            request.UpdatedAt = DateTime.UtcNow;
        }

        var exists = await db.UnlockedResumes.AnyAsync(u =>
            u.RecruiterId == msg.RecruiterId && u.ResumeId == msg.ResumeId);

        if (!exists)
        {
            db.UnlockedResumes.Add(new UnlockedResume
            {
                RecruiterId = msg.RecruiterId,
                ResumeId = msg.ResumeId,
                UnlockedAt = DateTime.UtcNow
            });
        }

        try
        {
            await db.SaveChangesAsync();
            logger.LogInformation("Granted resume access to recruiter {RecruiterId} for resume {ResumeId}",
                msg.RecruiterId, msg.ResumeId);
            await context.Publish(new ResumeAccessGranted(msg.CorrelationId));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to grant resume access for saga {CorrelationId}", msg.CorrelationId);
        }
    }
}
