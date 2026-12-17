namespace PaymentService.Application.DTOs;

public class TransactionResponse
{
    public Guid Id { get; set; }
    public Guid WalletId { get; set; }
    public string Type { get; set; } = string.Empty;
    public int Points { get; set; }
    public int BalanceAfter { get; set; }
    public string? Description { get; set; }
    public string? IdempotencyKey { get; set; }
    public string? RazorpayPaymentId { get; set; }
    public decimal? AmountPaid { get; set; }
    public string? Currency { get; set; }
    public DateTime CreatedAt { get; set; }
}
