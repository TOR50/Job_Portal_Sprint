using ApplicationService.Domain.Enums;

namespace ApplicationService.Application.Interfaces;

public interface IApplicationStateMachine
{
    bool ValidateTransition(ApplicationStatus current, ApplicationStatus next);
    IEnumerable<ApplicationStatus> GetAllowedTransitions(ApplicationStatus current);
}
