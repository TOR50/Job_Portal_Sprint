using IdentityService.Application.Interfaces;
using SendGrid;
using SendGrid.Helpers.Mail;

namespace IdentityService.Infrastructure.Services;

public class SendGridEmailService(IConfiguration config, ILogger<SendGridEmailService> logger) : IEmailService
{
    public async Task SendVerificationEmailAsync(string toEmail, string verificationToken, string role)
    {
        var baseUrl = role switch
        {
            "JobSeeker" => config["AppBaseUrl:JobSeeker"] ?? "http://localhost:4201",
            "Recruiter" => config["AppBaseUrl:Recruiter"] ?? "http://localhost:4202",
            "Admin"     => config["AppBaseUrl:Admin"]     ?? "http://localhost:4200",
            _           => config["AppBaseUrl"]            ?? "http://localhost:4200"
        };
        var verifyUrl = $"{baseUrl}/verify-email?token={Uri.EscapeDataString(verificationToken)}";
        await SendEmailAsync(toEmail, "Verify your email",
            $"<p>Click to verify: <a href='{verifyUrl}'>{verifyUrl}</a></p>");
    }

    public async Task SendPasswordResetEmailAsync(string toEmail, string resetToken, string role)
    {
        var baseUrl = role switch
        {
            "JobSeeker" => config["AppBaseUrl:JobSeeker"] ?? "http://localhost:4201",
            "Recruiter" => config["AppBaseUrl:Recruiter"] ?? "http://localhost:4202",
            "Admin"     => config["AppBaseUrl:Admin"]     ?? "http://localhost:4200",
            _           => config["AppBaseUrl"]            ?? "http://localhost:4200"
        };
        var resetUrl = $"{baseUrl}/reset-password?token={Uri.EscapeDataString(resetToken)}";
        await SendEmailAsync(toEmail, "Reset your password",
            $"<p>Click to reset: <a href='{resetUrl}'>{resetUrl}</a></p>");
    }

    public Task SendWelcomeEmailAsync(string toEmail, string displayName)
    {
        return SendEmailAsync(toEmail, "Welcome to Job Portal!",
            $"<h2>Welcome, {displayName}!</h2><p>Your email has been verified. You can now sign in.</p>");
    }

    private async Task SendEmailAsync(string toEmail, string subject, string htmlContent)
    {
        try
        {
            var apiKey = config["SendGrid:ApiKey"];
            if (string.IsNullOrEmpty(apiKey) || apiKey.StartsWith("SG.PLACEHOLDER"))
            {
                logger.LogWarning("SendGrid API key not configured. Email to {Email} with subject '{Subject}' was not sent.", toEmail, subject);
                return;
            }

            var client = new SendGridClient(apiKey);
            var from = new EmailAddress(config["SendGrid:FromEmail"] ?? "noreply@jobportal.local", config["SendGrid:FromName"] ?? "Job Portal");
            var to = new EmailAddress(toEmail);
            var msg = MailHelper.CreateSingleEmail(from, to, subject, string.Empty, htmlContent);
            var response = await client.SendEmailAsync(msg);

            if (!response.IsSuccessStatusCode)
                logger.LogError("SendGrid returned {StatusCode} for email to {Email}", response.StatusCode, toEmail);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send email to {Email} — swallowing error", toEmail);
        }
    }
}
