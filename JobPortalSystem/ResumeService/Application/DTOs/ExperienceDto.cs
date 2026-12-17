namespace ResumeService.Application.DTOs;

public class ExperienceDto
{
    public string Company { get; set; } = string.Empty;
    public string JobTitle { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public bool IsCurrentRole { get; set; }
    public bool Current { get; set; }
}
