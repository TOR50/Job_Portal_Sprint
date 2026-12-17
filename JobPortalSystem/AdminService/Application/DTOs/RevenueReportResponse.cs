namespace AdminService.Application.DTOs;
public class RevenueReportResponse
{
    public DateTime Date { get; set; }
    public decimal TotalAmount { get; set; }
    public int Count { get; set; }
}
