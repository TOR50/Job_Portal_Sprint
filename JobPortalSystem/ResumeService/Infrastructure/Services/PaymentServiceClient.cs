using System.Text;
using System.Text.Json;
using ResumeService.Application.Interfaces;

namespace ResumeService.Infrastructure.Services;

public class PaymentServiceClient(HttpClient httpClient, ILogger<PaymentServiceClient> logger) : IPaymentServiceClient
{
    public async Task<(bool success, string error)> DeductPointsAsync(Guid recruiterId, string action)
    {
        try
        {
            var body = JsonSerializer.Serialize(new { recruiterId, action });
            var content = new StringContent(body, Encoding.UTF8, "application/json");
            var response = await httpClient.PostAsync("/payments/wallet/deduct", content);

            if (response.IsSuccessStatusCode)
                return (true, string.Empty);

            if ((int)response.StatusCode == 402)
                return (false, "INSUFFICIENT_POINTS");

            var err = await response.Content.ReadAsStringAsync();
            logger.LogError("PaymentService deduct returned {Status}: {Body}", response.StatusCode, err);
            return (false, $"Payment service error: {response.StatusCode}");
        }
        catch (HttpRequestException ex)
        {
            logger.LogError(ex, "PaymentService unreachable");
            return (false, "PAYMENT_SERVICE_UNAVAILABLE");
        }
    }
}
