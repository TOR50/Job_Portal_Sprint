using ApplicationService.Application.DTOs;
using FluentValidation;

namespace ApplicationService.Application.Validators;

public class CreateApplicationRequestValidator : AbstractValidator<CreateApplicationRequest>
{
    public CreateApplicationRequestValidator()
    {
        RuleFor(x => x.JobId)
            .NotEmpty().WithMessage("JobId must not be empty.");
    }
}
