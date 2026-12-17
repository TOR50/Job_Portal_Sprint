using BCrypt.Net;
using IdentityService.API.Common;
using IdentityService.Application.DTOs;
using IdentityService.Application.Interfaces;
using IdentityService.Domain.Entities;
using IdentityService.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace IdentityService.API.Controllers;

/// <summary>Auth controller — registration, login, token management, profile</summary>
[ApiController]
[Route("auth")]
public class AuthController(
    IUserRepository userRepo,
    IRefreshTokenRepository refreshTokenRepo,
    ITokenService tokenService,
    IEmailService emailService,
    IRedisBlocklistService blocklist,
    IConfiguration config,
    ILogger<AuthController> logger) : ControllerBase
{
    // ── POST /auth/register ──────────────────────────────────────────────────
    /// <summary>Register a new JobSeeker or Recruiter account.</summary>
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;

        // Defence-in-depth: reject Admin role even if the JSON converter is bypassed
        var allowedRoles = new[] { "JobSeeker", "Recruiter" };
        if (!allowedRoles.Contains(req.Role, StringComparer.OrdinalIgnoreCase))
            return BadRequest(ResponseEnvelope<object>.Fail(
                $"Invalid role. Allowed values: {string.Join(", ", allowedRoles)}", traceId));

        if (await userRepo.ExistsAsync(req.Email))
            return Conflict(ResponseEnvelope<object>.Fail("Email already registered.", traceId));

        var user = new User
        {
            Email = req.Email.ToLowerInvariant(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = req.Role,
            DisplayName = req.DisplayName ?? req.Email.Split('@')[0],
            EmailVerificationToken = Guid.NewGuid().ToString("N"),
            EmailVerificationTokenExpiry = DateTime.UtcNow.AddDays(1)
        };

        await userRepo.AddAsync(user);
        await userRepo.SaveChangesAsync();

        try
        {
            await emailService.SendVerificationEmailAsync(user.Email, user.EmailVerificationToken!, user.Role);
            logger.LogInformation("Verification email sent to {Email}", user.Email);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send verification email to {Email}", user.Email);
        }
        return StatusCode(201, ResponseEnvelope<object>.Ok(new { userId = user.Id }, traceId: traceId));
    }

    // ── GET /auth/verify-email ───────────────────────────────────────────────
    /// <summary>Verify email address using token from verification email.</summary>
    [HttpGet("verify-email")]
    public async Task<IActionResult> VerifyEmail([FromQuery] string token)
    {
        var traceId = HttpContext.TraceIdentifier;
        var user = await userRepo.GetByVerificationTokenAsync(token);

        if (user == null)
            return BadRequest(ResponseEnvelope<object>.Fail("Invalid verification token.", traceId));

        if (user.EmailVerificationTokenExpiry < DateTime.UtcNow)
            return BadRequest(ResponseEnvelope<object>.Fail("Verification token has expired.", traceId));

        user.EmailVerified = true;
        user.EmailVerificationToken = null;
        user.EmailVerificationTokenExpiry = null;
        user.UpdatedAt = DateTime.UtcNow;
        await userRepo.SaveChangesAsync();

        // Fire welcome email — non-blocking
        _ = emailService.SendWelcomeEmailAsync(user.Email, user.DisplayName ?? user.Email);

        return Ok(ResponseEnvelope<object>.Ok(new { message = "Email verified successfully." }, traceId: traceId));
    }

    // ── POST /auth/login ─────────────────────────────────────────────────────
    /// <summary>Login with email and password. Returns JWT access token and refresh token.</summary>
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var user = await userRepo.GetByEmailAsync(req.Email);

        if (user == null)
            return Unauthorized(ResponseEnvelope<object>.Fail("Invalid credentials.", traceId));

        // Check lockout
        if (user.LockoutEnd.HasValue && user.LockoutEnd > DateTime.UtcNow)
        {
            var remaining = (int)(user.LockoutEnd.Value - DateTime.UtcNow).TotalSeconds;
            return StatusCode(423, ResponseEnvelope<object>.Fail(
                $"Account locked. Try again in {remaining} seconds.", traceId));
        }

        // Check email verified
        if (!user.EmailVerified)
            return StatusCode(403, ResponseEnvelope<object>.Fail(
                "Please verify your email before logging in.", traceId));

        // Verify password
        if (!BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
        {
            user.FailedLoginAttempts++;
            if (user.FailedLoginAttempts >= 5)
            {
                user.LockoutEnd = DateTime.UtcNow.AddMinutes(15);
                user.FailedLoginAttempts = 0;
                logger.LogWarning("Account locked after 5 failed attempts: {Email}", user.Email);
            }
            await userRepo.SaveChangesAsync();
            return Unauthorized(ResponseEnvelope<object>.Fail("Invalid credentials.", traceId));
        }

        // Success — reset lockout
        user.FailedLoginAttempts = 0;
        user.LockoutEnd = null;
        user.UpdatedAt = DateTime.UtcNow;

        // Issue tokens
        var accessToken = tokenService.GenerateAccessToken(user);
        var rawRefreshToken = tokenService.GenerateRefreshToken();
        var refreshExpiryDays = config.GetValue<int>("Jwt:RefreshTokenExpiryDays", 7);

        var refreshToken = new RefreshToken
        {
            UserId = user.Id,
            TokenHash = BCrypt.Net.BCrypt.HashPassword(rawRefreshToken),
            ExpiresAt = DateTime.UtcNow.AddDays(refreshExpiryDays)
        };
        await refreshTokenRepo.AddAsync(refreshToken);
        await refreshTokenRepo.SaveChangesAsync();
        await userRepo.SaveChangesAsync();

        // Set refresh token as HttpOnly cookie
        Response.Cookies.Append("refresh_token", rawRefreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = false, // set true in production
            SameSite = SameSiteMode.Lax,
            Expires = DateTimeOffset.UtcNow.AddDays(refreshExpiryDays),
            Path = "/"
        });

        var response = new LoginResponse
        {
            AccessToken = accessToken,
            RefreshToken = string.Empty, // no longer sent in body
            ExpiresIn = config.GetValue<int>("Jwt:AccessTokenExpiryMinutes", 40) * 60
        };

        return Ok(ResponseEnvelope<LoginResponse>.Ok(response, traceId: traceId));
    }

    // ── POST /auth/refresh-token ─────────────────────────────────────────────
    /// <summary>Rotate refresh token. Returns new access token and refresh token.</summary>
    [HttpPost("refresh-token")]
    public async Task<IActionResult> RefreshToken()
    {
        var traceId = HttpContext.TraceIdentifier;

        // Read refresh token from HttpOnly cookie
        var rawRefreshToken = Request.Cookies["refresh_token"];
        if (string.IsNullOrEmpty(rawRefreshToken))
            return Unauthorized(ResponseEnvelope<object>.Fail("No refresh token provided.", traceId));

        var stored = await refreshTokenRepo.GetByHashAsync(rawRefreshToken);

        if (stored == null)
            return Unauthorized(ResponseEnvelope<object>.Fail("Invalid or expired refresh token.", traceId));

        // Revoke old token
        await refreshTokenRepo.RevokeAsync(stored.Id);

        // Issue new tokens
        var accessToken = tokenService.GenerateAccessToken(stored.User);
        var newRawRefreshToken = tokenService.GenerateRefreshToken();
        var refreshExpiryDays = config.GetValue<int>("Jwt:RefreshTokenExpiryDays", 7);

        var newRefreshToken = new RefreshToken
        {
            UserId = stored.UserId,
            TokenHash = BCrypt.Net.BCrypt.HashPassword(newRawRefreshToken),
            ExpiresAt = DateTime.UtcNow.AddDays(refreshExpiryDays)
        };
        await refreshTokenRepo.AddAsync(newRefreshToken);
        await refreshTokenRepo.SaveChangesAsync();

        Response.Cookies.Append("refresh_token", newRawRefreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = false,
            SameSite = SameSiteMode.Lax,
            Expires = DateTimeOffset.UtcNow.AddDays(refreshExpiryDays),
            Path = "/"
        });

        var response = new TokenResponse
        {
            AccessToken = accessToken,
            RefreshToken = string.Empty
        };

        return Ok(ResponseEnvelope<TokenResponse>.Ok(response, traceId: traceId));
    }

    // ── POST /auth/logout ────────────────────────────────────────────────────
    /// <summary>Logout — revokes session and adds JWT JTI to blocklist.</summary>
    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout()
    {
        var traceId = HttpContext.TraceIdentifier;
        var authHeader = Request.Headers.Authorization.ToString();
        if (!authHeader.StartsWith("Bearer "))
            return Unauthorized(ResponseEnvelope<object>.Fail("No token provided.", traceId));

        var token = authHeader["Bearer ".Length..].Trim();
        try
        {
            var (_, jti, expiry) = tokenService.ValidateAccessToken(token);
            var ttl = expiry - DateTime.UtcNow;
            if (ttl > TimeSpan.Zero)
                await blocklist.AddToBlocklistAsync(jti, ttl);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not parse token during logout");
        }

        Response.Cookies.Delete("refresh_token");

        return Ok(ResponseEnvelope<object>.Ok(new { message = "Logged out successfully." }, traceId: traceId));
    }

    // ── POST /auth/resend-verification ──────────────────────────────────────
    /// <summary>Resend verification email. Always returns 200 to prevent email enumeration.</summary>
    [HttpPost("resend-verification")]
    public async Task<IActionResult> ResendVerification([FromBody] ForgotPasswordRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var user = await userRepo.GetByEmailAsync(req.Email);

        if (user != null && !user.EmailVerified)
        {
            // Refresh token so old links expire
            user.EmailVerificationToken = Guid.NewGuid().ToString("N");
            user.EmailVerificationTokenExpiry = DateTime.UtcNow.AddDays(1);
            user.UpdatedAt = DateTime.UtcNow;
            await userRepo.SaveChangesAsync();
            try
            {
                await emailService.SendVerificationEmailAsync(user.Email, user.EmailVerificationToken!, user.Role);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to resend verification email to {Email}", user.Email);
            }
        }

        return Ok(ResponseEnvelope<object>.Ok(
            new { message = "If that email exists and is unverified, a new verification link has been sent." },
            traceId: traceId));
    }

    // ── POST /auth/forgot-password ───────────────────────────────────────────
    /// <summary>Send password reset email.</summary>
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var user = await userRepo.GetByEmailAsync(req.Email);

        // Always return 200 to prevent email enumeration
        if (user != null)
        {
            user.PasswordResetToken = Guid.NewGuid().ToString("N");
            user.PasswordResetTokenExpiry = DateTime.UtcNow.AddHours(1);
            user.UpdatedAt = DateTime.UtcNow;
            await userRepo.SaveChangesAsync();
            try
            {
                await emailService.SendPasswordResetEmailAsync(user.Email, user.PasswordResetToken!, user.Role);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to send password reset email to {Email}", user.Email);
            }
        }

        return Ok(ResponseEnvelope<object>.Ok(
            new { message = "If that email exists, a reset link has been sent." }, traceId: traceId));
    }

    // ── POST /auth/reset-password ────────────────────────────────────────────
    /// <summary>Reset password using token from reset email.</summary>
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var user = await userRepo.GetByResetTokenAsync(req.Token);

        if (user == null)
            return BadRequest(ResponseEnvelope<object>.Fail("Invalid reset token.", traceId));

        if (user.PasswordResetTokenExpiry < DateTime.UtcNow)
            return BadRequest(ResponseEnvelope<object>.Fail("Reset token has expired.", traceId));

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);
        user.PasswordResetToken = null;
        user.PasswordResetTokenExpiry = null;
        user.UpdatedAt = DateTime.UtcNow;
        await userRepo.SaveChangesAsync();

        return Ok(ResponseEnvelope<object>.Ok(new { message = "Password reset successfully." }, traceId: traceId));
    }

    // ── GET /auth/me ─────────────────────────────────────────────────────────
    /// <summary>Get current user profile.</summary>
    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetMe()
    {
        var traceId = HttpContext.TraceIdentifier;
        var userId = Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value ?? Guid.Empty.ToString());

        var user = await userRepo.GetByIdAsync(userId);
        if (user == null)
            return NotFound(ResponseEnvelope<object>.Fail("User not found.", traceId));

        var response = new UserProfileResponse
        {
            Id = user.Id,
            Email = user.Email,
            Role = user.Role,
            DisplayName = user.DisplayName,
            EmailVerified = user.EmailVerified,
            CreatedAt = user.CreatedAt
        };

        return Ok(ResponseEnvelope<UserProfileResponse>.Ok(response, traceId: traceId));
    }

    // ── PUT /auth/me ─────────────────────────────────────────────────────────
    /// <summary>Update current user profile (display name only).</summary>
    [HttpPut("me")]
    [Authorize]
    public async Task<IActionResult> UpdateMe([FromBody] UpdateProfileRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var userId = Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value ?? Guid.Empty.ToString());

        var user = await userRepo.GetByIdAsync(userId);
        if (user == null)
            return NotFound(ResponseEnvelope<object>.Fail("User not found.", traceId));

        user.DisplayName = req.DisplayName;
        user.UpdatedAt = DateTime.UtcNow;
        await userRepo.SaveChangesAsync();

        return Ok(ResponseEnvelope<object>.Ok(new { message = "Profile updated." }, traceId: traceId));
    }

    // ── GET /auth/public-key ─────────────────────────────────────────────────
    /// <summary>Get RSA public key in PEM format for JWT validation.</summary>
    [HttpGet("public-key")]
    public IActionResult GetPublicKey()
    {
        var tokenSvc = (TokenService)tokenService;
        var pem = tokenSvc.GetPublicKeyPem();
        if (string.IsNullOrEmpty(pem))
            return StatusCode(503, ResponseEnvelope<object>.Fail("Public key not available.", HttpContext.TraceIdentifier));

        return Ok(ResponseEnvelope<object>.Ok(new { publicKey = pem }, traceId: HttpContext.TraceIdentifier));
    }
}
