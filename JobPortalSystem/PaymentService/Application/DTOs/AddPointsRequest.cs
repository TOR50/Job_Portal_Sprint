namespace PaymentService.Application.DTOs;

public class AddPointsRequest
{
    public Guid RecruiterId { get; set; }
    public int Points { get; set; }
}
