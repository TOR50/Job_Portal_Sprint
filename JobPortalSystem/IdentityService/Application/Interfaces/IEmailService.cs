namespace IdentityService.Application.Interfaces;

public interface IEmailService
{
    Task SendVerificationEmailAsync(string toEmail, string verificationToken, string role);
    Task SendPasswordResetEmailAsync(string toEmail, string resetToken, string role);
    Task SendWelcomeEmailAsync(string toEmail, string displayName);
}
