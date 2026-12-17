using FluentValidation;
using PaymentService.Application.DTOs;

namespace PaymentService.Application.Validators;

public class DeductRequestValidator : AbstractValidator<DeductRequest>
{
    public DeductRequestValidator()
    {
        RuleFor(x => x.RecruiterId).NotEmpty().WithMessage("RecruiterId is required.");
        RuleFor(x => x.Action).NotEmpty().WithMessage("Action is required.");
    }
}
