# Requirements Document

## Introduction

This document defines the requirements for the Job Portal & Resume Builder backend system. The system is composed of six microservices and an Ocelot API Gateway, all targeting local development on .NET 8 / ASP.NET Core 8. Each service owns its own SQL Server database (EF Core Code-First), and the system integrates Redis, Elasticsearch 8, RabbitMQ, and Razorpay TEST API. There is no CI/CD, no cloud deployment, and no Docker/Kubernetes in scope. Three Angular frontends (Admin, Recruiter, JobSeeker) are deferred and out of scope for this phase.

---

## Glossary

- **System**: The entire Job Portal & Resume Builder backend platform.
- **IdentityService**: The microservice responsible for authentication, authorization, and user identity management, running on port 5001.
- **JobCatalogService**: The microservice responsible for job listings, company profiles, and Elasticsearch-backed search, running on port 5002.
- **ApplicationService**: The microservice responsible for job applications and their lifecycle state machine, running on port 5003.
- **ResumeService**: The microservice responsible for resume CRUD, template rendering, and PDF generation, running on port 5004.
- **PaymentService**: The microservice responsible for the Razorpay-backed recruiter wallet, points purchases, and deduction rules, running on port 5005.
- **AdminService**: The microservice responsible for user management, job moderation, audit logs, and revenue reports, running on port 5006.
- **ApiGateway**: The Ocelot-based API Gateway running on port 5000 that routes all `/gateway/*` requests to downstream services.
- **JobSeeker**: A registered user role that can search jobs, apply, and manage a resume.
- **Recruiter**: A registered user role that can post jobs, review applications, and purchase points to view resumes.
- **Admin**: A registered user role with full platform management capabilities.
- **JWT**: JSON Web Token used for stateless authentication, signed with RS256 (RSA key pair).
- **JTI**: JWT ID claim used to uniquely identify a token for blocklist purposes.
- **RefreshToken**: A long-lived opaque token used to obtain new access tokens without re-authentication.
- **Redis**: In-memory data store used for the JTI blocklist and caching.
- **Elasticsearch**: Full-text search engine used by JobCatalogService for job indexing and search.
- **RabbitMQ**: Message broker used by ApplicationService to publish push notification events.
- **Razorpay**: Third-party payment gateway used in TEST mode for recruiter wallet top-ups.
- **RecruiterWallet**: A per-recruiter balance of points used to unlock resume views and contact details.
- **Points**: The internal currency unit used to gate recruiter access to resume data.
- **PointsDeductionRule**: A seeded configuration record defining how many points a specific action costs (e.g., ResumeView = 10, ContactUnlock = 20).
- **AuditLog**: An immutable record of significant administrative actions.
- **RowVersion**: An EF Core concurrency token used for optimistic concurrency on RecruiterWallet.
- **IdempotencyKey**: A UNIQUE-constrained field on Transactions preventing duplicate wallet credits.
- **DTO**: Data Transfer Object — a typed class used exclusively to carry data between the API boundary and business logic, with no EF Core tracking or domain behavior. Request DTOs carry inbound data; response DTOs carry outbound data.
- **FluentValidation**: The validation library used to validate all incoming DTOs.
- **Serilog**: The structured logging library used across all services.
- **QuestPDF**: The PDF generation library used by ResumeService.
- **SendGrid**: The email delivery provider used for verification and password reset emails.
- **WebApplicationFactory**: The xUnit integration test host used per service.
- **ResponseEnvelope**: The standard JSON response wrapper `{ success, data, meta, error, traceId }` returned by all endpoints.
- **Ocelot**: The .NET API Gateway library used to implement routing, JWT validation, and rate limiting in ApiGateway.
- **HMAC**: Hash-based Message Authentication Code used to verify Razorpay webhook payloads.
- **RBAC**: Role-Based Access Control enforced via JWT claims across all services.
- **IdentityDb**: The SQL Server database owned by IdentityService, containing Users and RefreshTokens tables.
- **JobDb**: The SQL Server database owned by JobCatalogService, containing Companies, CompanyReviews, and Jobs tables.
- **ApplicationDb**: The SQL Server database owned by ApplicationService, containing Applications table.
- **ResumeDb**: The SQL Server database owned by ResumeService, containing Resumes, ResumeEducation, ResumeExperience, ResumeSkills, and ResumeProjects tables.
- **PaymentDb**: The SQL Server database owned by PaymentService, containing RecruiterWallets, Transactions, and PointsDeductionRules tables.
- **AdminDb**: The SQL Server database owned by AdminService, containing AuditLogs table.

---

## Requirements

### Requirement 1: Solution Cleanup

**User Story:** As a developer, I want the solution to reference only the correct projects, so that the build is clean and unambiguous.

#### Acceptance Criteria

1. THE System SHALL remove the `Authentication Service` folder (with space) from the solution and file system, retaining only `IdentityService` as the canonical identity microservice.
2. THE System SHALL update `JobPortalSystem.slnx` to include all seven projects: `IdentityService`, `JobCatalogService`, `ApplicationService`, `ResumeService`, `PaymentService`, `AdminService`, and `ApiGateway`.
3. THE System SHALL target `net8.0` in all `.csproj` files, replacing any existing `net10.0` target framework.

---

### Requirement 2: Standard Response Envelope

**User Story:** As a frontend developer, I want every API response to follow a consistent shape, so that I can write a single HTTP interceptor to handle success and error cases.

#### Acceptance Criteria

1. THE System SHALL wrap all API responses in a `ResponseEnvelope<T>` with fields: `success` (bool), `data` (T), `meta` (object, nullable), `error` (string, nullable), and `traceId` (string).
2. WHEN a request succeeds, THE System SHALL set `success` to `true`, populate `data`, and set `error` to `null`.
3. WHEN a request fails, THE System SHALL set `success` to `false`, set `data` to `null`, and populate `error` with a human-readable message.
4. THE System SHALL include the current `HttpContext.TraceIdentifier` as `traceId` in every response.

---

### Requirement 3: Structured Logging

**User Story:** As a developer, I want structured logs from every service, so that I can correlate events across microservices during debugging.

#### Acceptance Criteria

1. THE System SHALL configure Serilog in every microservice to write structured JSON logs to the console and to a rolling file sink.
2. WHEN a request is received, THE System SHALL log the HTTP method, path, status code, and elapsed time via Serilog request logging middleware.
3. WHEN an unhandled exception occurs, THE System SHALL log the exception details including stack trace via Serilog before returning a 500 response.

---

### Requirement 4: FluentValidation on All DTOs

**User Story:** As a developer, I want all incoming request DTOs validated automatically, so that invalid data never reaches business logic.

#### Acceptance Criteria

1. THE System SHALL register FluentValidation validators for every request DTO in every microservice.
2. WHEN a request DTO fails validation, THE System SHALL return HTTP 400 with a `ResponseEnvelope` where `error` contains the first validation failure message.
3. THE System SHALL not allow null or empty values for required fields on any DTO, enforced via FluentValidation rules.

---

### Requirement 5: IdentityService — User Registration and Email Verification

**User Story:** As a JobSeeker or Recruiter, I want to register an account and verify my email, so that I can access the platform securely.

#### Acceptance Criteria

1. WHEN `POST /auth/register` is called with a valid email, password, and role (`JobSeeker` or `Recruiter`), THE IdentityService SHALL create a new user record in IdentityDb with a bcrypt-hashed password and set `EmailVerified = false`.
2. WHEN a new user is created, THE IdentityService SHALL send an email verification link via SendGrid to the registered email address.
3. WHEN `GET /auth/verify-email` is called with a valid token, THE IdentityService SHALL set `EmailVerified = true` for the corresponding user.
4. IF `POST /auth/register` is called with an email that already exists in IdentityDb, THEN THE IdentityService SHALL return HTTP 409 with an appropriate error message.
5. IF `POST /auth/register` is called with a role other than `JobSeeker` or `Recruiter`, THEN THE IdentityService SHALL return HTTP 400.

---

### Requirement 6: IdentityService — Login, JWT RS256, and Account Lockout

**User Story:** As a registered user, I want to log in and receive a JWT access token, so that I can authenticate subsequent API calls.

#### Acceptance Criteria

1. WHEN `POST /auth/login` is called with valid credentials, THE IdentityService SHALL return a signed RS256 JWT access token (15-minute expiry) and a refresh token (7-day expiry).
2. THE IdentityService SHALL sign all JWT tokens using an RSA private key stored only within IdentityService configuration.
3. THE IdentityService SHALL expose the RSA public key at `GET /auth/public-key` so that other services can validate tokens independently.
4. WHEN `POST /auth/login` is called with an incorrect password 5 consecutive times, THE IdentityService SHALL lock the account for 15 minutes and return HTTP 423.
5. IF `POST /auth/login` is called for a locked account before the lockout period expires, THEN THE IdentityService SHALL return HTTP 423 with the remaining lockout duration.
6. IF `POST /auth/login` is called with an unverified email, THEN THE IdentityService SHALL return HTTP 403 with a message instructing the user to verify their email.

---

### Requirement 7: IdentityService — Refresh Token Rotation and Logout

**User Story:** As a logged-in user, I want my session to stay alive via token rotation, and I want to be able to log out securely, so that my account cannot be hijacked via stolen tokens.

#### Acceptance Criteria

1. WHEN `POST /auth/refresh-token` is called with a valid, unexpired refresh token, THE IdentityService SHALL issue a new access token and a new refresh token, and invalidate the old refresh token.
2. THE IdentityService SHALL store refresh tokens as bcrypt hashes in IdentityDb, never as plaintext.
3. WHEN `POST /auth/logout` is called with a valid access token, THE IdentityService SHALL add the token's JTI claim to the Redis JTI blocklist with a TTL equal to the token's remaining lifetime.
4. WHEN any protected endpoint receives a JWT whose JTI is present in the Redis JTI blocklist, THE System SHALL return HTTP 401.
5. IF `POST /auth/refresh-token` is called with an already-used or expired refresh token, THEN THE IdentityService SHALL return HTTP 401.

---

### Requirement 8: IdentityService — Password Reset

**User Story:** As a user who forgot their password, I want to reset it via email, so that I can regain access to my account.

#### Acceptance Criteria

1. WHEN `POST /auth/forgot-password` is called with a registered email, THE IdentityService SHALL send a password reset link via SendGrid containing a time-limited token (1-hour expiry).
2. WHEN `POST /auth/reset-password` is called with a valid reset token and a new password, THE IdentityService SHALL update the user's password hash in IdentityDb and invalidate the reset token.
3. IF `POST /auth/reset-password` is called with an expired or already-used reset token, THEN THE IdentityService SHALL return HTTP 400.

---

### Requirement 9: IdentityService — Profile Management

**User Story:** As a logged-in user, I want to view and update my profile, so that my account information stays current.

#### Acceptance Criteria

1. WHEN `GET /auth/me` is called with a valid JWT, THE IdentityService SHALL return the authenticated user's profile data (id, email, role, emailVerified, createdAt).
2. WHEN `PUT /auth/me` is called with valid profile fields, THE IdentityService SHALL update the user's display name and other mutable fields in IdentityDb.
3. IF `PUT /auth/me` attempts to change the user's email or role, THEN THE IdentityService SHALL return HTTP 400.

---

### Requirement 10: ApiGateway — Ocelot Routing and JWT Validation

**User Story:** As a client application, I want a single entry point that routes requests to the correct microservice, so that I do not need to know individual service ports.

#### Acceptance Criteria

1. THE ApiGateway SHALL route all requests matching `/gateway/auth/*` to IdentityService on port 5001.
2. THE ApiGateway SHALL route all requests matching `/gateway/jobs/*` and `/gateway/companies/*` to JobCatalogService on port 5002.
3. THE ApiGateway SHALL route all requests matching `/gateway/applications/*` to ApplicationService on port 5003.
4. THE ApiGateway SHALL route all requests matching `/gateway/resumes/*` to ResumeService on port 5004.
5. THE ApiGateway SHALL route all requests matching `/gateway/payments/*` to PaymentService on port 5005.
6. THE ApiGateway SHALL route all requests matching `/gateway/admin/*` to AdminService on port 5006.
7. WHEN a request to a protected route arrives without a JWT, THE ApiGateway SHALL return HTTP 401 before forwarding to the downstream service.
8. THE ApiGateway SHALL validate JWT signatures using the RSA public key obtained from IdentityService's `GET /auth/public-key` endpoint.
9. THE ApiGateway SHALL enforce rate limiting of 100 requests per minute per IP address on all routes.
10. THE ApiGateway SHALL expose a Swagger UI aggregating all downstream service OpenAPI specs.

---

### Requirement 11: JobCatalogService — Job CRUD

**User Story:** As a Recruiter, I want to create, update, and manage job listings, so that I can attract qualified candidates.

#### Acceptance Criteria

1. WHEN `POST /jobs` is called by an authenticated Recruiter with valid job data, THE JobCatalogService SHALL persist the job in JobDb with `ModerationStatus = Pending` and index it in Elasticsearch.
2. WHEN `PUT /jobs/{id}` is called by the Recruiter who owns the job, THE JobCatalogService SHALL update the job record in JobDb and update the Elasticsearch index.
3. WHEN `PATCH /jobs/{id}/status` is called by an Admin, THE JobCatalogService SHALL update the job's `ModerationStatus` to the provided value (`Approved`, `Flagged`, or `Pending`).
4. IF `PUT /jobs/{id}` is called by a user who does not own the job, THEN THE JobCatalogService SHALL return HTTP 403.
5. WHEN a job's `ModerationStatus` is set to `Flagged`, THE JobCatalogService SHALL remove the job from the Elasticsearch index.

---

### Requirement 12: JobCatalogService — Elasticsearch Full-Text Search

**User Story:** As a JobSeeker, I want to search for jobs using keywords, location, and filters, so that I can find relevant opportunities quickly.

#### Acceptance Criteria

1. WHEN `GET /jobs/search` is called with a `q` query parameter, THE JobCatalogService SHALL execute a full-text search against the Elasticsearch job index and return matching jobs.
2. THE JobCatalogService SHALL support filtering by `location`, `jobType`, and `salaryMin`/`salaryMax` query parameters on `GET /jobs/search`.
3. THE JobCatalogService SHALL return only jobs with `ModerationStatus = Approved` in search results.
4. WHEN `GET /jobs/{id}` is called, THE JobCatalogService SHALL return the full job detail from JobDb.
5. THE JobCatalogService SHALL synchronize the Elasticsearch index with JobDb on application startup for any jobs that are out of sync.

---

### Requirement 13: JobCatalogService — Company Profiles and Reviews

**User Story:** As a JobSeeker, I want to view company profiles and read reviews, so that I can make informed decisions about where to apply.

#### Acceptance Criteria

1. WHEN `GET /companies/{id}` is called, THE JobCatalogService SHALL return the company profile from JobDb.
2. WHEN `GET /companies/{id}/reviews` is called, THE JobCatalogService SHALL return all approved reviews for the company from JobDb.
3. WHEN `POST /companies/{id}/reviews` is called by an authenticated JobSeeker, THE JobCatalogService SHALL persist the review in JobDb.
4. WHEN `GET /jobs/company/{companyId}` is called, THE JobCatalogService SHALL return all approved jobs belonging to that company.
5. IF `POST /companies/{id}/reviews` is called by a Recruiter or Admin, THEN THE JobCatalogService SHALL return HTTP 403.

---

### Requirement 14: ApplicationService — Job Application Lifecycle

**User Story:** As a JobSeeker, I want to apply for jobs and track my application status, so that I know where I stand in the hiring process.

#### Acceptance Criteria

1. WHEN `POST /applications` is called by an authenticated JobSeeker with a valid `jobId`, THE ApplicationService SHALL create an application record in ApplicationDb with `Status = Submitted`.
2. IF `POST /applications` is called for a job the JobSeeker has already applied to, THEN THE ApplicationService SHALL return HTTP 409.
3. WHEN `GET /applications/my` is called by an authenticated JobSeeker, THE ApplicationService SHALL return all applications belonging to that user.
4. WHEN `PATCH /applications/{id}/status` is called by an authenticated Recruiter, THE ApplicationService SHALL transition the application status according to the allowed state machine: `Submitted → Reviewed → Shortlisted → Rejected` or `Submitted → Rejected`.
5. IF `PATCH /applications/{id}/status` is called with an invalid state transition, THEN THE ApplicationService SHALL return HTTP 422.
6. WHEN `DELETE /applications/{id}` is called by the JobSeeker who owns the application and the status is `Submitted`, THE ApplicationService SHALL set `Status = Withdrawn`.
7. IF `DELETE /applications/{id}` is called when the application status is not `Submitted`, THEN THE ApplicationService SHALL return HTTP 422.
8. WHEN `PATCH /applications/{id}/shortlist` is called by an authenticated Recruiter, THE ApplicationService SHALL set `Status = Shortlisted` for the application.

---

### Requirement 15: ApplicationService — RabbitMQ Push Notification Events

**User Story:** As a JobSeeker, I want to receive notifications when my application status changes, so that I can respond promptly.

#### Acceptance Criteria

1. WHEN an application status changes, THE ApplicationService SHALL publish a `ApplicationStatusChanged` event to RabbitMQ containing the applicationId, jobSeekerId, jobId, oldStatus, and newStatus.
2. THE ApplicationService SHALL publish events to a durable RabbitMQ exchange named `application-events`.
3. IF the RabbitMQ connection is unavailable when publishing, THEN THE ApplicationService SHALL log the failure and continue processing the status change without throwing an exception to the caller.

---

### Requirement 16: ResumeService — Resume CRUD with Six Sections

**User Story:** As a JobSeeker, I want to create and manage a structured resume with multiple sections, so that I can present my qualifications to recruiters.

#### Acceptance Criteria

1. WHEN `POST /resumes` is called by an authenticated JobSeeker, THE ResumeService SHALL create a resume record in ResumeDb with the six sections: Summary, Education, Experience, Skills, Projects, and Certifications.
2. WHEN `PUT /resumes/{id}` is called by the JobSeeker who owns the resume, THE ResumeService SHALL update the resume and all provided section records in ResumeDb.
3. WHEN `GET /resumes/my` is called by an authenticated JobSeeker, THE ResumeService SHALL return all resumes belonging to that user.
4. IF `PUT /resumes/{id}` is called by a user who does not own the resume, THEN THE ResumeService SHALL return HTTP 403.
5. THE ResumeService SHALL support exactly four resume templates identified by `templateId`: `Classic`, `Modern`, `Minimal`, and `Creative`.

---

### Requirement 17: ResumeService — PDF Generation

**User Story:** As a JobSeeker, I want to download my resume as a PDF, so that I can share it with employers outside the platform.

#### Acceptance Criteria

1. WHEN `GET /resumes/{id}/pdf` is called by the JobSeeker who owns the resume, THE ResumeService SHALL generate a PDF using QuestPDF and return it as `application/pdf`.
2. THE ResumeService SHALL apply the layout corresponding to the resume's selected `templateId` when generating the PDF.
3. IF `GET /resumes/{id}/pdf` is called by a user who does not own the resume, THEN THE ResumeService SHALL return HTTP 403.

---

### Requirement 18: ResumeService — Points-Gated Recruiter View

**User Story:** As a Recruiter, I want to view a JobSeeker's full resume by spending points, so that the platform can monetize resume access fairly.

#### Acceptance Criteria

1. WHEN `GET /resumes/{id}/view` is called by an authenticated Recruiter, THE ResumeService SHALL call PaymentService's internal `POST /payments/wallet/deduct` endpoint to deduct the `ResumeView` points cost before returning the resume data.
2. IF the Recruiter has insufficient points, THEN THE ResumeService SHALL return HTTP 402 with an error message indicating insufficient balance.
3. WHEN `GET /resumes/templates` is called, THE ResumeService SHALL return the list of four available templates with their `templateId` and display name.

---

### Requirement 19: PaymentService — Razorpay Wallet Top-Up

**User Story:** As a Recruiter, I want to purchase points using Razorpay, so that I can unlock resume views and contact details.

#### Acceptance Criteria

1. WHEN `POST /payments/wallet/purchase` is called by an authenticated Recruiter with a valid `amount`, THE PaymentService SHALL create a Razorpay order using the TEST API and return the `orderId` and `amount`.
2. WHEN `POST /payments/wallet/webhook` is called with a Razorpay webhook payload, THE PaymentService SHALL verify the HMAC signature using the Razorpay webhook secret before processing.
3. WHEN a verified `payment.captured` webhook event is received, THE PaymentService SHALL credit the corresponding points to the Recruiter's RecruiterWallet in PaymentDb using an idempotency key derived from the Razorpay payment ID.
4. IF a webhook event with a duplicate idempotency key is received, THEN THE PaymentService SHALL return HTTP 200 without crediting the wallet again.
5. IF `POST /payments/wallet/webhook` is called with an invalid HMAC signature, THEN THE PaymentService SHALL return HTTP 400.

---

### Requirement 20: PaymentService — Wallet Balance and Deduction

**User Story:** As a Recruiter, I want to check my wallet balance and have points deducted automatically when I access gated content, so that I always know my available credits.

#### Acceptance Criteria

1. WHEN `GET /payments/wallet/balance` is called by an authenticated Recruiter, THE PaymentService SHALL return the current points balance from RecruiterWallet in PaymentDb.
2. WHEN `POST /payments/wallet/deduct` is called with a valid `recruiterId` and `action`, THE PaymentService SHALL look up the PointsDeductionRule for that action and deduct the corresponding points from the RecruiterWallet using optimistic concurrency (RowVersion).
3. IF the RecruiterWallet balance is less than the required deduction amount, THEN THE PaymentService SHALL return HTTP 402.
4. IF a concurrent deduction causes an optimistic concurrency conflict, THEN THE PaymentService SHALL retry the deduction up to 3 times before returning HTTP 409.
5. WHEN `POST /payments/wallet/unlock-contact` is called by an authenticated Recruiter, THE PaymentService SHALL deduct the `ContactUnlock` points cost and return the unlocked contact details.
6. THE PaymentService SHALL seed PointsDeductionRules on startup with `ResumeView = 10 points` and `ContactUnlock = 20 points` if the rules do not already exist.

---

### Requirement 21: PaymentService — Transaction History

**User Story:** As a Recruiter, I want to view my transaction history, so that I can track my spending on the platform.

#### Acceptance Criteria

1. WHEN `GET /payments/wallet/transactions` is called by an authenticated Recruiter, THE PaymentService SHALL return a paginated list of all transactions for that Recruiter from PaymentDb.
2. WHEN `GET /payments/admin/transactions` is called by an authenticated Admin, THE PaymentService SHALL return a paginated list of all transactions across all Recruiters.
3. WHEN `GET /payments/admin/revenue` is called by an authenticated Admin, THE PaymentService SHALL return aggregated revenue totals grouped by day from PaymentDb.

---

### Requirement 22: AdminService — User Management

**User Story:** As an Admin, I want to manage all user accounts, so that I can maintain platform integrity.

#### Acceptance Criteria

1. WHEN `GET /admin/users` is called by an authenticated Admin, THE AdminService SHALL return a paginated list of all users by querying IdentityDb.
2. WHEN `PUT /admin/users/{id}/role` is called by an authenticated Admin with a valid role, THE AdminService SHALL update the user's role in IdentityDb and write an AuditLog entry to AdminDb.
3. WHEN `DELETE /admin/users/{id}` is called by an authenticated Admin, THE AdminService SHALL soft-delete the user in IdentityDb and write an AuditLog entry to AdminDb.
4. IF `PUT /admin/users/{id}/role` is called with an invalid role value, THEN THE AdminService SHALL return HTTP 400.

---

### Requirement 23: AdminService — Job Moderation Queue

**User Story:** As an Admin, I want to review and moderate job listings, so that only appropriate content is visible to job seekers.

#### Acceptance Criteria

1. WHEN `GET /admin/jobs/moderation-queue` is called by an authenticated Admin, THE AdminService SHALL return all jobs with `ModerationStatus = Pending` by querying JobDb.
2. WHEN `POST /admin/jobs/{id}/approve` is called by an authenticated Admin, THE AdminService SHALL set the job's `ModerationStatus = Approved` in JobDb, trigger Elasticsearch indexing via JobCatalogService, and write an AuditLog entry.
3. WHEN `POST /admin/jobs/{id}/flag` is called by an authenticated Admin, THE AdminService SHALL set the job's `ModerationStatus = Flagged` in JobDb, remove the job from the Elasticsearch index via JobCatalogService, and write an AuditLog entry.

---

### Requirement 24: AdminService — Audit Logs and Reports

**User Story:** As an Admin, I want to view audit logs and revenue reports, so that I have full visibility into platform activity.

#### Acceptance Criteria

1. WHEN `GET /admin/audit-logs` is called by an authenticated Admin, THE AdminService SHALL return a paginated, filterable list of AuditLog entries from AdminDb.
2. WHEN `GET /admin/reports/transactions` is called by an authenticated Admin, THE AdminService SHALL return a summary of all payment transactions from PaymentDb.
3. WHEN `GET /admin/reports/revenue` is called by an authenticated Admin, THE AdminService SHALL return aggregated revenue data grouped by time period from PaymentDb.

---

### Requirement 25: Swagger / OpenAPI on All Services

**User Story:** As a developer, I want Swagger UI available on every service, so that I can explore and test APIs without a frontend.

#### Acceptance Criteria

1. THE System SHALL expose a Swagger UI at `/swagger` on every microservice (ports 5001–5006) and on the ApiGateway (port 5000).
2. THE System SHALL include JWT Bearer authentication support in every service's Swagger UI so that protected endpoints can be tested directly.
3. THE System SHALL annotate all controller actions with XML documentation comments that appear in the Swagger UI.

---

### Requirement 26: xUnit Integration Tests

**User Story:** As a developer, I want integration tests for every service, so that I can verify end-to-end behavior without manual testing.

#### Acceptance Criteria

1. THE System SHALL include an xUnit test project per microservice using `WebApplicationFactory<Program>` for in-process integration testing.
2. THE System SHALL test the happy path and at least one error path for every API endpoint in each service.
3. THE System SHALL use an in-memory or SQLite test database in integration tests to avoid dependency on a running SQL Server instance.
4. WHEN running `dotnet test` from the solution root, THE System SHALL execute all test projects and report results without requiring any external services to be running.

---

### Requirement 27: Service Configuration (appsettings.json)

**User Story:** As a developer, I want all services pre-configured for localhost, so that I can run the system immediately after cloning without manual configuration.

#### Acceptance Criteria

1. THE System SHALL include an `appsettings.json` in every service with a `ConnectionStrings` section pointing to `localhost` SQL Server with the correct database name per service.
2. THE IdentityService `appsettings.json` SHALL include a `Jwt` section with `Issuer`, `Audience`, `AccessTokenExpiryMinutes` (15), and `RefreshTokenExpiryDays` (7), and a placeholder for the RSA private key path.
3. THE ApiGateway SHALL include an `ocelot.json` file with route definitions for all `/gateway/*` paths mapping to the correct downstream `localhost` ports.
4. THE PaymentService `appsettings.json` SHALL include a `Razorpay` section with `KeyId` and `KeySecret` placeholder values for TEST mode.
5. THE IdentityService `appsettings.json` SHALL include a `SendGrid` section with an `ApiKey` placeholder and `FromEmail` field.
6. THE JobCatalogService `appsettings.json` SHALL include an `Elasticsearch` section with `Uri` set to `http://localhost:9200`.
7. THE ApplicationService `appsettings.json` SHALL include a `RabbitMQ` section with `Host`, `Username`, and `Password` fields set to localhost defaults.

---

### Requirement 28: DTO Layer for All Microservices

**User Story:** As a developer, I want all request and response data to flow through dedicated DTO classes in a consistent folder structure, so that the API contract is clearly separated from domain entities and business logic.

#### Acceptance Criteria

1. THE System SHALL define all request and response DTO classes in a dedicated `DTOs/` folder within each microservice project, separate from controller files and domain entities.
2. THE System SHALL not expose EF Core entity classes directly as controller action return types; instead, THE System SHALL map entity data to typed response DTO classes before returning it in a `ResponseEnvelope<T>`.
3. WHEN a controller action receives input, THE System SHALL bind the input to a request DTO class defined in the `DTOs/` folder, not to an inline class declared in the controller file.
4. THE IdentityService SHALL define the following request DTOs in `Models/DTOs/`: `RegisterRequest`, `LoginRequest`, `RefreshTokenRequest`, `ForgotPasswordRequest`, `ResetPasswordRequest`, and `UpdateProfileRequest`; and the following response DTOs: `LoginResponse`, `UserProfileResponse`, and `TokenResponse`.
5. THE JobCatalogService SHALL define the following request DTOs in `DTOs/`: `CreateJobRequest`, `UpdateJobRequest`, `UpdateModerationStatusRequest`, and `CreateReviewRequest`; and the following response DTOs: `JobResponse`, `JobSummaryResponse`, `CompanyResponse`, and `CompanyReviewResponse`.
6. THE ApplicationService SHALL define the following request DTOs in `DTOs/`: `CreateApplicationRequest` and `UpdateStatusRequest`; and the following response DTOs: `ApplicationResponse`.
7. THE ResumeService SHALL define the following request DTOs in `DTOs/`: `CreateResumeRequest`, `EducationDto`, `ExperienceDto`, `SkillDto`, and `ProjectDto`; and the following response DTOs: `ResumeResponse`, `ResumeDetailResponse`, and `TemplateResponse`.
8. THE PaymentService SHALL define the following request DTOs in `DTOs/`: `PurchaseRequest`, `DeductRequest`, `UnlockContactRequest`, and `AddPointsRequest`; and the following response DTOs: `WalletBalanceResponse`, `TransactionResponse`, and `PurchaseOrderResponse`.
9. THE AdminService SHALL define the following request DTOs in `DTOs/`: `UpdateRoleRequest`; and the following response DTOs: `UserAdminResponse`, `JobModerationResponse`, `AuditLogResponse`, `TransactionSummaryResponse`, and `RevenueReportResponse`.
10. WHEN FluentValidation validators are registered, THE System SHALL reference the DTO classes from the `DTOs/` folder as the validated type, not inline or anonymous types.
11. THE System SHALL ensure that all existing API endpoint behavior, HTTP status codes, and response shapes remain unchanged after the DTO refactor.

---

### Requirement 29: Repository Pattern for All Microservices

**User Story:** As a developer, I want all data access logic encapsulated behind repository interfaces, so that controllers remain thin, business logic is testable in isolation, and the data access layer can be swapped without touching controllers.

#### Acceptance Criteria

1. THE System SHALL define a `Repositories/` folder within each microservice project containing one repository interface and one concrete EF Core implementation per aggregate root.
2. THE IdentityService SHALL define `IUserRepository` and `IRefreshTokenRepository` interfaces in `Repositories/`, with concrete implementations that encapsulate all IdentityDb queries, inserts, updates, and deletes.
3. THE JobCatalogService SHALL define `IJobRepository`, `ICompanyRepository`, and `ICompanyReviewRepository` interfaces in `Repositories/`, with concrete implementations that encapsulate all JobDb data access including Elasticsearch synchronization calls.
4. THE ApplicationService SHALL define `IApplicationRepository` interface in `Repositories/`, with a concrete implementation that encapsulates all ApplicationDb data access.
5. THE ResumeService SHALL define `IResumeRepository` interface in `Repositories/`, with a concrete implementation that encapsulates all ResumeDb data access across all resume sections.
6. THE PaymentService SHALL define `IWalletRepository`, `ITransactionRepository`, and `IPointsDeductionRuleRepository` interfaces in `Repositories/`, with concrete implementations that encapsulate all PaymentDb data access including optimistic concurrency handling.
7. THE AdminService SHALL define `IAuditLogRepository` interface in `Repositories/`, with a concrete implementation that encapsulates all AdminDb data access.
8. WHEN a controller action requires data access, THE System SHALL inject the relevant repository interface into the controller constructor, not a DbContext or service class directly.
9. THE System SHALL register all repository interface-to-implementation bindings in each service's DI container as scoped dependencies.
10. THE System SHALL encapsulate all raw EF Core queries, `SaveChangesAsync` calls, and database-specific logic inside repository implementations, not in controller action methods.
11. WHEN used alongside the DTO layer defined in Requirement 28, THE System SHALL ensure controllers use repository interfaces for data access and DTO classes for input binding and response mapping, keeping controllers free of both EF Core entities and raw query logic.
12. THE System SHALL ensure that all existing API endpoint behavior, HTTP status codes, and response shapes remain unchanged after the repository pattern refactor.

---

### Requirement 30: Clean Architecture Folder Structure for All Microservices

**User Story:** As a developer, I want each microservice's code organized into Clean Architecture layers within a single `.csproj`, so that domain logic, application logic, infrastructure concerns, and API entry points are clearly separated and independently navigable.

#### Acceptance Criteria

1. THE System SHALL organize every microservice's source files into exactly four top-level folders within the single `.csproj` project: `Domain/`, `Application/`, `Infrastructure/`, and `API/`.
2. THE Domain/ folder SHALL contain only entity classes and enums; THE Domain/ folder SHALL NOT contain EF Core `DbContext` classes, repository implementations, HTTP dependencies, or any external package dependencies (the `[Timestamp]` attribute is acceptable as an EF Core concurrency marker on entities).
3. THE Application/ folder SHALL contain all DTO classes, repository interfaces, service interfaces, and FluentValidation validators.
4. THE Infrastructure/ folder SHALL contain the EF Core `DbContext`, EF Core migrations, all repository implementations, and all external service implementations including email (SendGrid), cache (Redis), search (Elasticsearch), messaging (RabbitMQ), payment (Razorpay), PDF generation (QuestPDF), and inter-service HTTP clients.
5. THE API/ folder SHALL contain all controller classes, middleware classes, the `ResponseEnvelope` common class, `Program.cs`, and `appsettings.json`.
6. THE System SHALL ensure that all existing API endpoint behavior, HTTP status codes, and response shapes remain unchanged after the Clean Architecture folder restructure.
