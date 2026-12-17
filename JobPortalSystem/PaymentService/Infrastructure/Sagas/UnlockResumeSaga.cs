using JobPortalSystem.Messages;
using MassTransit;
using PaymentService.Domain.Entities;

namespace PaymentService.Infrastructure.Sagas;

public class UnlockResumeSaga : MassTransitStateMachine<UnlockResumeSagaState>
{
    public State DeductingPoints { get; private set; } = null!;
    public State GrantingAccess { get; private set; } = null!;

    public Event<UnlockResumeRequested> UnlockResumeRequestedEvent { get; private set; } = null!;
    public Event<PointsDeducted> PointsDeductedEvent { get; private set; } = null!;
    public Event<PointsDeductionFailed> PointsDeductionFailedEvent { get; private set; } = null!;
    public Event<ResumeAccessGranted> ResumeAccessGrantedEvent { get; private set; } = null!;
    public Event<PointsRefunded> PointsRefundedEvent { get; private set; } = null!;

    public UnlockResumeSaga()
    {
        InstanceState(x => x.CurrentState);

        Event(() => UnlockResumeRequestedEvent,
            x => x.CorrelateById(ctx => ctx.Message.CorrelationId));
        Event(() => PointsDeductedEvent,
            x => x.CorrelateById(ctx => ctx.Message.CorrelationId));
        Event(() => PointsDeductionFailedEvent,
            x => x.CorrelateById(ctx => ctx.Message.CorrelationId));
        Event(() => ResumeAccessGrantedEvent,
            x => x.CorrelateById(ctx => ctx.Message.CorrelationId));
        Event(() => PointsRefundedEvent,
            x => x.CorrelateById(ctx => ctx.Message.CorrelationId));

        Initially(
            When(UnlockResumeRequestedEvent)
                .Then(ctx =>
                {
                    ctx.Saga.CreatedAt = DateTime.UtcNow;
                    ctx.Saga.RecruiterId = ctx.Message.RecruiterId;
                    ctx.Saga.ResumeId = ctx.Message.ResumeId;
                    ctx.Saga.PointsToDeduct = 10; // Configurable via deduction rules
                })
                .TransitionTo(DeductingPoints)
                .Send(new Uri("queue:deduct-points"), ctx => new DeductPointsCommand(
                    ctx.Saga.CorrelationId,
                    ctx.Saga.RecruiterId,
                    ctx.Saga.PointsToDeduct))
        );

        During(DeductingPoints,
            When(PointsDeductedEvent)
                .Then(ctx => ctx.Saga.UpdatedAt = DateTime.UtcNow)
                .TransitionTo(GrantingAccess)
                .Send(new Uri("queue:grant-resume-access"), ctx => new GrantResumeAccessCommand(
                    ctx.Saga.CorrelationId,
                    ctx.Saga.RecruiterId,
                    ctx.Saga.ResumeId)),
            When(PointsDeductionFailedEvent)
                .Then(ctx => ctx.Saga.UpdatedAt = DateTime.UtcNow)
                .Finalize()
        );

        During(GrantingAccess,
            When(ResumeAccessGrantedEvent)
                .Then(ctx => ctx.Saga.UpdatedAt = DateTime.UtcNow)
                .Finalize()
        );

        SetCompletedWhenFinalized();
    }
}
