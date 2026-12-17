using ApplicationService.API.Common;
using ApplicationService.Application.DTOs;
using ApplicationService.Application.Interfaces;
using ApplicationService.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using AppEntity = ApplicationService.Domain.Entities.Application;

namespace ApplicationService.API.Controllers;

[ApiController]
[Route("applications")]
public class ApplicationsController(
    IApplicationRepository appRepo,
    IApplicationStateMachine stateMachine,
    IRabbitMqPublisher publisher,
    IEmailService emailService,
    IJobServiceClient jobServiceClient,
    ILogger<ApplicationsController> logger) : ControllerBase
{
    private Guid GetUserId() => Guid.Parse(
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

    private string? GetDisplayName() =>
        User.FindFirstValue("displayName") ?? User.FindFirstValue(ClaimTypes.Name);

    /// <summary>Returns the authenticated user's email from the JWT — never from the request body.</summary>
    private string? GetUserEmail() =>
        User.FindFirstValue(JwtRegisteredClaimNames.Email) ?? User.FindFirstValue(ClaimTypes.Email);

    private static ApplicationResponse ToResponse(AppEntity app) => new()
    {
        Id = app.Id,
        JobSeekerId = app.JobSeekerId,
        JobId = app.JobId,
        Status = app.Status.ToString(),
        CoverLetter = app.CoverLetter,
        PhoneNumber = app.PhoneNumber,
        ResumeId = app.ResumeId,
        JobSeekerEmail = app.JobSeekerEmail,
        ApplicantName = app.ApplicantName,
        JobTitle = app.JobTitle,
        AppliedAt = app.AppliedAt,
        UpdatedAt = app.UpdatedAt
    };

    /// <summary>Apply to a job (JobSeeker only).</summary>
    [HttpPost]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> Apply([FromBody] CreateApplicationRequest req)
    {
        var jobSeekerId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        var exists = await appRepo.ExistsAsync(jobSeekerId, req.JobId);
        if (exists) return Conflict(ResponseEnvelope<object>.Fail("You have already applied to this job.", traceId));

        if (string.IsNullOrWhiteSpace(req.PhoneNumber))
            return BadRequest(ResponseEnvelope<object>.Fail("Phone number is required.", traceId));
        if (req.ResumeId == null || req.ResumeId == Guid.Empty)
            return BadRequest(ResponseEnvelope<object>.Fail("Please select a resume to attach.", traceId));

        // Resolve trusted job data from JobService — never trust client-supplied RecruiterId/JobTitle
        var jobDetails = await jobServiceClient.GetJobDetailsAsync(req.JobId);
        if (jobDetails == null)
            return NotFound(ResponseEnvelope<object>.Fail("Job not found.", traceId));

        // Email comes from the authenticated JWT claim, not the request body
        var jobSeekerEmail = GetUserEmail() ?? string.Empty;

        var application = new AppEntity
        {
            JobSeekerId = jobSeekerId,
            JobId = req.JobId,
            RecruiterId = jobDetails.RecruiterId,
            CoverLetter = req.CoverLetter,
            JobSeekerEmail = jobSeekerEmail,
            PhoneNumber = req.PhoneNumber,
            ResumeId = req.ResumeId,
            ApplicantName = GetDisplayName(),
            JobTitle = jobDetails.JobTitle,
            Status = ApplicationStatus.Submitted
        };

        await appRepo.AddAsync(application);
        await appRepo.SaveChangesAsync();

        _ = publisher.PublishStatusChangedAsync(new ApplicationStatusChangedEvent
        {
            ApplicationId = application.Id,
            JobSeekerId = jobSeekerId,
            JobId = req.JobId,
            OldStatus = "",
            NewStatus = ApplicationStatus.Submitted.ToString()
        });

        if (!string.IsNullOrEmpty(jobSeekerEmail))
        {
            try { await emailService.SendApplicationSubmittedAsync(jobSeekerEmail, req.JobId, application.Id); }
            catch (Exception ex) { logger.LogError(ex, "Failed to send application submitted email to {Email}", jobSeekerEmail); }
        }

        return StatusCode(201, ResponseEnvelope<object>.Ok(new { applicationId = application.Id }, traceId: traceId));
    }

    /// <summary>Get application counts per job for the recruiter (server-side aggregation).</summary>
    [HttpGet("recruiter/counts")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetRecruiterApplicationCounts()
    {
        var recruiterId = GetUserId();
        var counts = await appRepo.GetCountsByRecruiterAsync(recruiterId);
        return Ok(ResponseEnvelope<object>.Ok(counts, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get all applications for the recruiter's jobs.</summary>
    [HttpGet("recruiter")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetRecruiterApplications([FromQuery] Guid? jobId)
    {
        var recruiterId = GetUserId();
        var apps = await appRepo.GetByRecruiterAsync(recruiterId, jobId);
        return Ok(ResponseEnvelope<object>.Ok(apps.Select(ToResponse), traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get my applications (JobSeeker).</summary>
    [HttpGet("my")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> GetMyApplications()
    {
        var jobSeekerId = GetUserId();
        var apps = await appRepo.GetByJobSeekerIdAsync(jobSeekerId);
        return Ok(ResponseEnvelope<object>.Ok(apps.Select(ToResponse), traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get application by ID.</summary>
    [HttpGet("{applicationId:guid}")]
    [Authorize]
    public async Task<IActionResult> GetApplication(Guid applicationId)
    {
        var app = await appRepo.GetByIdAsync(applicationId);
        if (app == null) return NotFound(ResponseEnvelope<object>.Fail("Application not found.", HttpContext.TraceIdentifier));
        return Ok(ResponseEnvelope<object>.Ok(ToResponse(app), traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get all applications for a job (Recruiter).</summary>
    [HttpGet("job/{jobId:guid}")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetJobApplications(Guid jobId,
        [FromQuery] string? status, [FromQuery] bool? shortlisted)
    {
        ApplicationStatus? parsedStatus = null;
        if (!string.IsNullOrEmpty(status) && Enum.TryParse<ApplicationStatus>(status, out var s))
            parsedStatus = s;

        var apps = await appRepo.GetByJobIdAsync(jobId, parsedStatus, shortlisted);
        return Ok(ResponseEnvelope<object>.Ok(apps.Select(ToResponse), traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Update application status (Recruiter).</summary>
    [HttpPatch("{applicationId:guid}/status")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> UpdateStatus(Guid applicationId, [FromBody] UpdateStatusRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var app = await appRepo.GetByIdAsync(applicationId);
        if (app == null) return NotFound(ResponseEnvelope<object>.Fail("Application not found.", traceId));

        if (!Enum.TryParse<ApplicationStatus>(req.NewStatus, out var newStatus))
            return BadRequest(ResponseEnvelope<object>.Fail("Invalid status value.", traceId));

        if (!stateMachine.ValidateTransition(app.Status, newStatus))
            return UnprocessableEntity(ResponseEnvelope<object>.Fail(
                $"Cannot transition from {app.Status} to {newStatus}.", traceId));

        var oldStatus = app.Status.ToString();
        app.Status = newStatus;
        app.UpdatedAt = DateTime.UtcNow;
        await appRepo.UpdateAsync(app);
        await appRepo.SaveChangesAsync();

        _ = publisher.PublishStatusChangedAsync(new ApplicationStatusChangedEvent
        {
            ApplicationId = app.Id,
            JobSeekerId = app.JobSeekerId,
            JobId = app.JobId,
            OldStatus = oldStatus,
            NewStatus = newStatus.ToString()
        });

        if (!string.IsNullOrEmpty(app.JobSeekerEmail))
        {
            try { await emailService.SendApplicationStatusChangedAsync(app.JobSeekerEmail, app.JobId, app.Id, newStatus.ToString()); }
            catch (Exception ex) { logger.LogError(ex, "Failed to send status changed email for application {ApplicationId}", applicationId); }
        }

        return Ok(ResponseEnvelope<object>.Ok(new { applicationId, status = newStatus.ToString() }, traceId: traceId));
    }

    /// <summary>Shortlist a candidate (Recruiter).</summary>
    [HttpPatch("{applicationId:guid}/shortlist")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> Shortlist(Guid applicationId)
    {
        var traceId = HttpContext.TraceIdentifier;
        var app = await appRepo.GetByIdAsync(applicationId);
        if (app == null) return NotFound(ResponseEnvelope<object>.Fail("Application not found.", traceId));

        if (!stateMachine.ValidateTransition(app.Status, ApplicationStatus.Shortlisted))
            return UnprocessableEntity(ResponseEnvelope<object>.Fail(
                $"Cannot shortlist from status {app.Status}.", traceId));

        var oldStatus = app.Status.ToString();
        app.Status = ApplicationStatus.Shortlisted;
        app.UpdatedAt = DateTime.UtcNow;
        await appRepo.UpdateAsync(app);
        await appRepo.SaveChangesAsync();

        _ = publisher.PublishStatusChangedAsync(new ApplicationStatusChangedEvent
        {
            ApplicationId = app.Id, JobSeekerId = app.JobSeekerId, JobId = app.JobId,
            OldStatus = oldStatus, NewStatus = ApplicationStatus.Shortlisted.ToString()
        });

        if (!string.IsNullOrEmpty(app.JobSeekerEmail))
        {
            try { await emailService.SendApplicationStatusChangedAsync(app.JobSeekerEmail, app.JobId, app.Id, "Shortlisted"); }
            catch (Exception ex) { logger.LogError(ex, "Failed to send shortlisted email for application {ApplicationId}", applicationId); }
        }

        return Ok(ResponseEnvelope<object>.Ok(new { applicationId, status = "Shortlisted" }, traceId: traceId));
    }

    /// <summary>Withdraw application (JobSeeker, only when Submitted).</summary>
    [HttpDelete("{applicationId:guid}")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> Withdraw(Guid applicationId)
    {
        var traceId = HttpContext.TraceIdentifier;
        var jobSeekerId = GetUserId();
        var app = await appRepo.GetByIdAsync(applicationId);

        if (app == null) return NotFound(ResponseEnvelope<object>.Fail("Application not found.", traceId));
        if (app.JobSeekerId != jobSeekerId) return Forbid();
        if (app.Status != ApplicationStatus.Submitted)
            return UnprocessableEntity(ResponseEnvelope<object>.Fail(
                "Can only withdraw a Submitted application.", traceId));

        app.Status = ApplicationStatus.Withdrawn;
        app.UpdatedAt = DateTime.UtcNow;
        await appRepo.UpdateAsync(app);
        await appRepo.SaveChangesAsync();

        if (!string.IsNullOrEmpty(app.JobSeekerEmail))
        {
            try { await emailService.SendApplicationWithdrawnAsync(app.JobSeekerEmail, app.JobId, app.Id); }
            catch (Exception ex) { logger.LogError(ex, "Failed to send withdrawal email for application {ApplicationId}", applicationId); }
        }

        return Ok(ResponseEnvelope<object>.Ok(new { applicationId, status = "Withdrawn" }, traceId: traceId));
    }
}
