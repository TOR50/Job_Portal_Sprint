using JobCatalogService.API.Common;
using JobCatalogService.Application.DTOs;
using JobCatalogService.Application.Interfaces;
using JobCatalogService.Domain.Entities;
using JobCatalogService.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using System.Text.Json;

namespace JobCatalogService.API.Controllers;

[ApiController]
[Route("jobs")]
public class JobsController(
    IJobRepository jobRepo,
    ICompanyRepository companyRepo,
    IElasticsearchService es,
    AdminEventPublisher eventPublisher,
    ILogger<JobsController> logger) : ControllerBase
{
    /// <summary>Get all jobs posted by the authenticated recruiter.</summary>
    [HttpGet("my")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetMyJobs()
    {
        var recruiterId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

        var jobs = await jobRepo.GetByRecruiterIdAsync(recruiterId);

        var result = jobs.Select(j => new JobResponse
        {
            Id = j.Id,
            Title = j.Title,
            Description = j.Description,
            Location = j.Location,
            Locations = DeserializeLocations(j.Locations),
            JobType = j.JobType,
            SalaryMin = j.SalaryMin,
            SalaryMax = j.SalaryMax,
            CompanyId = j.CompanyId,
            CompanyName = j.Company?.Name ?? "",
            PostedByRecruiterId = j.PostedByRecruiterId,
            ModerationStatus = j.ModerationStatus,
            CreatedAt = j.CreatedAt,
            UpdatedAt = j.UpdatedAt
        }).ToList();

        return Ok(ResponseEnvelope<object>.Ok(result, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Search jobs via Elasticsearch with DB fallback.</summary>
    [HttpGet("search")]
    public async Task<IActionResult> Search(
        [FromQuery] string? q,
        [FromQuery] string? location,
        [FromQuery] string? jobType,
        [FromQuery] decimal? salaryMin,
        [FromQuery] decimal? salaryMax,
        [FromQuery] string? sort,
        [FromQuery] int page = 1,
        [FromQuery] int limit = 20)
    {
        // Clamp page/limit to sane values
        page = Math.Max(1, page);
        limit = Math.Clamp(limit, 1, 100);
        sort ??= "newest";

        // Try Elasticsearch first; fall back to DB if ES is unavailable
        if (await es.IsAvailableAsync())
        {
            var (items, total) = await es.SearchAsync(q, location, jobType, salaryMin, salaryMax, page, limit, sort);
            return Ok(ResponseEnvelope<object>.Ok(items, new { page, limit, total }, HttpContext.TraceIdentifier));
        }

        logger.LogWarning("Elasticsearch unavailable — falling back to DB search");
        var (dbItems, dbTotal) = await jobRepo.SearchAsync(q, location, jobType, salaryMin, salaryMax, page, limit, sort);

        var result = dbItems.Select(j => new JobSearchResult
        {
            Id = j.Id,
            Title = j.Title,
            Description = j.Description,
            Location = j.Location,
            JobType = j.JobType,
            SalaryMin = j.SalaryMin,
            SalaryMax = j.SalaryMax,
            CompanyName = j.Company?.Name ?? "",
            CreatedAt = j.CreatedAt
        });

        return Ok(ResponseEnvelope<object>.Ok(result, new { page, limit, total = dbTotal }, HttpContext.TraceIdentifier));
    }

    /// <summary>Get job detail by ID.</summary>
    [HttpGet("{jobId:guid}")]
    public async Task<IActionResult> GetJob(Guid jobId)
    {
        var job = await jobRepo.GetByIdWithCompanyAsync(jobId);
        if (job == null) return NotFound(ResponseEnvelope<object>.Fail("Job not found.", HttpContext.TraceIdentifier));

        var response = new JobResponse
        {
            Id = job.Id,
            Title = job.Title,
            Description = job.Description,
            Location = job.Location,
            Locations = DeserializeLocations(job.Locations),
            JobType = job.JobType,
            SalaryMin = job.SalaryMin,
            SalaryMax = job.SalaryMax,
            CompanyId = job.CompanyId,
            CompanyName = job.Company?.Name ?? "",
            PostedByRecruiterId = job.PostedByRecruiterId,
            ModerationStatus = job.ModerationStatus,
            CreatedAt = job.CreatedAt,
            UpdatedAt = job.UpdatedAt
        };

        return Ok(ResponseEnvelope<object>.Ok(response, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get all approved jobs for a company.</summary>
    [HttpGet("company/{companyId:guid}")]
    public async Task<IActionResult> GetJobsByCompany(Guid companyId)
    {
        var jobs = await jobRepo.GetByCompanyIdAsync(companyId, "Approved");

        var result = jobs.Select(j => new JobSummaryResponse
        {
            Id = j.Id,
            Title = j.Title,
            Location = j.Location,
            JobType = j.JobType,
            SalaryMin = j.SalaryMin,
            SalaryMax = j.SalaryMax,
            CompanyName = j.Company?.Name ?? "",
            ModerationStatus = j.ModerationStatus,
            CreatedAt = j.CreatedAt
        }).ToList();

        return Ok(ResponseEnvelope<object>.Ok(result, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Post a new job listing (Recruiter only).</summary>
    [HttpPost]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> CreateJob([FromBody] CreateJobRequest req)
    {
        var recruiterId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

        // Find or create company by name
        Guid companyId;
        if (req.CompanyId != Guid.Empty)
        {
            var existingCompany = await companyRepo.GetByIdAsync(req.CompanyId);
            if (existingCompany == null)
                return BadRequest(ResponseEnvelope<object>.Fail("Company not found.", HttpContext.TraceIdentifier));
            companyId = req.CompanyId;
        }
        else if (!string.IsNullOrEmpty(req.CompanyName))
        {
            var company = await companyRepo.GetByNameAsync(req.CompanyName);
            if (company == null)
            {
                company = new Company { Name = req.CompanyName };
                await companyRepo.AddAsync(company);
                await companyRepo.SaveChangesAsync();
            }
            companyId = company.Id;
        }
        else
        {
            return BadRequest(ResponseEnvelope<object>.Fail("Either CompanyId or CompanyName is required.", HttpContext.TraceIdentifier));
        }

        var job = new Job
        {
            CompanyId = companyId,
            PostedByRecruiterId = recruiterId,
            Title = req.Title,
            Description = req.Description,
            Location = BuildLocation(req.Locations, req.Location),
            Locations = req.Locations != null && req.Locations.Count > 0
                ? JsonSerializer.Serialize(req.Locations)
                : null,
            JobType = req.JobType,
            SalaryMin = req.SalaryMin,
            SalaryMax = req.SalaryMax,
            ModerationStatus = "Pending"
        };

        await jobRepo.AddAsync(job);
        await jobRepo.SaveChangesAsync();

        var companyName = (await companyRepo.GetByIdAsync(companyId))?.Name ?? "";
        // Do NOT index into Elasticsearch until the job is approved by an admin

        // Notify admins that a new job needs moderation
        eventPublisher.Publish("job.submitted", new
        {
            JobId = job.Id,
            RecruiterId = recruiterId,
            JobTitle = job.Title,
            CompanyName = companyName,
            SubmittedAt = DateTime.UtcNow
        });

        return StatusCode(201, ResponseEnvelope<object>.Ok(new { jobId = job.Id }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Update a job listing (Recruiter, own jobs only).</summary>
    [HttpPut("{jobId:guid}")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> UpdateJob(Guid jobId, [FromBody] UpdateJobRequest req)
    {
        var recruiterId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

        var job = await jobRepo.GetByIdWithCompanyAsync(jobId);
        if (job == null) return NotFound(ResponseEnvelope<object>.Fail("Job not found.", HttpContext.TraceIdentifier));
        if (job.PostedByRecruiterId != recruiterId) return Forbid();

        job.Title = req.Title ?? job.Title;
        job.Description = req.Description ?? job.Description;
        if (req.Locations != null && req.Locations.Count > 0)
        {
            job.Locations = JsonSerializer.Serialize(req.Locations);
            job.Location = string.Join(", ", req.Locations);
        }
        else if (req.Location != null)
        {
            job.Location = req.Location;
        }
        job.JobType = req.JobType ?? job.JobType;
        job.SalaryMin = req.SalaryMin ?? job.SalaryMin;
        job.SalaryMax = req.SalaryMax ?? job.SalaryMax;
        job.UpdatedAt = DateTime.UtcNow;
        await jobRepo.SaveChangesAsync();

        // Only sync to Elasticsearch if the job is already approved
        if (job.ModerationStatus == "Approved")
            _ = es.UpdateJobAsync(job, job.Company?.Name ?? "Unknown");
        return Ok(ResponseEnvelope<object>.Ok(new { jobId = job.Id }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Update job moderation status — called internally by AdminService after approval/flagging.</summary>
    [HttpPatch("{jobId:guid}/status")]
    [AllowAnonymous]
    public async Task<IActionResult> UpdateStatus(Guid jobId, [FromBody] UpdateModerationStatusRequest req)
    {
        var job = await jobRepo.GetByIdWithCompanyAsync(jobId);
        if (job == null) return NotFound(ResponseEnvelope<object>.Fail("Job not found.", HttpContext.TraceIdentifier));

        job.ModerationStatus = req.Status;
        job.UpdatedAt = DateTime.UtcNow;
        await jobRepo.SaveChangesAsync();

        if (req.Status == "Flagged")
            _ = es.RemoveJobAsync(jobId);
        else if (req.Status == "Approved")
            _ = es.UpdateJobAsync(job, job.Company?.Name ?? "Unknown");

        return Ok(ResponseEnvelope<object>.Ok(new { jobId, status = req.Status }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Delete a job listing (Recruiter, own jobs only).</summary>
    [HttpDelete("{jobId:guid}")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> DeleteJob(Guid jobId)
    {
        var recruiterId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

        var job = await jobRepo.GetByIdWithCompanyAsync(jobId);
        if (job == null) return NotFound(ResponseEnvelope<object>.Fail("Job not found.", HttpContext.TraceIdentifier));
        if (job.PostedByRecruiterId != recruiterId) return Forbid();

        await jobRepo.DeleteAsync(job);
        await jobRepo.SaveChangesAsync();
        _ = es.RemoveJobAsync(jobId);

        return Ok(ResponseEnvelope<object>.Ok(new { jobId, deleted = true }, traceId: HttpContext.TraceIdentifier));
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private static string BuildLocation(List<string>? locations, string fallback)
    {
        if (locations != null && locations.Count > 0)
            return string.Join(", ", locations);
        return fallback;
    }

    private static List<string>? DeserializeLocations(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try { return JsonSerializer.Deserialize<List<string>>(json); }
        catch { return null; }
    }
}
