namespace PaymentService.Application.DTOs;

public class DeductRequest
{
    public Guid RecruiterId { get; set; }
    public string Action { get; set; } = string.Empty;
}
