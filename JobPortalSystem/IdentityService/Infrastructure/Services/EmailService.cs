using IdentityService.Application.Interfaces;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace IdentityService.Infrastructure.Services;

public class EmailService(IConfiguration config, ILogger<EmailService> logger) : IEmailService
{
    private string GetFrontendBase(string role) => role switch
    {
        "JobSeeker" => config["AppBaseUrl:JobSeeker"] ?? "http://localhost:4201",
        "Recruiter" => config["AppBaseUrl:Recruiter"] ?? "http://localhost:4202",
        "Admin"     => config["AppBaseUrl:Admin"]     ?? "http://localhost:4200",
        _           => config["AppBaseUrl"]            ?? "http://localhost:4200"
    };

    public Task SendVerificationEmailAsync(string toEmail, string verificationToken, string role)
    {
        var frontendBase = GetFrontendBase(role);
        var verifyUrl = $"{frontendBase}/verify-email?token={Uri.EscapeDataString(verificationToken)}";

        return SendEmailAsync(toEmail, "Verify your Job Portal email address",
            BuildEmail(
                preheader: "One click to activate your account.",
                title: "Verify Your Email",
                body: $"""
                    <p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6">
                        Welcome to <strong>Job Portal</strong>! You're almost ready to get started.
                        Please verify your email address by clicking the button below.
                    </p>
                    <p style="margin:0 0 8px;color:#6B7280;font-size:13px">This link expires in <strong>24 hours</strong>.</p>
                """,
                ctaUrl: verifyUrl,
                ctaText: "Verify Email Address",
                footer: "If you didn't create an account, you can safely ignore this email."
            ));
    }

    public Task SendPasswordResetEmailAsync(string toEmail, string resetToken, string role)
    {
        var frontendBase = GetFrontendBase(role);
        var resetUrl = $"{frontendBase}/reset-password?token={Uri.EscapeDataString(resetToken)}";

        return SendEmailAsync(toEmail, "Reset your Job Portal password",
            BuildEmail(
                preheader: "Reset your password — link expires in 1 hour.",
                title: "Password Reset Request",
                body: $"""
                    <p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6">
                        We received a request to reset the password for your Job Portal account.
                        Click the button below to choose a new password.
                    </p>
                    <p style="margin:0 0 8px;color:#6B7280;font-size:13px">This link expires in <strong>1 hour</strong>.</p>
                """,
                ctaUrl: resetUrl,
                ctaText: "Reset My Password",
                footer: "If you didn't request a password reset, you can safely ignore this email. Your password will not change."
            ));
    }

    public Task SendWelcomeEmailAsync(string toEmail, string displayName)
    {
        return SendEmailAsync(toEmail, $"Welcome to Job Portal, {displayName}!",
            BuildEmail(
                preheader: "Your account is verified and ready to use.",
                title: $"Welcome, {displayName}!",
                body: $"""
                    <p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6">
                        Your email has been verified and your <strong>Job Portal</strong> account is now active.
                    </p>
                    <p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6">
                        Here's what you can do next:
                    </p>
                    <ul style="margin:0 0 16px;padding-left:20px;color:#374151;font-size:15px;line-height:1.8">
                        <li>Browse thousands of job opportunities</li>
                        <li>Build a professional resume with our resume builder</li>
                        <li>Apply to jobs with a single click</li>
                        <li>Track your application status in real time</li>
                    </ul>
                """,
                ctaUrl: "http://localhost:4201/jobs",
                ctaText: "Browse Jobs Now",
                footer: "You're receiving this email because you created a Job Portal account."
            ));
    }

    private static string BuildEmail(string preheader, string title, string body, string ctaUrl, string ctaText, string footer)
    {
        return $"""
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <meta http-equiv="X-UA-Compatible" content="IE=edge" />
          <title>{title}</title>
          <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
        </head>
        <body style="margin:0;padding:0;background-color:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          <!-- Preheader (hidden preview text) -->
          <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">{preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F3F4F6;padding:40px 16px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">

                  <!-- Logo / Brand header -->
                  <tr>
                    <td align="center" style="padding-bottom:24px;">
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background-color:#3D0C11;border-radius:12px;padding:12px 24px;">
                            <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:-0.3px;">Job Portal</span>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Main card -->
                  <tr>
                    <td style="background-color:#ffffff;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,0.08),0 1px 2px rgba(0,0,0,0.04);overflow:hidden;">

                      <!-- Accent bar -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background:linear-gradient(135deg,#3D0C11 0%,#6B1219 100%);height:4px;"></td>
                        </tr>
                      </table>

                      <!-- Card body -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="padding:40px 40px 32px;">
                            <h1 style="margin:0 0 24px;font-size:24px;font-weight:700;color:#111827;line-height:1.3;">{title}</h1>
                            {body}
                            <!-- CTA Button -->
                            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:32px 0 0;">
                              <tr>
                                <td style="border-radius:8px;background-color:#3D0C11;">
                                  <a href="{ctaUrl}"
                                     style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;border-radius:8px;line-height:1;">
                                    {ctaText}
                                  </a>
                                </td>
                              </tr>
                            </table>
                            <!-- Fallback link -->
                            <p style="margin:20px 0 0;font-size:12px;color:#9CA3AF;line-height:1.5;">
                              Or copy and paste this link into your browser:<br/>
                              <a href="{ctaUrl}" style="color:#3D0C11;word-break:break-all;">{ctaUrl}</a>
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="padding:24px 0 0;text-align:center;">
                      <p style="margin:0 0 8px;font-size:12px;color:#9CA3AF;line-height:1.5;">{footer}</p>
                      <p style="margin:0;font-size:12px;color:#D1D5DB;">
                        &copy; {DateTime.UtcNow.Year} Job Portal. All rights reserved.
                      </p>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
        """;
    }

    private async Task SendEmailAsync(string toEmail, string subject, string htmlContent)
    {
        var host     = config["Smtp:Host"]     ?? "smtp.gmail.com";
        var port     = config.GetValue<int>("Smtp:Port", 587);
        var username = config["Smtp:Username"] ?? string.Empty;
        var password = config["Smtp:Password"] ?? string.Empty;
        var fromName = config["Smtp:FromName"] ?? "Job Portal";

        if (string.IsNullOrEmpty(password) || password == "your-app-password")
        {
            logger.LogWarning("Email sending bypassed — Smtp:Password not configured. Would have sent '{Subject}' to {Email}", subject, toEmail);
            return;
        }

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(fromName, username));
        message.To.Add(new MailboxAddress(string.Empty, toEmail));
        message.Subject = subject;
        message.Body = new BodyBuilder { HtmlBody = htmlContent }.ToMessageBody();

        using var client = new SmtpClient();
        await client.ConnectAsync(host, port, SecureSocketOptions.StartTls);
        await client.AuthenticateAsync(username, password);
        await client.SendAsync(message);
        await client.DisconnectAsync(true);

        logger.LogInformation("Email sent to {Email} — {Subject}", toEmail, subject);
    }
}
