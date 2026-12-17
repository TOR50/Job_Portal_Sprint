using Microsoft.EntityFrameworkCore;
using ResumeService.Application.Interfaces;
using ResumeService.Domain.Entities;
using ResumeService.Infrastructure.Persistence;

namespace ResumeService.Infrastructure.Repositories;

public class ResumeRepository(ResumeDbContext db) : IResumeRepository
{
    public Task<Resume?> GetByIdAsync(Guid id) =>
        db.Resumes.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id);

    public Task<Resume?> GetByIdWithSectionsAsync(Guid id) =>
        db.Resumes
            .Include(r => r.Educations)
            .Include(r => r.Experiences)
            .Include(r => r.Skills)
            .Include(r => r.Projects)
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == id);

    public Task<List<Resume>> GetByOwnerIdAsync(Guid ownerId) =>
        db.Resumes.AsNoTracking().Where(r => r.OwnerId == ownerId).ToListAsync();

    public Task<List<Resume>> GetByOwnerWithSectionsAsync(Guid ownerId) =>
        db.Resumes
            .Include(r => r.Educations)
            .Include(r => r.Experiences)
            .Include(r => r.Skills)
            .Include(r => r.Projects)
            .AsNoTracking()
            .Where(r => r.OwnerId == ownerId)
            .OrderByDescending(r => r.UpdatedAt)
            .ToListAsync();

    public async Task AddAsync(Resume resume) =>
        await db.Resumes.AddAsync(resume);

    public Task UpdateAsync(Resume resume)
    {
        db.Resumes.Update(resume);
        return Task.CompletedTask;
    }

    public async Task UpdateResumeHeaderAsync(Guid resumeId, string title, string? summary, string templateId, string? certifications)
    {
        await db.Resumes
            .Where(r => r.Id == resumeId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(r => r.Title, title)
                .SetProperty(r => r.Summary, summary)
                .SetProperty(r => r.TemplateId, templateId)
                .SetProperty(r => r.Certifications, certifications)
                .SetProperty(r => r.UpdatedAt, DateTime.UtcNow));
    }

    public async Task RemoveSectionsAsync(Resume resume)
    {
        await db.Educations.Where(e => e.ResumeId == resume.Id).ExecuteDeleteAsync();
        await db.Experiences.Where(e => e.ResumeId == resume.Id).ExecuteDeleteAsync();
        await db.Skills.Where(e => e.ResumeId == resume.Id).ExecuteDeleteAsync();
        await db.Projects.Where(e => e.ResumeId == resume.Id).ExecuteDeleteAsync();
    }

    public async Task InsertSectionsAsync(
        List<ResumeEducation> educations,
        List<ResumeExperience> experiences,
        List<ResumeSkill> skills,
        List<ResumeProject> projects)
    {
        if (educations.Count > 0) await db.Educations.AddRangeAsync(educations);
        if (experiences.Count > 0) await db.Experiences.AddRangeAsync(experiences);
        if (skills.Count > 0) await db.Skills.AddRangeAsync(skills);
        if (projects.Count > 0) await db.Projects.AddRangeAsync(projects);
        await db.SaveChangesAsync();
    }

    public async Task DeleteResumeAsync(Guid resumeId)
    {
        await db.Educations.Where(e => e.ResumeId == resumeId).ExecuteDeleteAsync();
        await db.Experiences.Where(e => e.ResumeId == resumeId).ExecuteDeleteAsync();
        await db.Skills.Where(e => e.ResumeId == resumeId).ExecuteDeleteAsync();
        await db.Projects.Where(e => e.ResumeId == resumeId).ExecuteDeleteAsync();
        await db.Resumes.Where(r => r.Id == resumeId).ExecuteDeleteAsync();
    }

    public async Task SetUploadedFilePathAsync(Guid resumeId, string filePath)
    {
        await db.Resumes
            .Where(r => r.Id == resumeId)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.UploadedFilePath, filePath));
    }

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
