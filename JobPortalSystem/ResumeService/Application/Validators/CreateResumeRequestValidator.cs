using FluentValidation;
using ResumeService.Application.DTOs;

namespace ResumeService.Application.Validators;

public class CreateResumeRequestValidator : AbstractValidator<CreateResumeRequest>
{
    public CreateResumeRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().WithMessage("Title is required.");
    }
}
