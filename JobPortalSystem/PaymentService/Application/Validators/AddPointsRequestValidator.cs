using FluentValidation;
using PaymentService.Application.DTOs;

namespace PaymentService.Application.Validators;

public class AddPointsRequestValidator : AbstractValidator<AddPointsRequest>
{
    public AddPointsRequestValidator()
    {
        RuleFor(x => x.Points)
            .GreaterThan(0)
            .WithMessage("Points must be greater than 0.");
        
        RuleFor(x => x.RecruiterId)
            .NotEmpty()
            .WithMessage("RecruiterId is required.");
    }
}
