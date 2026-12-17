using ResumeService.Domain.Entities;

namespace ResumeService.Application.Interfaces;

public interface IPdfGeneratorService
{
    byte[] GeneratePdf(Resume resume);
}
