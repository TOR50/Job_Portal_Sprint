# Technical Design: Job Portal Backend

## Overview

The Job Portal & Resume Builder backend is a .NET 8 microservices system composed of six domain services and one API Gateway, all running locally. Each service owns its own SQL Server database via EF Core Code-First. Cross-cutting infrastructure includes Redis (JTI blocklist), Elasticsearch 8 (job search), RabbitMQ (application events), Razorpay TEST API (payments), SendGrid (email), and QuestPDF (PDF generation).

### Service Port Map

| Service            | Port |
|--------------------|------|
| ApiGateway         | 5000 |
| IdentityService    | 5001 |
| JobCatalogService  | 5002 |
| ApplicationService | 5003 |
| ResumeService      | 5004 |
| PaymentService     | 5005 |
| AdminService       | 5006 |

### Solution Cleanup

- Remove the `Authentication Service` folder (with space) from the file system and solution.
- Add `IdentityService` to `JobPortalSystem.slnx`.
- Update all `.csproj` files from `net10.0` to `net8.0`.
- Final `JobPortalSystem.slnx` references: `IdentityService`, `JobCatalogService`, `ApplicationService`, `ResumeService`, `PaymentService`, `AdminService`, `ApiGateway`, plus one test project per service.


## Architecture

```mermaid
graph TD
    Client["Angular Clients (deferred)"]
    GW["ApiGateway :5000\n(Ocelot + JWT RS256 validation)"]
    IS["IdentityService :5001\n(Auth, JWT, Users)"]
    JC["JobCatalogService :5002\n(Jobs, Companies, ES)"]
    AS["ApplicationService :5003\n(Applications, RabbitMQ)"]
    RS["ResumeService :5004\n(Resumes, QuestPDF)"]
    PS["PaymentService :5005\n(Razorpay, Wallet)"]
    ADM["AdminService :5006\n(Audit, Reports)"]

    Redis[("Redis\nJTI Blocklist")]
    ES[("Elasticsearch 8\nJob Index")]
    RMQ[("RabbitMQ\napplication-events")]
    SQL[("SQL Server\n6 databases")]

    Client --> GW
    GW --> IS
    GW --> JC
    GW --> AS
    GW --> RS
    GW --> PS
    GW --> ADM
    IS --> Redis
    IS --> SQL
    JC --> ES
    JC --> SQL
    AS --> RMQ
    AS --> SQL
    RS --> PS
    RS --> SQL
    PS --> SQL
    ADM --> SQL
```

### Key Architectural Decisions

- **RS256 JWT**: IdentityService holds the RSA private key; all other services (and ApiGateway) fetch the public key from `GET /auth/public-key` at startup for token validation.
- **No shared library project**: Each service is self-contained. `ResponseEnvelope<T>` and middleware are duplicated per service to avoid coupling.
- **AdminService cross-DB reads**: AdminService connects directly to `IdentityDb` and `PaymentDb` via separate connection strings — no HTTP calls between services for admin queries.
- **ResumeService → PaymentService**: The only inter-service HTTP call is `POST /payments/wallet/deduct` from ResumeService using `HttpClient`.


## Components and Interfaces

### Cross-Cutting Concerns (per service)

#### ResponseEnvelope\<T\>

Each service defines this class locally:

```csharp
public class ResponseEnvelope<T>
{
    public bool Success { get; init; }
    public T? Data { get; init; }
    public object? Meta { get; init; }
    public string? Error { get; init; }
    public string TraceId { get; init; } = string.Empty;

    public static ResponseEnvelope<T> Ok(T data, object? meta = null, string traceId = "") =>
        new() { Success = true, Data = data, Meta = meta, TraceId = traceId };

    public static ResponseEnvelope<T> Fail(string error, string traceId = "") =>
        new() { Success = false, Error = error, TraceId = traceId };
}
```

#### Serilog Configuration (Program.cs pattern)

```csharp
builder.Host.UseSerilog((ctx, cfg) =>
{
    cfg.ReadFrom.Configuration(ctx.Configuration)
       .Enrich.FromLogContext()
       .WriteTo.Console(new CompactJsonFormatter())
       .WriteTo.File(new CompactJsonFormatter(),
           path: "logs/service-.log",
           rollingInterval: RollingInterval.Day);
});
// Middleware:
app.UseSerilogRequestLogging();
```

#### Global Exception Middleware

```csharp
public class GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext ctx)
    {
        try { await next(ctx); }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled exception");
            ctx.Response.StatusCode = 500;
            ctx.Response.ContentType = "application/json";
            var envelope = ResponseEnvelope<object>.Fail(
                "An unexpected error occurred.", ctx.TraceIdentifier);
            await ctx.Response.WriteAsJsonAsync(envelope);
        }
    }
}
```

#### FluentValidation Pipeline

```csharp
// Registration
builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddFluentValidationAutoValidation();

// Produces HTTP 400 with ResponseEnvelope on failure via a custom IValidationFailureResponse
```

A custom `ValidationFailureFilter` or `IActionFilter` intercepts `ModelState` failures and returns `ResponseEnvelope<object>.Fail(firstError, traceId)`.


### IdentityService Interfaces

**Controllers:**
- `POST /auth/register` — `RegisterRequest { Email, Password, Role }`
- `GET /auth/verify-email?token=` — verifies email token
- `POST /auth/login` — `LoginRequest { Email, Password }` → `LoginResponse { AccessToken, RefreshToken }`
- `POST /auth/refresh-token` — `RefreshTokenRequest { RefreshToken }`
- `POST /auth/logout` — requires Bearer token
- `POST /auth/forgot-password` — `ForgotPasswordRequest { Email }`
- `POST /auth/reset-password` — `ResetPasswordRequest { Token, NewPassword }`
- `GET /auth/me` — requires Bearer token → `UserProfileResponse`
- `PUT /auth/me` — `UpdateProfileRequest { DisplayName }` — requires Bearer token
- `GET /auth/public-key` — returns RSA public key as PEM string (no auth required)

**Services:**
- `ITokenService` — GenerateAccessToken, GenerateRefreshToken, ValidateRefreshToken
- `IEmailService` — SendVerificationEmail, SendPasswordResetEmail
- `IRedisBlocklistService` — AddToBlocklist(jti, ttl), IsBlocked(jti)

### ApiGateway Interfaces

- Ocelot middleware handles all routing via `ocelot.json`
- `IJwtPublicKeyProvider` — fetches and caches RSA public key from IdentityService
- Rate limiting via `AspNetCoreRateLimit` or Ocelot built-in rate limiting

### JobCatalogService Interfaces

**Controllers:**
- `POST /jobs` — `CreateJobRequest`
- `GET /jobs/{id}` — job detail
- `PUT /jobs/{id}` — `UpdateJobRequest`
- `PATCH /jobs/{id}/status` — `UpdateModerationStatusRequest { Status }`
- `GET /jobs/search?q=&location=&jobType=&salaryMin=&salaryMax=` — ES search
- `GET /jobs/company/{companyId}` — jobs by company
- `GET /companies/{id}` — company profile
- `GET /companies/{id}/reviews` — company reviews
- `POST /companies/{id}/reviews` — `CreateReviewRequest`

**Services:**
- `IElasticsearchService` — IndexJob, UpdateJob, RemoveJob, Search
- `IJobSyncService` — SyncOnStartup (reconciles JobDb ↔ ES index)

### ApplicationService Interfaces

**Controllers:**
- `POST /applications` — `CreateApplicationRequest { JobId }`
- `GET /applications/my` — JobSeeker's applications
- `PATCH /applications/{id}/status` — `UpdateStatusRequest { NewStatus }`
- `PATCH /applications/{id}/shortlist` — shortlist action
- `DELETE /applications/{id}` — withdraw (sets Withdrawn)

**Services:**
- `IApplicationStateMachine` — ValidateTransition(current, next), GetAllowedTransitions(current)
- `IRabbitMqPublisher` — PublishStatusChanged(event)

### ResumeService Interfaces

**Controllers:**
- `POST /resumes` — `CreateResumeRequest`
- `GET /resumes/my` — user's resumes
- `PUT /resumes/{id}` — `UpdateResumeRequest`
- `GET /resumes/{id}/pdf` — returns `application/pdf`
- `GET /resumes/{id}/view` — recruiter view (deducts points)
- `GET /resumes/templates` — list of 4 templates

**Services:**
- `IPdfGeneratorService` — GeneratePdf(resume, templateId)
- `IPaymentServiceClient` — DeductPoints(recruiterId, action)
- `IResumeTemplateRegistry` — GetTemplate(templateId)

### PaymentService Interfaces

**Controllers:**
- `POST /payments/wallet/purchase` — `PurchaseRequest { Amount }`
- `POST /payments/wallet/webhook` — Razorpay webhook (raw body)
- `GET /payments/wallet/balance` — recruiter balance
- `POST /payments/wallet/deduct` — `DeductRequest { RecruiterId, Action }`
- `POST /payments/wallet/unlock-contact` — `UnlockContactRequest { JobSeekerId }`
- `GET /payments/wallet/transactions` — paginated recruiter transactions
- `GET /payments/admin/transactions` — all transactions (Admin)
- `GET /payments/admin/revenue` — revenue grouped by day (Admin)

**Services:**
- `IRazorpayService` — CreateOrder, VerifyWebhookSignature
- `IWalletService` — GetBalance, Deduct (with optimistic concurrency retry), Credit
- `IDeductionRuleService` — GetPointsForAction(action)

### AdminService Interfaces

**Controllers:**
- `GET /admin/users` — paginated users (reads IdentityDb)
- `PUT /admin/users/{id}/role` — `UpdateRoleRequest { Role }`
- `DELETE /admin/users/{id}` — soft-delete
- `GET /admin/jobs/moderation-queue` — pending jobs (reads JobDb)
- `POST /admin/jobs/{id}/approve` — approve job
- `POST /admin/jobs/{id}/flag` — flag job
- `GET /admin/audit-logs` — paginated audit logs
- `GET /admin/reports/transactions` — payment summary (reads PaymentDb)
- `GET /admin/reports/revenue` — revenue report (reads PaymentDb)


## DTO Layer (Requirement 28)

Every microservice defines a `DTOs/` folder (IdentityService uses `Models/DTOs/`) containing all request and response DTO classes. No EF Core entity is ever returned directly from a controller — entities are mapped to response DTOs before being wrapped in `ResponseEnvelope<T>`.

### Folder Structure Per Service

```
{ServiceName}/
  Controllers/
  Data/
    Entities/
    Migrations/
    {Service}DbContext.cs
  DTOs/               ← all request + response DTOs live here
    Requests/         ← optional sub-folder grouping (or flat)
    Responses/
  Repositories/       ← see Repository Pattern section below
  Middleware/
  Common/
  Program.cs
```

IdentityService uses `Models/DTOs/` to match its existing `Models/` convention.

### DTO Inventory Per Service

| Service | Request DTOs | Response DTOs |
|---|---|---|
| IdentityService | `RegisterRequest`, `LoginRequest`, `RefreshTokenRequest`, `ForgotPasswordRequest`, `ResetPasswordRequest`, `UpdateProfileRequest` | `LoginResponse`, `UserProfileResponse`, `TokenResponse` |
| JobCatalogService | `CreateJobRequest`, `UpdateJobRequest`, `UpdateModerationStatusRequest`, `CreateReviewRequest` | `JobResponse`, `JobSummaryResponse`, `CompanyResponse`, `CompanyReviewResponse` |
| ApplicationService | `CreateApplicationRequest`, `UpdateStatusRequest` | `ApplicationResponse` |
| ResumeService | `CreateResumeRequest`, `EducationDto`, `ExperienceDto`, `SkillDto`, `ProjectDto` | `ResumeResponse`, `ResumeDetailResponse`, `TemplateResponse` |
| PaymentService | `PurchaseRequest`, `DeductRequest`, `UnlockContactRequest`, `AddPointsRequest` | `WalletBalanceResponse`, `TransactionResponse`, `PurchaseOrderResponse` |
| AdminService | `UpdateRoleRequest` | `UserAdminResponse`, `JobModerationResponse`, `AuditLogResponse`, `TransactionSummaryResponse`, `RevenueReportResponse` |

### Mapping Approach

Mapping is done manually inside the controller action (or a thin private static helper on the controller). No AutoMapper or third-party mapper is introduced — the DTO inventory is small enough that explicit mapping keeps the code transparent and avoids magic.

```csharp
// Example: IdentityService — GET /auth/me
[HttpGet("me")]
public async Task<IActionResult> GetProfile()
{
    var user = await _userRepository.GetByIdAsync(UserId);
    if (user is null) return NotFound(ResponseEnvelope<object>.Fail("User not found", TraceId));

    var dto = new UserProfileResponse
    {
        Id          = user.Id,
        Email       = user.Email,
        Role        = user.Role,
        DisplayName = user.DisplayName,
        EmailVerified = user.EmailVerified,
        CreatedAt   = user.CreatedAt
    };
    return Ok(ResponseEnvelope<UserProfileResponse>.Ok(dto, traceId: TraceId));
}
```

FluentValidation validators reference the DTO type directly:

```csharp
public class RegisterRequestValidator : AbstractValidator<RegisterRequest>
{
    public RegisterRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8);
        RuleFor(x => x.Role).Must(r => r == "JobSeeker" || r == "Recruiter");
    }
}
```


## Repository Pattern (Requirement 29)

Every microservice defines a `Repositories/` folder containing one interface and one EF Core implementation per aggregate root. Controllers inject repository interfaces — no `DbContext` appears in controller constructors.

### Repository Interface and Implementation Names Per Service

| Service | Interfaces | Implementations |
|---|---|---|
| IdentityService | `IUserRepository`, `IRefreshTokenRepository` | `UserRepository`, `RefreshTokenRepository` |
| JobCatalogService | `IJobRepository`, `ICompanyRepository`, `ICompanyReviewRepository` | `JobRepository`, `CompanyRepository`, `CompanyReviewRepository` |
| ApplicationService | `IApplicationRepository` | `ApplicationRepository` |
| ResumeService | `IResumeRepository` | `ResumeRepository` |
| PaymentService | `IWalletRepository`, `ITransactionRepository`, `IPointsDeductionRuleRepository` | `WalletRepository`, `TransactionRepository`, `PointsDeductionRuleRepository` |
| AdminService | `IAuditLogRepository` | `AuditLogRepository` |

### Interface Contract Pattern

Each interface exposes only the operations the service actually needs — no generic `IRepository<T>` base. Example for IdentityService:

```csharp
public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id);
    Task<User?> GetByEmailAsync(string email);
    Task<bool> ExistsAsync(string email);
    Task AddAsync(User user);
    Task UpdateAsync(User user);
    Task SaveChangesAsync();
}

public interface IRefreshTokenRepository
{
    Task<RefreshToken?> GetActiveByUserIdAsync(Guid userId);
    Task AddAsync(RefreshToken token);
    Task RevokeAsync(Guid tokenId);
    Task SaveChangesAsync();
}
```

Implementations wrap `DbContext` directly and call `SaveChangesAsync` internally:

```csharp
public class UserRepository(IdentityDbContext db) : IUserRepository
{
    public Task<User?> GetByIdAsync(Guid id) =>
        db.Users.FirstOrDefaultAsync(u => u.Id == id && !u.IsDeleted);

    public Task<User?> GetByEmailAsync(string email) =>
        db.Users.FirstOrDefaultAsync(u => u.Email == email && !u.IsDeleted);

    public Task<bool> ExistsAsync(string email) =>
        db.Users.AnyAsync(u => u.Email == email);

    public async Task AddAsync(User user) { await db.Users.AddAsync(user); }

    public async Task UpdateAsync(User user) { db.Users.Update(user); }

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
```

### Controller Wiring Pattern

Controllers receive repository interfaces via constructor injection, bind request bodies to DTOs, call repository methods, map results to response DTOs, and return `ResponseEnvelope<T>`:

```csharp
[ApiController]
[Route("auth")]
public class AuthController(
    IUserRepository userRepo,
    IRefreshTokenRepository refreshTokenRepo,
    ITokenService tokenService,
    IEmailService emailService,
    IRedisBlocklistService blocklist) : ControllerBase
{
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        if (await userRepo.ExistsAsync(request.Email))
            return Conflict(ResponseEnvelope<object>.Fail("Email already registered", TraceId));

        var user = new User { /* map from request */ };
        await userRepo.AddAsync(user);
        await userRepo.SaveChangesAsync();

        // fire-and-forget email
        _ = emailService.SendVerificationEmailAsync(user.Email, user.EmailVerificationToken!);

        return StatusCode(201, ResponseEnvelope<object>.Ok(null!, traceId: TraceId));
    }
}
```

### DI Registration (Scoped)

All repositories are registered as `Scoped` in `Program.cs`:

```csharp
// IdentityService — Program.cs
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();

// JobCatalogService
builder.Services.AddScoped<IJobRepository, JobRepository>();
builder.Services.AddScoped<ICompanyRepository, CompanyRepository>();
builder.Services.AddScoped<ICompanyReviewRepository, CompanyReviewRepository>();

// ApplicationService
builder.Services.AddScoped<IApplicationRepository, ApplicationRepository>();

// ResumeService
builder.Services.AddScoped<IResumeRepository, ResumeRepository>();

// PaymentService
builder.Services.AddScoped<IWalletRepository, WalletRepository>();
builder.Services.AddScoped<ITransactionRepository, TransactionRepository>();
builder.Services.AddScoped<IPointsDeductionRuleRepository, PointsDeductionRuleRepository>();

// AdminService
builder.Services.AddScoped<IAuditLogRepository, AuditLogRepository>();
```

`Scoped` lifetime means one repository instance per HTTP request, sharing the same `DbContext` instance within that request — consistent with EF Core's recommended `AddDbContext` (also scoped by default).


## Data Models

### IdentityDb

```csharp
public class User
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;       // UNIQUE INDEX
    public string PasswordHash { get; set; } = string.Empty; // bcrypt
    public string Role { get; set; } = string.Empty;         // "JobSeeker" | "Recruiter" | "Admin"
    public string? DisplayName { get; set; }
    public bool EmailVerified { get; set; }
    public string? EmailVerificationToken { get; set; }
    public DateTime? EmailVerificationTokenExpiry { get; set; }
    public string? PasswordResetToken { get; set; }
    public DateTime? PasswordResetTokenExpiry { get; set; }
    public int FailedLoginAttempts { get; set; }
    public DateTime? LockoutEnd { get; set; }
    public bool IsDeleted { get; set; }                      // soft-delete
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public ICollection<RefreshToken> RefreshTokens { get; set; } = [];
}

public class RefreshToken
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public string TokenHash { get; set; } = string.Empty;   // bcrypt hash
    public DateTime ExpiresAt { get; set; }
    public bool IsRevoked { get; set; }
    public DateTime CreatedAt { get; set; }
}
```

**IdentityDbContext indexes:** `User.Email` (unique), `RefreshToken.UserId`.

**RSA Key Management (local dev):** On first startup, IdentityService generates a 2048-bit RSA key pair, saves `private.pem` and `public.pem` to a configurable path (default: `keys/`). The private key path is set in `appsettings.json` under `Jwt:PrivateKeyPath`. The public key is served at `GET /auth/public-key`.

**JWT Claims:** `sub` (userId), `email`, `role`, `jti` (Guid), `iss`, `aud`, `exp`, `iat`. Algorithm: RS256.

**Account Lockout:** After 5 consecutive failed logins, set `LockoutEnd = UtcNow + 15 minutes` and `FailedLoginAttempts = 0`. On successful login, reset `FailedLoginAttempts = 0` and `LockoutEnd = null`.

**Redis JTI Blocklist:** Key pattern `jti:{jti}`, value `"1"`, TTL = remaining token lifetime. On each protected request, check `EXISTS jti:{jti}` before processing.


### JobDb

```csharp
public class Company
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Website { get; set; }
    public string? LogoUrl { get; set; }
    public DateTime CreatedAt { get; set; }
    public ICollection<Job> Jobs { get; set; } = [];
    public ICollection<CompanyReview> Reviews { get; set; } = [];
}

public class CompanyReview
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company Company { get; set; } = null!;
    public Guid ReviewerId { get; set; }   // UserId from IdentityService
    public int Rating { get; set; }        // 1–5
    public string? Comment { get; set; }
    public bool IsApproved { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class Job
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company Company { get; set; } = null!;
    public Guid PostedByRecruiterId { get; set; }  // UserId from IdentityService
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string JobType { get; set; } = string.Empty;  // "FullTime" | "PartTime" | "Contract" | "Remote"
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
    public string ModerationStatus { get; set; } = "Pending"; // "Pending" | "Approved" | "Flagged"
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
```

**Elasticsearch Job Index Document:**

```csharp
public class JobIndexDocument
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string JobType { get; set; } = string.Empty;
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string ModerationStatus { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
```

Index name: `jobs`. Mapping: `title` and `description` as `text` (analyzed), `location` and `jobType` as `keyword`, `salaryMin`/`salaryMax` as `double`, `moderationStatus` as `keyword`.

Search query: `bool` query with `multi_match` on `title`+`description` for `q`, `term` filters for `location`/`jobType`, `range` filter for salary, and a mandatory `term` filter `moderationStatus = Approved`.

**Startup Sync:** On `IHostedService.StartAsync`, query all `Approved` jobs from JobDb and bulk-index any missing from ES (compare by ID).


### ApplicationDb

```csharp
public enum ApplicationStatus
{
    Submitted,
    Reviewed,
    Shortlisted,
    Rejected,
    Withdrawn
}

public class Application
{
    public Guid Id { get; set; }
    public Guid JobSeekerId { get; set; }   // UserId from IdentityService
    public Guid JobId { get; set; }
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Submitted;
    public string? CoverLetter { get; set; }
    public DateTime AppliedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
```

**Unique index:** `(JobSeekerId, JobId)` — enforces no duplicate applications.

**State Machine Transitions:**

```
Submitted  → Reviewed
Submitted  → Rejected
Submitted  → Withdrawn  (JobSeeker DELETE action only)
Reviewed   → Shortlisted
Reviewed   → Rejected
Shortlisted → Rejected
```

Any other transition returns HTTP 422. `Withdrawn` and `Rejected` are terminal states.

**RabbitMQ Event Schema:**

```csharp
public class ApplicationStatusChangedEvent
{
    public Guid ApplicationId { get; set; }
    public Guid JobSeekerId { get; set; }
    public Guid JobId { get; set; }
    public string OldStatus { get; set; } = string.Empty;
    public string NewStatus { get; set; } = string.Empty;
    public DateTime ChangedAt { get; set; }
}
```

Exchange: `application-events`, type: `fanout`, durable: `true`. Published as JSON. On connection failure, log and swallow — do not fail the HTTP response.


### ResumeDb

```csharp
public class Resume
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }   // UserId from IdentityService
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? Certifications { get; set; }  // stored as JSON string
    public string TemplateId { get; set; } = "Classic"; // "Classic"|"Modern"|"Minimal"|"Creative"
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public ICollection<ResumeEducation> Educations { get; set; } = [];
    public ICollection<ResumeExperience> Experiences { get; set; } = [];
    public ICollection<ResumeSkill> Skills { get; set; } = [];
    public ICollection<ResumeProject> Projects { get; set; } = [];
}

public class ResumeEducation
{
    public Guid Id { get; set; }
    public Guid ResumeId { get; set; }
    public Resume Resume { get; set; } = null!;
    public string Institution { get; set; } = string.Empty;
    public string Degree { get; set; } = string.Empty;
    public string? FieldOfStudy { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
}

public class ResumeExperience
{
    public Guid Id { get; set; }
    public Guid ResumeId { get; set; }
    public Resume Resume { get; set; } = null!;
    public string Company { get; set; } = string.Empty;
    public string JobTitle { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
}

public class ResumeSkill
{
    public Guid Id { get; set; }
    public Guid ResumeId { get; set; }
    public Resume Resume { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public string? Level { get; set; }  // "Beginner"|"Intermediate"|"Expert"
}

public class ResumeProject
{
    public Guid Id { get; set; }
    public Guid ResumeId { get; set; }
    public Resume Resume { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Url { get; set; }
}
```

**QuestPDF Templates:** Four `IDocument` implementations — `ClassicResumeDocument`, `ModernResumeDocument`, `MinimalResumeDocument`, `CreativeResumeDocument`. A `ResumeTemplateFactory.Create(templateId, resume)` returns the correct `IDocument`. Each template renders all six sections (Summary, Education, Experience, Skills, Projects, Certifications).

**Points-Gated View:** `GET /resumes/{id}/view` calls `POST http://localhost:5005/payments/wallet/deduct` with `{ recruiterId, action: "ResumeView" }`. On HTTP 402 from PaymentService, return HTTP 402 to caller.


### PaymentDb

```csharp
public class RecruiterWallet
{
    public Guid Id { get; set; }
    public Guid RecruiterId { get; set; }   // UNIQUE INDEX
    public int PointsBalance { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    [Timestamp]
    public byte[] RowVersion { get; set; } = [];  // EF Core optimistic concurrency token
    public ICollection<Transaction> Transactions { get; set; } = [];
}

public enum TransactionType { Credit, Debit }

public class Transaction
{
    public Guid Id { get; set; }
    public Guid WalletId { get; set; }
    public RecruiterWallet Wallet { get; set; } = null!;
    public TransactionType Type { get; set; }
    public int Points { get; set; }
    public string? Description { get; set; }
    public string? IdempotencyKey { get; set; }  // UNIQUE INDEX (nullable for debits)
    public string? RazorpayPaymentId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PointsDeductionRule
{
    public Guid Id { get; set; }
    public string Action { get; set; } = string.Empty;  // "ResumeView" | "ContactUnlock"
    public int Points { get; set; }
}
```

**Unique indexes:** `RecruiterWallet.RecruiterId`, `Transaction.IdempotencyKey` (filtered: not null).

**Optimistic Concurrency Deduction Flow:**
1. Load `RecruiterWallet` with `RowVersion`.
2. Check `PointsBalance >= required`.
3. Decrement balance, add `Transaction` record.
4. `SaveChanges()` — EF Core includes `WHERE RowVersion = @original` in UPDATE.
5. On `DbUpdateConcurrencyException`, reload wallet and retry up to 3 times.
6. After 3 failures, return HTTP 409.

**Razorpay Integration:**
- `POST /payments/wallet/purchase`: Call `Razorpay.Orders.Create({ amount: amountInPaise, currency: "INR", receipt: Guid })`. Return `orderId` and `amount`.
- `POST /payments/wallet/webhook`: Read raw body, compute `HMAC-SHA256(rawBody, webhookSecret)`, compare with `X-Razorpay-Signature` header. On match, parse event, check `event == "payment.captured"`, use `payload.payment.entity.id` as idempotency key.

**Startup Seeding:** On `IHostedService.StartAsync`, if `PointsDeductionRules` table is empty, insert `{ Action="ResumeView", Points=10 }` and `{ Action="ContactUnlock", Points=20 }`.


### AdminDb

```csharp
public class AuditLog
{
    public Guid Id { get; set; }
    public Guid AdminId { get; set; }
    public string Action { get; set; } = string.Empty;   // e.g. "UpdateUserRole", "ApproveJob"
    public string TargetType { get; set; } = string.Empty; // "User" | "Job"
    public Guid TargetId { get; set; }
    public string? Details { get; set; }  // JSON snapshot
    public DateTime CreatedAt { get; set; }
}
```

**Cross-DB reads:** AdminService registers two additional `DbContext` types — `IdentityReadDbContext` (read-only, points to IdentityDb) and `PaymentReadDbContext` (read-only, points to PaymentDb). These contexts only contain the entity types needed for admin queries and do not own migrations for those databases.

### ApiGateway — ocelot.json (excerpt)

```json
{
  "Routes": [
    {
      "UpstreamPathTemplate": "/gateway/auth/{everything}",
      "UpstreamHttpMethod": ["GET","POST","PUT","DELETE","PATCH"],
      "DownstreamPathTemplate": "/auth/{everything}",
      "DownstreamScheme": "http",
      "DownstreamHostAndPorts": [{ "Host": "localhost", "Port": 5001 }],
      "AuthenticationOptions": { "AuthenticationProviderKey": "Bearer" }
    }
  ],
  "GlobalConfiguration": {
    "BaseUrl": "http://localhost:5000",
    "RateLimitOptions": {
      "EnableRateLimiting": true,
      "Period": "1m",
      "Limit": 100,
      "ClientIdHeader": "X-Forwarded-For"
    }
  }
}
```

Public routes (no `AuthenticationOptions`): `/gateway/auth/register`, `/gateway/auth/login`, `/gateway/auth/verify-email`, `/gateway/auth/forgot-password`, `/gateway/auth/reset-password`, `/gateway/auth/public-key`, `/gateway/jobs/search`, `/gateway/jobs/{id}`, `/gateway/companies/{id}`.

### NuGet Packages Per Service

| Package | Services |
|---|---|
| `Microsoft.EntityFrameworkCore.SqlServer` | All except ApiGateway |
| `Microsoft.EntityFrameworkCore.Tools` | All except ApiGateway |
| `Serilog.AspNetCore`, `Serilog.Sinks.File`, `Serilog.Formatting.Compact` | All |
| `FluentValidation.AspNetCore` | All except ApiGateway |
| `Swashbuckle.AspNetCore` | All |
| `BCrypt.Net-Next` | IdentityService |
| `StackExchange.Redis` | IdentityService |
| `System.IdentityModel.Tokens.Jwt`, `Microsoft.IdentityModel.Tokens` | IdentityService, ApiGateway |
| `SendGrid` | IdentityService |
| `Ocelot` | ApiGateway |
| `Elastic.Clients.Elasticsearch` | JobCatalogService |
| `RabbitMQ.Client` | ApplicationService |
| `QuestPDF` | ResumeService |
| `Razorpay` | PaymentService |
| `xunit`, `Microsoft.AspNetCore.Mvc.Testing`, `Microsoft.EntityFrameworkCore.Sqlite` | All test projects |
| `FsCheck.Xunit` or `CsCheck` | All test projects (PBT) |


### appsettings.json Per Service

**IdentityService:**
```json
{
  "ConnectionStrings": { "IdentityDb": "Server=localhost;Database=IdentityDb;Trusted_Connection=True;TrustServerCertificate=True" },
  "Jwt": { "Issuer": "JobPortal", "Audience": "JobPortalClients", "AccessTokenExpiryMinutes": 15, "RefreshTokenExpiryDays": 7, "PrivateKeyPath": "keys/private.pem", "PublicKeyPath": "keys/public.pem" },
  "Redis": { "ConnectionString": "localhost:6379" },
  "SendGrid": { "ApiKey": "SG.PLACEHOLDER", "FromEmail": "noreply@jobportal.local" }
}
```

**ApiGateway:**
```json
{
  "IdentityService": { "PublicKeyUrl": "http://localhost:5001/auth/public-key" }
}
```
Plus `ocelot.json` (separate file, loaded via `AddOcelot()`).

**JobCatalogService:**
```json
{
  "ConnectionStrings": { "JobDb": "Server=localhost;Database=JobDb;Trusted_Connection=True;TrustServerCertificate=True" },
  "Elasticsearch": { "Uri": "http://localhost:9200", "IndexName": "jobs" }
}
```

**ApplicationService:**
```json
{
  "ConnectionStrings": { "ApplicationDb": "Server=localhost;Database=ApplicationDb;Trusted_Connection=True;TrustServerCertificate=True" },
  "RabbitMQ": { "Host": "localhost", "Username": "guest", "Password": "guest", "ExchangeName": "application-events" }
}
```

**ResumeService:**
```json
{
  "ConnectionStrings": { "ResumeDb": "Server=localhost;Database=ResumeDb;Trusted_Connection=True;TrustServerCertificate=True" },
  "PaymentService": { "BaseUrl": "http://localhost:5005" }
}
```

**PaymentService:**
```json
{
  "ConnectionStrings": { "PaymentDb": "Server=localhost;Database=PaymentDb;Trusted_Connection=True;TrustServerCertificate=True" },
  "Razorpay": { "KeyId": "rzp_test_PLACEHOLDER", "KeySecret": "PLACEHOLDER_SECRET", "WebhookSecret": "PLACEHOLDER_WEBHOOK_SECRET" }
}
```

**AdminService:**
```json
{
  "ConnectionStrings": {
    "AdminDb": "Server=localhost;Database=AdminDb;Trusted_Connection=True;TrustServerCertificate=True",
    "IdentityDb": "Server=localhost;Database=IdentityDb;Trusted_Connection=True;TrustServerCertificate=True",
    "JobDb": "Server=localhost;Database=JobDb;Trusted_Connection=True;TrustServerCertificate=True",
    "PaymentDb": "Server=localhost;Database=PaymentDb;Trusted_Connection=True;TrustServerCertificate=True"
  }
}
```

### xUnit Test Projects

One test project per service: `IdentityService.Tests`, `JobCatalogService.Tests`, `ApplicationService.Tests`, `ResumeService.Tests`, `PaymentService.Tests`, `AdminService.Tests`.

**Setup pattern:**
```csharp
public class CustomWebApplicationFactory<TProgram> : WebApplicationFactory<TProgram>
    where TProgram : class
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureServices(services =>
        {
            // Replace SQL Server DbContext with SQLite in-memory
            var descriptor = services.Single(d => d.ServiceType == typeof(DbContextOptions<AppDbContext>));
            services.Remove(descriptor);
            services.AddDbContext<AppDbContext>(opts =>
                opts.UseSqlite("DataSource=:memory:"));
        });
    }
}
```

**Key test cases per service:**
- IdentityService: register → verify email → login → get token; duplicate email returns 409; 5 failed logins → lockout 423; logout → blocked JTI returns 401; refresh token rotation.
- JobCatalogService: create job → appears in search; flagged job removed from search; unauthorized update returns 403.
- ApplicationService: apply → status Submitted; duplicate apply returns 409; valid transitions succeed; invalid transition returns 422; withdraw when Submitted succeeds; withdraw when Shortlisted returns 422.
- ResumeService: create resume → PDF generation returns 200 with content-type `application/pdf`; unauthorized view returns 403.
- PaymentService: webhook with valid HMAC credits wallet; duplicate webhook idempotency returns 200 without double-credit; insufficient balance returns 402; concurrent deductions don't over-deduct.
- AdminService: get users returns paginated list; update role writes audit log; invalid role returns 400.


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: ResponseEnvelope Invariants

*For any* API response, if the operation succeeded then `success = true`, `data` is non-null, and `error` is null; if the operation failed then `success = false`, `data` is null, and `error` is a non-empty string. In both cases, `traceId` is a non-empty string matching the request's trace identifier.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 2: Password Never Stored as Plaintext

*For any* registration request with a valid password, the `PasswordHash` stored in IdentityDb must not equal the original plaintext password string, and must be verifiable using BCrypt.Verify.

**Validates: Requirements 5.1**

### Property 3: Duplicate Registration Rejected

*For any* email address, if a user with that email already exists in IdentityDb, then a subsequent `POST /auth/register` with the same email must return HTTP 409 and the user count in IdentityDb must remain unchanged.

**Validates: Requirements 5.4**

### Property 4: Account Lockout After Five Consecutive Failures

*For any* registered user, after exactly 5 consecutive failed login attempts with an incorrect password, the account's `LockoutEnd` must be set to a future timestamp and subsequent login attempts must return HTTP 423 until the lockout expires.

**Validates: Requirements 6.4, 6.5**

### Property 5: Refresh Token Rotation Invalidates Old Token

*For any* valid refresh token, after calling `POST /auth/refresh-token` successfully, a second call with the same original refresh token must return HTTP 401 — the old token is permanently invalidated.

**Validates: Requirements 7.1, 7.5**

### Property 6: Logout Makes Token Permanently Rejected (Round Trip)

*For any* valid JWT access token, after calling `POST /auth/logout` with that token, any subsequent request to a protected endpoint using the same token must return HTTP 401, regardless of whether the token's `exp` claim has not yet elapsed.

**Validates: Requirements 7.3, 7.4**

### Property 7: New Job Always Starts as Pending

*For any* valid job creation request submitted by an authenticated Recruiter, the resulting job record in JobDb must have `ModerationStatus = "Pending"` — regardless of any field values in the request.

**Validates: Requirements 11.1**

### Property 8: Flagged Job Removed from Elasticsearch

*For any* job that exists in the Elasticsearch index, when its `ModerationStatus` is set to `Flagged`, the job must no longer appear in any subsequent `GET /jobs/search` response.

**Validates: Requirements 11.5**

### Property 9: Search Returns Only Approved Jobs

*For any* search query (including the empty query), every job returned by `GET /jobs/search` must have `ModerationStatus = "Approved"` in JobDb. Jobs with `Pending` or `Flagged` status must never appear in search results.

**Validates: Requirements 12.3**

### Property 10: New Application Always Starts as Submitted

*For any* valid `POST /applications` request by an authenticated JobSeeker, the resulting application record in ApplicationDb must have `Status = Submitted`.

**Validates: Requirements 14.1**

### Property 11: Duplicate Application Rejected

*For any* `(JobSeekerId, JobId)` pair where an application already exists in ApplicationDb, a second `POST /applications` with the same pair must return HTTP 409 and the application count must remain unchanged.

**Validates: Requirements 14.2**

### Property 12: Application State Machine — Only Valid Transitions Allowed

*For any* application in state S, a `PATCH /applications/{id}/status` request to transition to state S' must succeed (HTTP 200) if and only if the transition `S → S'` is in the allowed set `{ Submitted→Reviewed, Submitted→Rejected, Reviewed→Shortlisted, Reviewed→Rejected, Shortlisted→Rejected }`. All other transitions must return HTTP 422. Additionally, `DELETE /applications/{id}` (Withdraw) must succeed if and only if the current status is `Submitted`; any other status must return HTTP 422.

**Validates: Requirements 14.4, 14.5, 14.6, 14.7**

### Property 13: Webhook HMAC — Invalid Signature Always Rejected

*For any* webhook payload, if the `X-Razorpay-Signature` header does not match `HMAC-SHA256(rawBody, webhookSecret)`, then `POST /payments/wallet/webhook` must return HTTP 400 and the wallet balance must remain unchanged.

**Validates: Requirements 19.2, 19.5**

### Property 14: Webhook Idempotency — Duplicate Never Double-Credits

*For any* valid `payment.captured` webhook event with a given Razorpay payment ID, sending the same webhook event a second time must return HTTP 200 but must not increase the wallet balance again. The `PointsBalance` after two identical webhooks must equal the `PointsBalance` after one webhook.

**Validates: Requirements 19.3, 19.4**

### Property 15: Wallet Balance Never Goes Negative

*For any* `RecruiterWallet` with balance B and any sequence of concurrent deduction requests totalling D points, if D > B then at least one deduction must return HTTP 402 and the final `PointsBalance` must be ≥ 0. No combination of concurrent deductions may reduce the balance below zero, even under optimistic concurrency retries.

**Validates: Requirements 20.2, 20.3, 20.4**

### Property 16: Response Shape Matches DTO Contract (Non-Regression)

*For any* valid request to any endpoint across all microservices, the JSON response body must conform to the corresponding response DTO schema — containing exactly the fields defined in the DTO and no raw EF Core entity fields (e.g., no `RowVersion`, no navigation collection arrays from entity classes, no EF Core proxy artifacts). This property must hold both before and after the DTO/repository refactor, ensuring no behavioral regression.

**Validates: Requirements 28.2, 28.11, 29.12**

### Property 17: Repository Scoped Lifetime

*For any* HTTP request to any microservice, two resolutions of the same repository interface within the same request scope must return the same instance; two resolutions across different request scopes must return different instances. This ensures EF Core `DbContext` is not shared across requests.

**Validates: Requirements 29.9**


## Error Handling

### HTTP Status Code Conventions

| Scenario | Status |
|---|---|
| Validation failure (FluentValidation) | 400 |
| Invalid role / bad request body | 400 |
| Unauthenticated (missing/invalid JWT) | 401 |
| Blocked JTI (logged-out token) | 401 |
| Email not verified | 403 |
| Forbidden (wrong owner/role) | 403 |
| Resource not found | 404 |
| Duplicate resource (email, application) | 409 |
| Optimistic concurrency exhausted | 409 |
| Account locked | 423 |
| Invalid state machine transition | 422 |
| Insufficient wallet balance | 402 |
| Invalid webhook signature | 400 |
| Unhandled exception | 500 |

### Service-Specific Error Handling

**IdentityService:**
- RSA key file missing on startup → generate new key pair and log a warning.
- SendGrid failure → log error, do not fail the registration/reset request (fire-and-forget email).
- Redis unavailable → log error, allow request to proceed (fail-open for blocklist check in dev; configurable).

**JobCatalogService:**
- Elasticsearch unavailable on startup sync → log warning, continue startup (search will return empty until ES recovers).
- ES indexing failure on job create/update → log error, return success to caller (DB write succeeded; ES is eventually consistent).

**ApplicationService:**
- RabbitMQ unavailable → log error, swallow exception, return HTTP 200 to caller (event publishing is best-effort).

**PaymentService:**
- Razorpay API error on order creation → return HTTP 502 with error message.
- `DbUpdateConcurrencyException` on deduction → retry up to 3 times; after 3 failures return HTTP 409.
- Duplicate idempotency key on webhook → return HTTP 200 (idempotent success).

**ResumeService:**
- PaymentService returns 402 → propagate HTTP 402 to caller.
- PaymentService unreachable → return HTTP 503.
- QuestPDF generation failure → return HTTP 500.

**AdminService:**
- Cross-DB read failure (IdentityDb/PaymentDb) → return HTTP 503 with descriptive error.


## Testing Strategy

### Dual Testing Approach

Both unit/integration tests and property-based tests are required. They are complementary:
- **Integration tests** (xUnit + `WebApplicationFactory`) verify specific examples, error paths, and end-to-end flows using SQLite in-memory databases.
- **Property-based tests** (FsCheck.Xunit) verify universal invariants across randomly generated inputs, catching edge cases that example tests miss.

### Integration Test Structure

Each service has one test project. Tests use `CustomWebApplicationFactory<Program>` to replace SQL Server with SQLite in-memory and mock external dependencies (Redis, Elasticsearch, RabbitMQ, Razorpay, SendGrid) via `IServiceCollection` overrides.

```
JobPortalSystem/
  IdentityService.Tests/
  JobCatalogService.Tests/
  ApplicationService.Tests/
  ResumeService.Tests/
  PaymentService.Tests/
  AdminService.Tests/
```

**Running all tests:** `dotnet test JobPortalSystem/JobPortalSystem.slnx` — no external services required.

### Property-Based Test Configuration

Library: **FsCheck.Xunit** (NuGet: `FsCheck.Xunit`). Each property test runs a minimum of **100 iterations** (configured via `[Property(MaxTest = 100)]`).

Each property test must include a comment referencing the design property:
```csharp
// Feature: job-portal-backend, Property 15: Wallet balance never goes negative
[Property(MaxTest = 100)]
public Property WalletBalanceNeverGoesNegative(...)
```

### Property Test Implementations

**Property 1 — ResponseEnvelope Invariants:**
Generate random `T` values and error strings. Verify `Ok(data).Success == true && Ok(data).Error == null` and `Fail(msg).Success == false && Fail(msg).Data == null`.

**Property 2 — Password Never Stored as Plaintext:**
Generate random valid passwords. After registration, query the DB and assert `BCrypt.Verify(password, storedHash) == true` and `storedHash != password`.

**Property 3 — Duplicate Registration Rejected:**
Generate random valid emails. Register once (expect 201), register again (expect 409). Assert user count = 1.

**Property 4 — Account Lockout After Five Failures:**
Generate random users. Issue 5 failed login attempts. Assert next attempt returns 423 and `LockoutEnd > UtcNow`.

**Property 5 — Refresh Token Rotation:**
Generate random users, log in, get refresh token. Rotate once. Assert second use of original token returns 401.

**Property 6 — Logout Round Trip:**
Generate random users, log in, get access token. Logout. Assert any protected endpoint with same token returns 401.

**Property 7 — New Job Starts as Pending:**
Generate random valid job creation requests. Assert all created jobs have `ModerationStatus = "Pending"`.

**Property 8 — Flagged Job Removed from Search:**
Generate random jobs, approve them (so they appear in ES). Flag one. Assert it no longer appears in `GET /jobs/search`.

**Property 9 — Search Returns Only Approved Jobs:**
Generate a mix of Pending, Approved, and Flagged jobs. Run arbitrary search queries. Assert all results have `ModerationStatus = "Approved"`.

**Property 10 — New Application Starts as Submitted:**
Generate random valid application requests. Assert all created applications have `Status = Submitted`.

**Property 11 — Duplicate Application Rejected:**
Generate random `(jobSeekerId, jobId)` pairs. Apply once (expect 201). Apply again (expect 409). Assert count = 1.

**Property 12 — State Machine Validity:**
Generate random applications and random target statuses. For each, assert the HTTP response code matches whether the transition is in the allowed set. Use a table-driven approach covering all `(current, next)` pairs.

**Property 13 — Webhook HMAC Rejection:**
Generate random payloads and tampered signatures. Assert all return 400 and wallet balance is unchanged.

**Property 14 — Webhook Idempotency:**
Generate random valid webhook payloads. Send twice with same payment ID. Assert balance after second send equals balance after first send.

**Property 15 — Wallet Balance Never Goes Negative:**
Generate random wallet balances and sequences of concurrent deduction amounts. Use `Task.WhenAll` to fire concurrent deduction requests. Assert final balance ≥ 0 and total deducted ≤ initial balance.

**Property 16 — Response Shape Matches DTO Contract:**
For each service, generate random valid requests and call each endpoint. Deserialize the `data` field of the `ResponseEnvelope` and assert it matches the expected response DTO shape (all required fields present, no unexpected EF Core entity fields such as `RowVersion` or navigation collections).

**Property 17 — Repository Scoped Lifetime:**
Within a single `IServiceScope`, resolve the same repository interface twice and assert `ReferenceEquals` returns true. Create two separate scopes and resolve the same interface in each; assert `ReferenceEquals` returns false.

### Unit Test Focus Areas

- `ApplicationStateMachine.ValidateTransition` — table-driven tests for all 25 possible `(current, next)` pairs.
- `RazorpayService.VerifySignature` — known-good and known-bad HMAC examples.
- `ResumeTemplateFactory.Create` — all four template IDs return correct `IDocument` type.
- `WalletService.Deduct` — mock `DbUpdateConcurrencyException` to verify retry logic (up to 3 retries then 409).
- `JwtTokenService.GenerateAccessToken` / `ValidateToken` — round-trip test with known RSA key pair.
- Repository integration tests — for each repository implementation, use an in-memory SQLite `DbContext` to verify CRUD operations, unique constraint enforcement, and that `SaveChangesAsync` is called exactly once per unit of work.



## Clean Architecture Folder Structure (Requirement 30)

Every microservice is restructured into four top-level folders within the single `.csproj`: `Domain/`, `Application/`, `Infrastructure/`, and `API/`. This separates concerns without introducing additional projects or shared libraries.

### Target Folder Layout Per Service

```
ServiceName/
  Domain/
    Entities/        ← entity classes (User, Job, Application, Resume, etc.)
    Enums/           ← enums (ApplicationStatus, TransactionType, etc.)
  Application/
    DTOs/            ← all request and response DTO classes
    Interfaces/      ← repository interfaces (IUserRepository, etc.) and service interfaces (ITokenService, IEmailService, etc.)
    Validators/      ← FluentValidation validators
  Infrastructure/
    Persistence/     ← EF Core DbContext and Migrations
    Repositories/    ← concrete repository implementations
    Services/        ← external service implementations (email, redis, ES, RabbitMQ, Razorpay, PDF, HTTP clients)
  API/
    Controllers/     ← controller classes
    Middleware/      ← GlobalExceptionMiddleware, JtiBlocklistMiddleware
    Common/          ← ResponseEnvelope<T>
    Program.cs
    appsettings.json
```

> **Note:** `Program.cs` stays at the project root (required by .NET build tooling), but all other API-layer files move to `API/`. The `API/Program.cs` path shown above is conceptual — the actual file remains at `ServiceName/Program.cs`.

### Mapping from Current Folders to New Folders

| Current | New |
|---|---|
| `Data/Entities/` | `Domain/Entities/` |
| `Data/Migrations/` | `Infrastructure/Persistence/Migrations/` |
| `Data/*DbContext.cs` | `Infrastructure/Persistence/` |
| `Models/DTOs/` or `DTOs/` | `Application/DTOs/` |
| `Models/Validators/` or `Validators/` | `Application/Validators/` |
| `Repositories/I*.cs` (interfaces) | `Application/Interfaces/` |
| `Repositories/*.cs` (implementations) | `Infrastructure/Repositories/` |
| `Services/I*.cs` (interfaces) | `Application/Interfaces/` |
| `Services/*.cs` (implementations) | `Infrastructure/Services/` |
| `Controllers/` | `API/Controllers/` |
| `Middleware/` | `API/Middleware/` |
| `Common/` | `API/Common/` |

### Namespace Convention

Each file's namespace must reflect its new physical path. Example for IdentityService:

```
IdentityService.Domain.Entities      → Domain/Entities/User.cs
IdentityService.Application.DTOs     → Application/DTOs/RegisterRequest.cs
IdentityService.Application.Interfaces → Application/Interfaces/IUserRepository.cs
IdentityService.Infrastructure.Persistence → Infrastructure/Persistence/IdentityDbContext.cs
IdentityService.Infrastructure.Repositories → Infrastructure/Repositories/UserRepository.cs
IdentityService.Infrastructure.Services → Infrastructure/Services/TokenService.cs
IdentityService.API.Controllers      → API/Controllers/AuthController.cs
IdentityService.API.Middleware       → API/Middleware/GlobalExceptionMiddleware.cs
IdentityService.API.Common           → API/Common/ResponseEnvelope.cs
```

All `using` statements in every file must be updated to reference the new namespaces. `Program.cs` (at project root) must add `using` directives for all four layers.

### AdminService Special Cases

AdminService has no DTOs or repository layer yet (tasks 15.1–15.4 used DbContext directly). As part of the Clean Architecture restructure, AdminService also receives:
- `Application/DTOs/`: `UpdateRoleRequest`, `UserAdminResponse`, `JobModerationResponse`, `AuditLogResponse`, `TransactionSummaryResponse`, `RevenueReportResponse`
- `Application/Interfaces/`: `IAuditLogRepository`
- `Infrastructure/Repositories/`: `AuditLogRepository`
- Controllers updated to inject `IAuditLogRepository` and bind response DTOs

### PaymentService Special Cases

`PaymentController.cs` is currently empty. As part of the Clean Architecture restructure, the full controller implementation is added with all endpoints defined in the design (`POST /payments/wallet/purchase`, `POST /payments/wallet/webhook`, `GET /payments/wallet/balance`, `POST /payments/wallet/deduct`, `POST /payments/wallet/unlock-contact`, `GET /payments/wallet/transactions`, `GET /payments/admin/transactions`, `GET /payments/admin/revenue`).
