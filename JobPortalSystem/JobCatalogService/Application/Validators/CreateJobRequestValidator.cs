using FluentValidation;
using JobCatalogService.Application.DTOs;

namespace JobCatalogService.Application.Validators;

public class CreateJobRequestValidator : AbstractValidator<CreateJobRequest>
{
    public CreateJobRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(300);
        RuleFor(x => x.Description).NotEmpty();
        RuleFor(x => x.Location).NotEmpty();
        RuleFor(x => x.JobType).NotEmpty();
        RuleFor(x => x)
            .Must(x => x.CompanyId != Guid.Empty || !string.IsNullOrEmpty(x.CompanyName))
            .WithMessage("Either CompanyId or CompanyName is required.");
        RuleFor(x => x.SalaryMin)
            .GreaterThanOrEqualTo(0).When(x => x.SalaryMin.HasValue);
        RuleFor(x => x.SalaryMax)
            .GreaterThanOrEqualTo(0).When(x => x.SalaryMax.HasValue)
            .GreaterThanOrEqualTo(x => x.SalaryMin ?? 0)
            .When(x => x.SalaryMax.HasValue && x.SalaryMin.HasValue)
            .WithMessage("SalaryMax must be greater than or equal to SalaryMin.");
    }
}
