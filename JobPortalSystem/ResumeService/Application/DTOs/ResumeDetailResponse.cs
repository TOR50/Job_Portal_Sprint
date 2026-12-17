using System.Text.Json.Serialization;

namespace ResumeService.Application.DTOs;

public class ResumeDetailResponse
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string TemplateId { get; set; } = string.Empty;
    [JsonIgnore]
    public string? Certifications { get; set; }
    [JsonPropertyName("certifications")]
    public List<string> Certifications_List { get; set; } = new();
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string? UploadedFilePath { get; set; }
    public List<EducationDto> Educations { get; set; } = new();
    public List<ExperienceDto> Experiences { get; set; } = new();
    public List<SkillDto> Skills { get; set; } = new();
    public List<ProjectDto> Projects { get; set; } = new();
}
