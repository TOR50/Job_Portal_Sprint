namespace ResumeService.Application.Interfaces;

public interface IPaymentServiceClient
{
    Task<(bool success, string error)> DeductPointsAsync(Guid recruiterId, string action);
}
