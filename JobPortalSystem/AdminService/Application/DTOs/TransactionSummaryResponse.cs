namespace AdminService.Application.DTOs;
public class TransactionSummaryResponse
{
    public Guid Id { get; set; }
    public Guid WalletId { get; set; }
    public Guid? RecruiterId { get; set; }
    public string? RecruiterName { get; set; }
    public string Type { get; set; } = string.Empty;
    public int Points { get; set; }
    public string? Description { get; set; }
    public decimal? AmountPaid { get; set; }
    public string? Currency { get; set; }
    public DateTime CreatedAt { get; set; }
}
