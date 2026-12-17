using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ResumeService.API.Common;
using ResumeService.Application.DTOs;
using ResumeService.Application.Interfaces;
using ResumeService.Domain.Entities;
using System.Security.Claims;
using System.Text.Json;

namespace ResumeService.API.Controllers;

[ApiController]
[Route("resumes")]
public class ResumesController(
    IResumeRepository resumeRepo,
    IPdfGeneratorService pdfService,
    ILogger<ResumesController> logger) : ControllerBase
{
    private Guid GetUserId() =>
        Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? Guid.Empty.ToString());

    [HttpGet("templates")]
    public IActionResult GetTemplates() =>
        Ok(ResponseEnvelope<object>.Ok(
            new[]
            {
                new TemplateResponse { TemplateId = "Classic",  Name = "Classic"  },
                new TemplateResponse { TemplateId = "Modern",   Name = "Modern"   },
                new TemplateResponse { TemplateId = "Minimal",  Name = "Minimal"  },
                new TemplateResponse { TemplateId = "Creative", Name = "Creative" }
            },
            traceId: HttpContext.TraceIdentifier));

    [HttpGet("my")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> GetMyResumes()
    {
        var ownerId = GetUserId();
        var resumes = await resumeRepo.GetByOwnerWithSectionsAsync(ownerId);
        var response = resumes.Select(ToResumeDetailResponse).ToList();
        return Ok(ResponseEnvelope<object>.Ok(response, traceId: HttpContext.TraceIdentifier));
    }

    [HttpPost]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> CreateResume([FromBody] CreateResumeRequest req)
    {
        var ownerId = GetUserId();
        var resume = new Resume
        {
            OwnerId = ownerId,
            Title = req.Title,
            Summary = req.Summary,
            TemplateId = req.TemplateId ?? "Classic",
            Certifications = SerializeCertifications(req.Certifications)
        };

        if (req.Educations != null)
            foreach (var e in req.Educations)
                resume.Educations.Add(new ResumeEducation
                {
                    Institution = e.Institution, Degree = e.Degree,
                    FieldOfStudy = e.FieldOfStudy, StartDate = e.StartDate, EndDate = e.EndDate,
                    Current = e.Current
                });

        if (req.Experiences != null)
            foreach (var e in req.Experiences)
                resume.Experiences.Add(new ResumeExperience
                {
                    Company = e.Company, JobTitle = e.JobTitle, Description = e.Description,
                    StartDate = e.StartDate, EndDate = e.EndDate,
                    IsCurrentRole = e.IsCurrentRole || e.Current
                });

        if (req.Skills != null)
            foreach (var s in req.Skills)
                resume.Skills.Add(new ResumeSkill { Name = s.Name, Level = s.Level });

        if (req.Projects != null)
            foreach (var p in req.Projects)
                resume.Projects.Add(new ResumeProject { Name = p.Name, Description = p.Description, Url = p.Url });

        await resumeRepo.AddAsync(resume);
        await resumeRepo.SaveChangesAsync();
        return StatusCode(201, ResponseEnvelope<object>.Ok(new { id = resume.Id, resumeId = resume.Id }, traceId: HttpContext.TraceIdentifier));
    }

    [HttpPut("{resumeId:guid}")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> UpdateResume(Guid resumeId, [FromBody] CreateResumeRequest req)
    {
        var ownerId = GetUserId();
        // Load just the resume header (no includes) to verify ownership
        var existing = await resumeRepo.GetByIdAsync(resumeId);
        if (existing == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", HttpContext.TraceIdentifier));
        if (existing.OwnerId != ownerId)
            return Forbid();

        // Delete all child sections directly (bypasses change tracker)
        await resumeRepo.RemoveSectionsAsync(existing);

        // Update the resume header fields via direct SQL — no SaveChanges on tracked entity
        await resumeRepo.UpdateResumeHeaderAsync(resumeId, req.Title, req.Summary,
            req.TemplateId ?? existing.TemplateId, SerializeCertifications(req.Certifications));

        // Insert new sections
        var newEducations = req.Educations?.Select(e => new ResumeEducation
        {
            ResumeId = resumeId, Institution = e.Institution, Degree = e.Degree,
            FieldOfStudy = e.FieldOfStudy, StartDate = e.StartDate, EndDate = e.EndDate,
            Current = e.Current
        }).ToList() ?? [];

        var newExperiences = req.Experiences?.Select(e => new ResumeExperience
        {
            ResumeId = resumeId, Company = e.Company, JobTitle = e.JobTitle,
            Description = e.Description, StartDate = e.StartDate, EndDate = e.EndDate,
            IsCurrentRole = e.IsCurrentRole || e.Current
        }).ToList() ?? [];

        var newSkills = req.Skills?.Select(s => new ResumeSkill
        {
            ResumeId = resumeId, Name = s.Name, Level = s.Level
        }).ToList() ?? [];

        var newProjects = req.Projects?.Select(p => new ResumeProject
        {
            ResumeId = resumeId, Name = p.Name, Description = p.Description, Url = p.Url
        }).ToList() ?? [];

        await resumeRepo.InsertSectionsAsync(newEducations, newExperiences, newSkills, newProjects);

        return Ok(ResponseEnvelope<object>.Ok(new { id = resumeId, resumeId }, traceId: HttpContext.TraceIdentifier));
    }

    [HttpDelete("{resumeId:guid}")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> DeleteResume(Guid resumeId)
    {
        var ownerId = GetUserId();
        var existing = await resumeRepo.GetByIdAsync(resumeId);
        if (existing == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", HttpContext.TraceIdentifier));
        if (existing.OwnerId != ownerId)
            return Forbid();

        await resumeRepo.DeleteResumeAsync(resumeId);
        return Ok(ResponseEnvelope<object>.Ok(new { deleted = true }, traceId: HttpContext.TraceIdentifier));
    }

    [HttpGet("{resumeId:guid}/pdf")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> GetPdf(Guid resumeId)
    {
        var ownerId = GetUserId();
        var resume = await resumeRepo.GetByIdWithSectionsAsync(resumeId);

        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", HttpContext.TraceIdentifier));
        if (resume.OwnerId != ownerId)
            return Forbid();

        var pdf = pdfService.GeneratePdf(resume);
        return File(pdf, "application/pdf", $"resume-{resumeId}.pdf");
    }

    /// <summary>Upload a PDF resume file (JobSeeker only). Returns a resumeId usable when applying.</summary>
    [HttpPost("upload")]
    [Authorize(Roles = "JobSeeker")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<IActionResult> UploadResume([FromForm] IFormFile file, [FromForm] string? title)
    {
        var traceId = HttpContext.TraceIdentifier;
        if (file == null || file.Length == 0)
            return BadRequest(ResponseEnvelope<object>.Fail("No file provided.", traceId));

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext != ".pdf")
            return BadRequest(ResponseEnvelope<object>.Fail("Only PDF files are accepted.", traceId));

        var ownerId = GetUserId();
        var resumeTitle = !string.IsNullOrWhiteSpace(title) ? title.Trim()
            : Path.GetFileNameWithoutExtension(file.FileName);

        var uploadsRoot = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "resume-uploads", ownerId.ToString());
        Directory.CreateDirectory(uploadsRoot);

        var fileName = $"{Guid.NewGuid()}.pdf";
        var filePath = Path.Combine(uploadsRoot, fileName);
        await using (var stream = System.IO.File.Create(filePath))
            await file.CopyToAsync(stream);

        var resume = new Resume
        {
            OwnerId = ownerId,
            Title = resumeTitle,
            TemplateId = "Uploaded",
            Summary = $"Uploaded PDF: {file.FileName}"
        };

        await resumeRepo.AddAsync(resume);
        await resumeRepo.SaveChangesAsync();
        await resumeRepo.SetUploadedFilePathAsync(resume.Id, $"resume-uploads/{ownerId}/{fileName}");

        return StatusCode(201, ResponseEnvelope<object>.Ok(
            new { id = resume.Id, resumeId = resume.Id, title = resume.Title, fileName = file.FileName },
            traceId: traceId));
    }

    /// <summary>Download the uploaded PDF for a resume (owner only).</summary>
    [HttpGet("{resumeId:guid}/download")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> DownloadResume(Guid resumeId)
    {
        var ownerId = GetUserId();
        var resume = await resumeRepo.GetByIdAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", HttpContext.TraceIdentifier));
        if (resume.OwnerId != ownerId)
            return Forbid();

        if (string.IsNullOrWhiteSpace(resume.UploadedFilePath))
            return NotFound(ResponseEnvelope<object>.Fail("No uploaded file for this resume.", HttpContext.TraceIdentifier));

        var fullPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", resume.UploadedFilePath);
        if (!System.IO.File.Exists(fullPath))
            return NotFound(ResponseEnvelope<object>.Fail("File not found on server.", HttpContext.TraceIdentifier));

        var bytes = await System.IO.File.ReadAllBytesAsync(fullPath);
        return File(bytes, "application/pdf", $"{resume.Title}.pdf");
    }

    [HttpGet("{resumeId:guid}/view")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> ViewResume(Guid resumeId)
    {
        var traceId = HttpContext.TraceIdentifier;

        var resume = await resumeRepo.GetByIdWithSectionsAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", traceId));

        return Ok(ResponseEnvelope<object>.Ok(ToResumeDetailResponse(resume), traceId: traceId));
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private static string? SerializeCertifications(List<string>? certs) =>
        certs == null || certs.Count == 0 ? null : JsonSerializer.Serialize(certs);

    private static List<string> DeserializeCertifications(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch { return [json]; } // handle legacy plain-string values
    }

    // ── Mapping helpers ──────────────────────────────────────────────────────

    private static ResumeResponse ToResumeResponse(Resume r) => new()
    {
        Id = r.Id,
        OwnerId = r.OwnerId,
        Title = r.Title,
        Summary = r.Summary,
        TemplateId = r.TemplateId,
        Certifications = r.Certifications,
        CreatedAt = r.CreatedAt,
        UpdatedAt = r.UpdatedAt
    };

    private static ResumeDetailResponse ToResumeDetailResponse(Resume r) => new()
    {
        Id = r.Id,
        OwnerId = r.OwnerId,
        Title = r.Title,
        Summary = r.Summary,
        TemplateId = r.TemplateId,
        Certifications = r.Certifications,
        Certifications_List = DeserializeCertifications(r.Certifications),
        CreatedAt = r.CreatedAt,
        UpdatedAt = r.UpdatedAt,
        UploadedFilePath = r.UploadedFilePath,
        Educations = r.Educations.Select(e => new EducationDto
        {
            Institution = e.Institution, Degree = e.Degree,
            FieldOfStudy = e.FieldOfStudy, StartDate = e.StartDate, EndDate = e.EndDate,
            Current = e.Current
        }).ToList(),
        Experiences = r.Experiences.Select(e => new ExperienceDto
        {
            Company = e.Company, JobTitle = e.JobTitle, Description = e.Description,
            StartDate = e.StartDate, EndDate = e.EndDate, IsCurrentRole = e.IsCurrentRole,
            Current = e.IsCurrentRole
        }).ToList(),
        Skills = r.Skills.Select(s => new SkillDto { Name = s.Name, Level = s.Level }).ToList(),
        Projects = r.Projects.Select(p => new ProjectDto { Name = p.Name, Description = p.Description, Url = p.Url }).ToList()
    };
}
