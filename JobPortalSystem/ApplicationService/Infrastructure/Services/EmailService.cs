using ApplicationService.Application.Interfaces;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace ApplicationService.Infrastructure.Services;

public class EmailService(IConfiguration config, ILogger<EmailService> logger) : IEmailService
{
    public Task SendApplicationSubmittedAsync(string toEmail, Guid jobId, Guid applicationId) =>
        SendEmailAsync(toEmail,
            "Your application has been submitted ✓",
            BuildEmail(
                preheader: "We've received your application. Good luck!",
                title: "Application Submitted",
                statusColor: "#059669",
                statusIcon: "✓",
                statusLabel: "Submitted",
                body: $"""
                    <p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6">
                        Great news — your application has been <strong>successfully submitted</strong>.
                        The recruiter will review it and you'll be notified of any updates.
                    </p>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F9FAFB;border-radius:8px;margin:0 0 16px;">
                        <tr>
                            <td style="padding:16px 20px;">
                                <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Application Reference</p>
                                <p style="margin:0;font-size:13px;color:#374151;font-family:monospace;">{applicationId}</p>
                            </td>
                        </tr>
                    </table>
                    <p style="margin:0;color:#6B7280;font-size:13px;line-height:1.6">
                        You can track your application status from your dashboard at any time.
                    </p>
                """,
                ctaUrl: "http://localhost:4201/applications",
                ctaText: "View My Applications",
                footer: "You're receiving this because you applied for a job on Job Portal."
            ));

    public Task SendApplicationStatusChangedAsync(string toEmail, Guid jobId, Guid applicationId, string newStatus) =>
        SendEmailAsync(toEmail,
            $"Application update: {newStatus}",
            BuildEmail(
                preheader: $"Your application status has changed to {newStatus}.",
                title: "Application Status Update",
                statusColor: StatusColor(newStatus),
                statusIcon: StatusIcon(newStatus),
                statusLabel: newStatus,
                body: $"""
                    <p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6">
                        {StatusMessage(newStatus)}
                    </p>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F9FAFB;border-radius:8px;margin:0 0 16px;">
                        <tr>
                            <td style="padding:16px 20px;">
                                <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Application Reference</p>
                                <p style="margin:0;font-size:13px;color:#374151;font-family:monospace;">{applicationId}</p>
                            </td>
                        </tr>
                    </table>
                """,
                ctaUrl: $"http://localhost:4201/applications/{applicationId}",
                ctaText: "View Application Details",
                footer: "You're receiving this because you applied for a job on Job Portal."
            ));

    public Task SendApplicationWithdrawnAsync(string toEmail, Guid jobId, Guid applicationId) =>
        SendEmailAsync(toEmail,
            "Application withdrawn",
            BuildEmail(
                preheader: "Your application has been withdrawn successfully.",
                title: "Application Withdrawn",
                statusColor: "#6B7280",
                statusIcon: "×",
                statusLabel: "Withdrawn",
                body: $"""
                    <p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6">
                        Your application has been <strong>withdrawn</strong> as requested.
                        You can apply to other opportunities at any time.
                    </p>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F9FAFB;border-radius:8px;margin:0 0 16px;">
                        <tr>
                            <td style="padding:16px 20px;">
                                <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Application Reference</p>
                                <p style="margin:0;font-size:13px;color:#374151;font-family:monospace;">{applicationId}</p>
                            </td>
                        </tr>
                    </table>
                """,
                ctaUrl: "http://localhost:4201/jobs",
                ctaText: "Browse More Jobs",
                footer: "You're receiving this because you applied for a job on Job Portal."
            ));

    private static string StatusColor(string status) => status switch
    {
        "Reviewed"    => "#D97706",
        "Shortlisted" => "#059669",
        "Rejected"    => "#DC2626",
        _             => "#3B82F6"
    };

    private static string StatusIcon(string status) => status switch
    {
        "Reviewed"    => "👁",
        "Shortlisted" => "⭐",
        "Rejected"    => "✕",
        _             => "●"
    };

    private static string StatusMessage(string status) => status switch
    {
        "Reviewed"    => "A recruiter has <strong>reviewed your application</strong>. Your profile is being considered — stay tuned for further updates.",
        "Shortlisted" => "Congratulations! You have been <strong>shortlisted</strong> for this position. The recruiter may reach out to you soon to discuss next steps.",
        "Rejected"    => "After careful consideration, the recruiter has decided not to move forward with your application at this time. Don't be discouraged — keep applying!",
        _             => $"Your application status has been updated to <strong>{status}</strong>."
    };

    private static string BuildEmail(string preheader, string title, string statusColor, string statusIcon, string statusLabel, string body, string ctaUrl, string ctaText, string footer)
    {
        return $"""
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <meta http-equiv="X-UA-Compatible" content="IE=edge" />
          <title>{title}</title>
        </head>
        <body style="margin:0;padding:0;background-color:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">{preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F3F4F6;padding:40px 16px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">

                  <!-- Brand header -->
                  <tr>
                    <td align="center" style="padding-bottom:24px;">
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background-color:#3D0C11;border-radius:12px;padding:12px 24px;">
                            <span style="color:#ffffff;font-size:18px;font-weight:700;">Job Portal</span>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Main card -->
                  <tr>
                    <td style="background-color:#ffffff;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;">

                      <!-- Accent bar -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background:linear-gradient(135deg,#3D0C11 0%,#6B1219 100%);height:4px;"></td>
                        </tr>
                      </table>

                      <!-- Status badge -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="padding:32px 40px 0;text-align:center;">
                            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                              <tr>
                                <td style="background-color:{statusColor}1A;border:1.5px solid {statusColor}40;border-radius:100px;padding:8px 20px;">
                                  <span style="color:{statusColor};font-size:14px;font-weight:600;">{statusIcon}&nbsp; {statusLabel}</span>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>

                      <!-- Card body -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="padding:24px 40px 40px;">
                            <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;line-height:1.3;">{title}</h1>
                            {body}
                            <!-- CTA Button -->
                            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 0;">
                              <tr>
                                <td style="border-radius:8px;background-color:#3D0C11;">
                                  <a href="{ctaUrl}"
                                     style="display:inline-block;padding:13px 28px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;line-height:1;">
                                    {ctaText}
                                  </a>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="padding:24px 0 0;text-align:center;">
                      <p style="margin:0 0 8px;font-size:12px;color:#9CA3AF;line-height:1.5;">{footer}</p>
                      <p style="margin:0;font-size:12px;color:#D1D5DB;">&copy; {DateTime.UtcNow.Year} Job Portal. All rights reserved.</p>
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
        try
        {
            var host     = config["Smtp:Host"]     ?? "smtp.gmail.com";
            var port     = config.GetValue<int>("Smtp:Port", 587);
            var username = config["Smtp:Username"] ?? string.Empty;
            var password = config["Smtp:Password"] ?? string.Empty;
            var fromName = config["Smtp:FromName"] ?? "Job Portal";

            if (string.IsNullOrEmpty(password) || password == "your-app-password")
            {
                logger.LogWarning("Email sending bypassed — Smtp:Password not configured.");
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
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send email to {Email}", toEmail);
        }
    }
}
