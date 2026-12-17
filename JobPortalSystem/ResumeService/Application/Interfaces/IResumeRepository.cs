using ResumeService.Domain.Entities;

namespace ResumeService.Application.Interfaces;

public interface IResumeRepository
{
    Task<Resume?> GetByIdAsync(Guid id);
    Task<Resume?> GetByIdWithSectionsAsync(Guid id);
    Task<List<Resume>> GetByOwnerIdAsync(Guid ownerId);
    Task<List<Resume>> GetByOwnerWithSectionsAsync(Guid ownerId);
    Task AddAsync(Resume resume);
    Task UpdateAsync(Resume resume);
    Task UpdateResumeHeaderAsync(Guid resumeId, string title, string? summary, string templateId, string? certifications);
    Task RemoveSectionsAsync(Resume resume);
    Task InsertSectionsAsync(List<ResumeEducation> educations, List<ResumeExperience> experiences, List<ResumeSkill> skills, List<ResumeProject> projects);
    Task DeleteResumeAsync(Guid resumeId);
    Task SetUploadedFilePathAsync(Guid resumeId, string filePath);
    Task SaveChangesAsync();
}
