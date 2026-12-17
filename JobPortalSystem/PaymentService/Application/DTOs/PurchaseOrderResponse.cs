namespace PaymentService.Application.DTOs;

public class PurchaseOrderResponse
{
    public string OrderId { get; set; } = string.Empty;
    public int Amount { get; set; }
    public string Currency { get; set; } = "INR";
}
