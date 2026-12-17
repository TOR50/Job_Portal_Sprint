using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace IdentityService.Application.DTOs;

public class RegisterRequest
{
    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    [MinLength(8)]
    public string Password { get; set; } = string.Empty;

    /// <summary>Allowed values: "JobSeeker" or "Recruiter". Admin accounts cannot be self-registered.</summary>
    [Required]
    [JsonConverter(typeof(AllowedRoleConverter))]
    public string Role { get; set; } = string.Empty;

    public string? DisplayName { get; set; }
}
