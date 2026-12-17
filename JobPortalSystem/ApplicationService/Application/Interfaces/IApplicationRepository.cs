using ApplicationService.Domain.Enums;
using AppEntity = ApplicationService.Domain.Entities.Application;

namespace ApplicationService.Application.Interfaces;

public interface IApplicationRepository
{
    Task<AppEntity?> GetByIdAsync(Guid id);
    Task<bool> ExistsAsync(Guid jobSeekerId, Guid jobId);
    Task<List<AppEntity>> GetByJobSeekerIdAsync(Guid jobSeekerId);
    Task<List<AppEntity>> GetByJobIdAsync(Guid jobId, ApplicationStatus? status = null, bool? shortlisted = null);
    Task<List<AppEntity>> GetAllAsync(Guid? jobId = null);
    Task<List<AppEntity>> GetByRecruiterAsync(Guid recruiterId, Guid? jobId = null);
    Task<Dictionary<Guid, int>> GetCountsByRecruiterAsync(Guid recruiterId);
    Task AddAsync(AppEntity application);
    Task UpdateAsync(AppEntity application);
    Task SaveChangesAsync();
}
