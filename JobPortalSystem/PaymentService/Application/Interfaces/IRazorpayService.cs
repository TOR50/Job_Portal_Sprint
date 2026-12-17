namespace PaymentService.Application.Interfaces;

public interface IRazorpayService
{
    Task<(string orderId, int amountInPaise)> CreateOrderAsync(int amountInPaise, Guid? recruiterId = null);
    bool VerifyWebhookSignature(string rawBody, string signature);
    bool VerifyPaymentSignature(string orderId, string paymentId, string signature);
}
