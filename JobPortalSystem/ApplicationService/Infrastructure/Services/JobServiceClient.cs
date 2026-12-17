using System.Net.Http.Json;
using System.Text.Json.Serialization;
using ApplicationService.Application.Interfaces;

namespace ApplicationService.Infrastructure.Services;

public class JobServiceClient(HttpClient httpClient, ILogger<JobServiceClient> logger) : IJobServiceClient
{
    public async Task<JobDetails?> GetJobDetailsAsync(Guid jobId)
    {
        try
        {
            var response = await httpClient.GetAsync($"jobs/{jobId}");
            if (!response.IsSuccessStatusCode) return null;

            var envelope = await response.Content.ReadFromJsonAsync<JobDetailsEnvelope>();
            var data = envelope?.Data;
            if (data == null) return null;

            return new JobDetails(data.Id, data.PostedByRecruiterId, data.Title ?? string.Empty);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to fetch job details for {JobId}", jobId);
            return null;
        }
    }

    // Internal response shape — matches JobCatalogService response envelope
    // The job field is "postedByRecruiterId" (not "recruiterId")
    private record JobDetailsEnvelope(JobDetailsData? Data);
    private record JobDetailsData(
        Guid Id,
        [property: JsonPropertyName("postedByRecruiterId")] Guid PostedByRecruiterId,
        string? Title);
}
