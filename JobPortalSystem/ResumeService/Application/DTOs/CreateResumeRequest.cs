namespace ResumeService.Application.DTOs;

public class CreateResumeRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? TemplateId { get; set; }
    public List<string>? Certifications { get; set; }
    public List<EducationDto>? Educations { get; set; }
    public List<ExperienceDto>? Experiences { get; set; }
    public List<SkillDto>? Skills { get; set; }
    public List<ProjectDto>? Projects { get; set; }
}
