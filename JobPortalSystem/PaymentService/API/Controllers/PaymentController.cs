using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PaymentService.API.Common;
using PaymentService.Application.DTOs;
using PaymentService.Application.Interfaces;
using PaymentService.Domain;

namespace PaymentService.API.Controllers;

[ApiController]
[Route("payments")]
public class PaymentController(
    IWalletService walletService,
    IRazorpayService razorpayService,
    ITransactionRepository txnRepo,
    IWalletRepository walletRepo,
    ILogger<PaymentController> logger) : ControllerBase
{
    private Guid GetUserId() => Guid.Parse(
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

    private static TransactionResponse ToTxnResponse(Domain.Entities.Transaction t) => new()
    {
        Id = t.Id, WalletId = t.WalletId, Type = t.Type.ToString(), Points = t.Points,
        Description = t.Description, IdempotencyKey = t.IdempotencyKey,
        RazorpayPaymentId = t.RazorpayPaymentId, AmountPaid = t.AmountPaid,
        Currency = t.Currency, BalanceAfter = t.BalanceAfter, CreatedAt = t.CreatedAt
    };

    /// <summary>Get recruiter wallet balance.</summary>
    [HttpGet("wallet/balance")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetBalance()
    {
        var recruiterId = GetUserId();
        var balance = await walletService.GetBalanceAsync(recruiterId);
        return Ok(ResponseEnvelope<WalletBalanceResponse>.Ok(new WalletBalanceResponse { Balance = balance }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Initiate points purchase via Razorpay.</summary>
    [HttpPost("wallet/purchase")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> Purchase([FromBody] PurchaseRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = GetUserId();
        try
        {
            var (orderId, amount) = await razorpayService.CreateOrderAsync(req.AmountInPaise, recruiterId);
            var response = new PurchaseOrderResponse { OrderId = orderId, Amount = amount, Currency = "INR" };
            return Ok(ResponseEnvelope<PurchaseOrderResponse>.Ok(response, traceId: traceId));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Razorpay order creation failed");
            return StatusCode(502, ResponseEnvelope<object>.Fail("Payment gateway error.", traceId));
        }
    }

    /// <summary>Returns the available point packages. Frontend must fetch this instead of hardcoding prices.</summary>
    [HttpGet("packages")]
    public IActionResult GetPackages()
    {
        return Ok(ResponseEnvelope<IEnumerable<PackageOptionResponse>>.Ok(
            PackageCatalog.Packages, traceId: HttpContext.TraceIdentifier));
    }

    private static int ResolvePoints(int amountInPaise)
    {
        // Exact package match first
        if (PackageCatalog.PointsMap.TryGetValue(amountInPaise, out var pts)) return pts;
        // Fallback: 1 point per rupee (1 paise = 0.01 point)
        return amountInPaise / 100;
    }

    /// <summary>Verify Razorpay payment and credit wallet.</summary>
    [HttpPost("wallet/verify-payment")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> VerifyPayment([FromBody] VerifyPaymentRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = GetUserId();
        try
        {
            var isValid = razorpayService.VerifyPaymentSignature(req.OrderId, req.PaymentId, req.Signature);
            if (!isValid)
                return BadRequest(ResponseEnvelope<object>.Fail("Invalid payment signature.", traceId));

            var points = ResolvePoints(req.AmountInPaise);
            var amountInRupees = req.AmountInPaise / 100m;

            var credited = await walletService.CreditAsync(
                recruiterId, points, req.PaymentId, req.PaymentId, amountInRupees);

            if (!credited)
                return Ok(ResponseEnvelope<object>.Ok(
                    new { message = "Payment already processed.", pointsAdded = 0 }, traceId: traceId));

            var newBalance = await walletService.GetBalanceAsync(recruiterId);
            return Ok(ResponseEnvelope<object>.Ok(
                new { message = "Payment verified and wallet credited.", pointsAdded = points, newBalance },
                traceId: traceId));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Payment verification failed");
            return StatusCode(502, ResponseEnvelope<object>.Fail("Payment verification failed.", traceId));
        }
    }

    /// <summary>Add points directly to wallet (for testing).</summary>
    [HttpPost("wallet/add-points")]
    [Authorize(Roles = "Recruiter,Admin")]
    public async Task<IActionResult> AddPoints([FromBody] AddPointsRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = req.RecruiterId != Guid.Empty ? req.RecruiterId : GetUserId();
        var idempotencyKey = $"manual_{recruiterId}_{DateTime.UtcNow.Ticks}";
        await walletService.CreditAsync(recruiterId, req.Points, idempotencyKey);
        var balance = await walletService.GetBalanceAsync(recruiterId);
        return Ok(ResponseEnvelope<object>.Ok(new { message = $"{req.Points} points added.", newBalance = balance }, traceId: traceId));
    }

    /// <summary>Razorpay webhook — verifies HMAC and credits wallet.</summary>
    [HttpPost("wallet/webhook")]
    public async Task<IActionResult> Webhook()
    {
        var traceId = HttpContext.TraceIdentifier;
        Request.EnableBuffering();
        var rawBody = await new StreamReader(Request.Body).ReadToEndAsync();
        var signature = Request.Headers["X-Razorpay-Signature"].ToString();

        if (!razorpayService.VerifyWebhookSignature(rawBody, signature))
        {
            logger.LogWarning("Webhook signature verification failed");
            return BadRequest(ResponseEnvelope<object>.Fail("Invalid webhook signature.", traceId));
        }

        try
        {
            using var doc = JsonDocument.Parse(rawBody);
            var root = doc.RootElement;
            var eventType = root.GetProperty("event").GetString();

            if (eventType == "payment.captured")
            {
                var payment = root.GetProperty("payload").GetProperty("payment").GetProperty("entity");
                var paymentId    = payment.GetProperty("id").GetString()!;
                var amountInPaise = payment.GetProperty("amount").GetInt32();

                // recruiterId is embedded in order notes by CreateOrderAsync
                var notes = payment.TryGetProperty("notes", out var n) ? n : default;
                var recruiterIdStr = notes.ValueKind != JsonValueKind.Undefined
                    ? notes.TryGetProperty("recruiterId", out var rid) ? rid.GetString() : null
                    : null;

                if (recruiterIdStr == null || !Guid.TryParse(recruiterIdStr, out var recruiterId))
                {
                    logger.LogWarning("Webhook missing recruiterId in notes for payment {PaymentId}", paymentId);
                    // Still return 200 so Razorpay doesn't retry indefinitely
                    return Ok(ResponseEnvelope<object>.Ok(new { message = "Processed" }, traceId: traceId));
                }

                var points = ResolvePoints(amountInPaise);
                var amountInRupees = amountInPaise / 100m;

                await walletService.CreditAsync(recruiterId, points, paymentId, paymentId, amountInRupees);
                logger.LogInformation("Webhook credited {Points} points to recruiter {RecruiterId} for payment {PaymentId}",
                    points, recruiterId, paymentId);
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Webhook processing error");
        }

        return Ok(ResponseEnvelope<object>.Ok(new { message = "Processed" }, traceId: traceId));
    }

    /// <summary>Internal endpoint — deduct points for an action.</summary>
    [HttpPost("wallet/deduct")]
    public async Task<IActionResult> Deduct([FromBody] DeductRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var (success, error) = await walletService.DeductAsync(req.RecruiterId, req.Action);
        if (!success)
        {
            if (error.Contains("Insufficient")) return StatusCode(402, ResponseEnvelope<object>.Fail(error, traceId));
            if (error.Contains("conflict")) return Conflict(ResponseEnvelope<object>.Fail(error, traceId));
            return BadRequest(ResponseEnvelope<object>.Fail(error, traceId));
        }
        return Ok(ResponseEnvelope<object>.Ok(new { message = "Points deducted." }, traceId: traceId));
    }

    /// <summary>Unlock candidate contact details (Recruiter).</summary>
    [HttpPost("wallet/unlock-contact")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> UnlockContact([FromBody] UnlockContactRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = GetUserId();
        var (success, error) = await walletService.DeductAsync(recruiterId, "ContactUnlock");
        if (!success)
        {
            if (error.Contains("Insufficient")) return StatusCode(402, ResponseEnvelope<object>.Fail(error, traceId));
            return BadRequest(ResponseEnvelope<object>.Fail(error, traceId));
        }
        return Ok(ResponseEnvelope<object>.Ok(new { jobSeekerId = req.JobSeekerId, message = "Contact unlocked." }, traceId: traceId));
    }

    /// <summary>Returns the Razorpay public key ID for the frontend checkout.</summary>
    [HttpGet("config")]
    public IActionResult GetConfig([FromServices] IConfiguration config)
    {
        var keyId = config["Razorpay:KeyId"] ?? "";
        return Ok(ResponseEnvelope<object>.Ok(new { razorpayKeyId = keyId }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Deduct points for viewing a resume (pay-per-view, no unlock tracking).</summary>
    [HttpPost("wallet/deduct-resume-view")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> DeductResumeView([FromBody] ResourceRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = GetUserId();

        // Check if already unlocked — no double-charging
        var alreadyUnlocked = await walletRepo.IsUnlockedAsync(recruiterId, req.ResourceId, "ResumeView");
        if (alreadyUnlocked)
        {
            var currentBalance = await walletService.GetBalanceAsync(recruiterId);
            return Ok(ResponseEnvelope<object>.Ok(
                new { message = "Resume already unlocked.", balance = currentBalance, alreadyUnlocked = true },
                traceId: traceId));
        }

        var (success, error) = await walletService.DeductAsync(recruiterId, "ResumeView");
        if (!success)
            return error.Contains("Insufficient")
                ? StatusCode(402, ResponseEnvelope<object>.Fail(error, traceId))
                : BadRequest(ResponseEnvelope<object>.Fail(error, traceId));

        await walletRepo.RecordUnlockAsync(recruiterId, req.ResourceId, "ResumeView");

        var balance = await walletService.GetBalanceAsync(recruiterId);
        return Ok(ResponseEnvelope<object>.Ok(new { message = "Points deducted for resume view.", balance }, traceId: traceId));
    }

    /// <summary>Deduct points for downloading a resume PDF (one-time unlock).</summary>
    [HttpPost("wallet/deduct-resume-download")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> DeductResumeDownload([FromBody] ResourceRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = GetUserId();

        // Check if already unlocked — no double-charging
        var alreadyUnlocked = await walletRepo.IsUnlockedAsync(recruiterId, req.ResourceId, "ResumePdfDownload");
        if (alreadyUnlocked)
        {
            var currentBalance = await walletService.GetBalanceAsync(recruiterId);
            return Ok(ResponseEnvelope<object>.Ok(
                new { message = "Resume PDF already unlocked.", balance = currentBalance, alreadyUnlocked = true },
                traceId: traceId));
        }

        var (success, error) = await walletService.DeductAsync(recruiterId, "ResumePdfDownload");
        if (!success)
            return error.Contains("Insufficient")
                ? StatusCode(402, ResponseEnvelope<object>.Fail(error, traceId))
                : BadRequest(ResponseEnvelope<object>.Fail(error, traceId));

        await walletRepo.RecordUnlockAsync(recruiterId, req.ResourceId, "ResumePdfDownload");

        var balance = await walletService.GetBalanceAsync(recruiterId);
        return Ok(ResponseEnvelope<object>.Ok(new { message = "Points deducted for resume download.", balance }, traceId: traceId));
    }

    /// <summary>Check unlock status for a list of resource IDs in one call.</summary>
    [HttpPost("wallet/unlock-status")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetUnlockStatus([FromBody] UnlockStatusRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = GetUserId();
        var result = await walletRepo.GetUnlockStatusAsync(recruiterId, req.ResourceIds, req.ResourceType ?? "ResumeView");
        return Ok(ResponseEnvelope<object>.Ok(result, traceId: traceId));
    }

    /// <summary>Get recruiter transaction history.</summary>
    [HttpGet("wallet/transactions")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetTransactions([FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        var recruiterId = GetUserId();
        var wallet = await walletRepo.GetByRecruiterIdAsync(recruiterId);
        if (wallet == null) return Ok(ResponseEnvelope<object>.Ok(Array.Empty<TransactionResponse>(), traceId: HttpContext.TraceIdentifier));

        var txns = await txnRepo.GetByWalletIdAsync(wallet.Id, page, limit);
        return Ok(ResponseEnvelope<object>.Ok(txns.Select(ToTxnResponse), new { page, limit }, HttpContext.TraceIdentifier));
    }

    /// <summary>Admin — all transactions.</summary>
    [HttpGet("admin/transactions")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAllTransactions([FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        var txns = await txnRepo.GetAllPagedAsync(page, limit);
        var total = await txnRepo.CountAllAsync();
        return Ok(ResponseEnvelope<object>.Ok(txns.Select(ToTxnResponse), new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    /// <summary>Admin — revenue report grouped by day.</summary>
    [HttpGet("admin/revenue")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetRevenue()
    {
        var revenue = await txnRepo.GetRevenueByDayAsync();
        return Ok(ResponseEnvelope<object>.Ok(revenue, traceId: HttpContext.TraceIdentifier));
    }
}
