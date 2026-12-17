using System.Text.Json;
using System.Text.Json.Serialization;

namespace IdentityService.Application.DTOs;

/// <summary>
/// Deserializes the Role field and rejects any value that is not "JobSeeker" or "Recruiter".
/// This prevents privilege escalation via self-registration as Admin.
/// </summary>
public class AllowedRoleConverter : JsonConverter<string>
{
    private static readonly HashSet<string> AllowedRoles =
        new(StringComparer.OrdinalIgnoreCase) { "JobSeeker", "Recruiter" };

    public override string? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var value = reader.GetString();
        if (value == null || !AllowedRoles.Contains(value))
            throw new JsonException($"Invalid role. Allowed values: {string.Join(", ", AllowedRoles)}");

        // Normalize casing
        return AllowedRoles.First(r => r.Equals(value, StringComparison.OrdinalIgnoreCase));
    }

    public override void Write(Utf8JsonWriter writer, string value, JsonSerializerOptions options)
        => writer.WriteStringValue(value);
}
