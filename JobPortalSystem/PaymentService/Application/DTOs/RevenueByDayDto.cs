namespace PaymentService.Application.DTOs;

public class RevenueByDayDto
{
    public DateTime Date { get; set; }
    public decimal TotalAmount { get; set; }
    public int Count { get; set; }
}
