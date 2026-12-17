namespace ApplicationService.Application.Interfaces;

public record JobDetails(Guid JobId, Guid RecruiterId, string JobTitle);

public interface IJobServiceClient
{
    /// <summary>Fetches job details from JobService. Returns null if the job does not exist.</summary>
    Task<JobDetails?> GetJobDetailsAsync(Guid jobId);
}
