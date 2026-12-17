namespace AdminService.Domain.ReadModels;

public class WalletReadModel
{
    public Guid Id { get; set; }
    public Guid RecruiterId { get; set; }
    public int PointsBalance { get; set; }
    public DateTime UpdatedAt { get; set; }
}
