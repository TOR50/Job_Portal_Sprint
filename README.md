# Job Portal & Resume Builder — Full System Documentation

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [System Architecture](#3-system-architecture)
4. [Backend Services](#4-backend-services)
   - 4.1 [IdentityService](#41-identityservice-port-5001)
   - 4.2 [JobCatalogService](#42-jobcatalogservice-port-5002)
   - 4.3 [ApplicationService](#43-applicationservice-port-5003)
   - 4.4 [ResumeService](#44-resumeservice-port-5004)
   - 4.5 [PaymentService](#45-paymentservice-port-5005)
   - 4.6 [AdminService](#46-adminservice-port-5006)
   - 4.7 [ApiGateway](#47-apigateway-port-5000)
5. [Database Schema](#5-database-schema)
6. [API Reference](#6-api-reference)
7. [Frontend Applications](#7-frontend-applications)
8. [Shared Library](#8-shared-library)
9. [Authentication & Security](#9-authentication--security)
10. [Inter-Service Communication](#10-inter-service-communication)
11. [Points & Payment System](#11-points--payment-system)
12. [Configuration Reference](#12-configuration-reference)
13. [Running the Project](#13-running-the-project)
14. [Data Flow Walkthroughs](#14-data-flow-walkthroughs)

---

## 1. Project Overview

This is a full-stack **Job Portal & Resume Builder** platform built as a microservices system. It supports three distinct user roles, each with their own dedicated frontend application and backend service access.

### User Roles

| Role | Description |
|---|---|
| JobSeeker | Registers, builds resumes, searches and applies for jobs, tracks application status |
| Recruiter | Posts job listings, reviews applicants, views resumes (costs points), unlocks contact details (costs points) |
| Admin | Moderates job listings, manages users, views audit logs and revenue reports |

### Key Capabilities

- Multi-tenant role-based access control (RBAC) with JWT RS256
- Full-text job search powered by Elasticsearch
- Resume builder with 4 templates and PDF export
- Points-based economy for recruiter actions (resume views, contact unlocks)
- Razorpay payment integration for purchasing points
- Job moderation workflow (Pending → Approved / Flagged)
- Immutable audit trail for all admin actions
- Account lockout after 5 failed login attempts
- JWT token rotation with Redis-backed blocklist
- RabbitMQ event publishing for application status changes
- Structured JSON logging via Serilog with daily rolling files

---

## 2. Technology Stack

### Backend

| Technology | Version | Purpose |
|---|---|---|
| .NET / ASP.NET Core | 10 | All microservices runtime |
| Entity Framework Core | Latest | ORM for SQL Server |
| SQL Server Express | 2022 | Primary database (all services) |
| Redis | 7.x | JWT blocklist, session caching |
| Elasticsearch | 8.x | Full-text job search |
| RabbitMQ | 3.x | Async event messaging |
| Ocelot | Latest | API Gateway routing |
| QuestPDF | Latest | Resume PDF generation |
| Razorpay | TEST API | Payment processing |
| SendGrid | Placeholder | Transactional email |
| BCrypt.Net | Latest | Password hashing |
| FluentValidation | Latest | Request validation |
| Serilog | Latest | Structured logging |

### Frontend

| Technology | Version | Purpose |
|---|---|---|
| Angular | 21.2 | SPA framework (standalone components) |
| Tailwind CSS | 4.1 | Utility-first styling |
| Lucide Angular | 0.294 | Icon library |
| Chart.js + ng2-charts | 4.4 / 6.0 | Dashboard charts |
| RxJS | 7.8 | Reactive programming |
| TypeScript | 5.9 | Type safety |

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Angular Frontend Apps                     │
│  admin-app :4200   jobseeker-app :4201   recruiter-app :4202 │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP /gateway/*
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              ApiGateway :5000  (Ocelot)                      │
│   JWT RS256 validation · Rate limiting · CORS                │
└──┬──────────┬──────────┬──────────┬──────────┬──────────┬───┘
   │          │          │          │          │          │
   ▼          ▼          ▼          ▼          ▼          ▼
:5001      :5002      :5003      :5004      :5005      :5006
Identity  JobCatalog  Application  Resume   Payment    Admin
Service    Service    Service    Service   Service    Service
   │          │          │          │          │          │
IdentityDb  JobDb   ApplicationDb ResumeDb PaymentDb  AdminDb
   │          │                    │                    │
 Redis   Elasticsearch         HTTP call           reads all
         RabbitMQ             to PaymentSvc         DBs
         (publisher)
```

### Design Principles

- **Database per service** — no shared databases; each service owns its schema and migrations
- **API Gateway as single entry point** — all frontend traffic goes through Ocelot at port 5000
- **JWT RS256** — IdentityService holds the RSA private key; all other services fetch the public key on startup
- **Synchronous HTTP** for real-time operations (resume view → points deduction)
- **Asynchronous RabbitMQ** for fire-and-forget events (application status changes)
- **AdminService cross-reads** — reads IdentityDb, JobDb, PaymentDb directly via read-only DbContexts (no migrations on those)

---

## 4. Backend Services

### 4.1 IdentityService (Port 5001)

Owns all authentication and user management. The only service that holds the RSA private key for JWT signing.

**Responsibilities:**
- User registration with email verification
- Login with account lockout protection
- JWT access token issuance (RS256, 15-minute expiry)
- Refresh token rotation (7-day expiry, BCrypt-hashed in DB)
- Logout with JWT JTI added to Redis blocklist
- Password reset via email token
- Profile read/update
- Exposes RSA public key at `GET /auth/public-key` for other services

**Domain Entities:**

`User`
```
Id               Guid (PK)
Email            string (unique, lowercase)
PasswordHash     string (BCrypt)
Role             string  — "JobSeeker" | "Recruiter" | "Admin"
DisplayName      string?
EmailVerified    bool
EmailVerificationToken       string?
EmailVerificationTokenExpiry DateTime?
PasswordResetToken           string?
PasswordResetTokenExpiry     DateTime?
FailedLoginAttempts          int
LockoutEnd                   DateTime?
IsDeleted                    bool (soft delete)
CreatedAt        DateTime
UpdatedAt        DateTime
RefreshTokens    ICollection<RefreshToken>
```

`RefreshToken`
```
Id          Guid (PK)
UserId      Guid (FK → User)
TokenHash   string (BCrypt-hashed raw token)
ExpiresAt   DateTime
IsRevoked   bool
CreatedAt   DateTime
```

**Infrastructure:**
- Database: `IdentityDb` (SQL Server)
- Cache: Redis for JWT JTI blocklist
- Email: SendGrid (placeholder in dev) for verification and password reset emails

---

### 4.2 JobCatalogService (Port 5002)

Manages all job listings, companies, and company reviews. Integrates with Elasticsearch for full-text search.

**Responsibilities:**
- CRUD for job listings (Recruiter-owned)
- Company creation (auto-created by name if not found)
- Company reviews
- Elasticsearch indexing and search
- Job moderation status management (Admin can approve/flag)
- Background service (`JobSyncService`) syncs SQL Server jobs to Elasticsearch on startup

**Domain Entities:**

`Job`
```
Id                   Guid (PK)
CompanyId            Guid (FK → Company)
Company              Company (navigation)
PostedByRecruiterId  Guid
Title                string
Description          string
Location             string
JobType              string  — "FullTime" | "PartTime" | "Contract" | "Remote"
SalaryMin            decimal?
SalaryMax            decimal?
ModerationStatus     string  — "Pending" | "Approved" | "Flagged"
CreatedAt            DateTime
UpdatedAt            DateTime
```

`Company`
```
Id          Guid (PK)
Name        string
Description string?
Website     string?
LogoUrl     string?
Industry    string?
Location    string?
CreatedAt   DateTime
Jobs        ICollection<Job>
Reviews     ICollection<CompanyReview>
```

`CompanyReview`
```
Id          Guid (PK)
CompanyId   Guid (FK → Company)
ReviewerId  Guid
Rating      int
Comment     string?
IsApproved  bool
CreatedAt   DateTime
```

**Infrastructure:**
- Database: `JobDb` (SQL Server)
- Search: Elasticsearch index `jobs`
- Background: `JobSyncService` (IHostedService) — syncs approved jobs to Elasticsearch on startup

---

### 4.3 ApplicationService (Port 5003)

Manages the full lifecycle of job applications with a state machine and event publishing.

**Responsibilities:**
- JobSeekers apply to jobs (one application per job enforced)
- Application status transitions via state machine
- Recruiter can review, shortlist, or reject applications
- JobSeeker can withdraw a Submitted application
- Publishes `ApplicationStatusChanged` events to RabbitMQ on every status change

**Domain Entities:**

`Application`
```
Id           Guid (PK)
JobSeekerId  Guid
JobId        Guid
Status       ApplicationStatus enum
CoverLetter  string?
AppliedAt    DateTime
UpdatedAt    DateTime
```

**Application Status State Machine:**

```
Submitted ──► Reviewed ──► Shortlisted ──► (terminal)
    │              │              │
    └──► Withdrawn └──► Rejected  └──► Rejected
         (JobSeeker)   (Recruiter)    (Recruiter)
```

Valid transitions:
- `Submitted` → `Reviewed`, `Withdrawn`
- `Reviewed` → `Shortlisted`, `Rejected`
- `Shortlisted` → `Rejected`

**Infrastructure:**
- Database: `ApplicationDb` (SQL Server)
- Message Bus: RabbitMQ — publishes `ApplicationStatusChanged` events

---

### 4.4 ResumeService (Port 5004)

Manages resume creation, editing, and PDF generation. Recruiter access to resumes is gated behind a points deduction.

**Responsibilities:**
- JobSeekers create and manage resumes with multiple sections
- 4 resume templates: Classic, Modern, Minimal, Creative
- PDF generation via QuestPDF
- Recruiter resume viewing costs 10 points (calls PaymentService via HTTP)
- Returns 402 Payment Required if recruiter has insufficient points

**Domain Entities:**

`Resume`
```
Id             Guid (PK)
OwnerId        Guid (JobSeeker's user ID)
Title          string
Summary        string?
TemplateId     string  — "Classic" | "Modern" | "Minimal" | "Creative"
Certifications string? (comma-separated or JSON)
CreatedAt      DateTime
UpdatedAt      DateTime
Educations     ICollection<ResumeEducation>
Experiences    ICollection<ResumeExperience>
Skills         ICollection<ResumeSkill>
Projects       ICollection<ResumeProject>
```

`ResumeEducation`
```
Id           Guid (PK)
ResumeId     Guid (FK → Resume)
Institution  string
Degree       string
FieldOfStudy string?
StartDate    DateTime
EndDate      DateTime?
```

`ResumeExperience`
```
Id            Guid (PK)
ResumeId      Guid (FK → Resume)
Company       string
JobTitle      string
Description   string?
StartDate     DateTime
EndDate       DateTime?
IsCurrentRole bool
```

`ResumeSkill`
```
Id       Guid (PK)
ResumeId Guid (FK → Resume)
Name     string
Level    string?  — "Beginner" | "Intermediate" | "Expert"
```

`ResumeProject`
```
Id          Guid (PK)
ResumeId    Guid (FK → Resume)
Name        string
Description string?
Url         string?
```

**Infrastructure:**
- Database: `ResumeDb` (SQL Server)
- PDF: QuestPDF library
- HTTP client: calls `POST /payments/wallet/deduct` on PaymentService

---

### 4.5 PaymentService (Port 5005)

Manages the recruiter wallet, points system, and Razorpay payment integration.

**Responsibilities:**
- Recruiter wallet creation (auto-created on first access)
- Points purchase via Razorpay (creates order → frontend completes payment → verify signature → credit wallet)
- Razorpay webhook handling with HMAC signature verification and idempotency
- Points deduction for actions (ResumeView = 10 pts, ContactUnlock = 20 pts)
- Optimistic concurrency control via `RowVersion` to prevent race conditions on wallet balance
- Transaction history for recruiters
- Admin revenue reports

**Domain Entities:**

`RecruiterWallet`
```
Id             Guid (PK)
RecruiterId    Guid (unique — one wallet per recruiter)
PointsBalance  int
CreatedAt      DateTime
UpdatedAt      DateTime
RowVersion     byte[] (optimistic concurrency)
Transactions   ICollection<Transaction>
```

`Transaction`
```
Id               Guid (PK)
WalletId         Guid (FK → RecruiterWallet)
Type             TransactionType enum  — Credit | Debit
Points           int
Description      string?
IdempotencyKey   string? (UNIQUE constraint — prevents duplicate credits)
RazorpayPaymentId string?
AmountPaid       decimal?
Currency         string?
CreatedAt        DateTime
```

`PointsDeductionRule`
```
Id       Guid (PK)
Action   string  — "ResumeView" | "ContactUnlock"
Points   int
IsActive bool
```

Default rules (seeded on startup):
- `ResumeView` = 10 points
- `ContactUnlock` = 20 points

**Infrastructure:**
- Database: `PaymentDb` (SQL Server)
- Payment gateway: Razorpay TEST API
- Background: `DeductionRuleSeedService` seeds default rules on startup

---

### 4.6 AdminService (Port 5006)

Platform administration service. Reads data from multiple databases via read-only DbContexts.

**Responsibilities:**
- User management (list, update role, soft-delete)
- Job moderation queue (list pending, approve, flag)
- Audit log management (immutable trail of all admin actions)
- Revenue reports and transaction analytics
- Cross-database reads: IdentityDb, JobDb, PaymentDb (no migrations on these)

**Domain Entities:**

`AuditLog` (owned by AdminDb)
```
Id         Guid (PK)
AdminId    Guid
Action     string  — e.g. "ApproveJob", "FlagJob", "UpdateUserRole", "DeleteUser"
TargetType string  — "Job" | "User"
TargetId   Guid
Details    string? (JSON string with before/after values)
CreatedAt  DateTime
```

**Read Models (no migrations — map to other services' tables):**
- `UserReadModel` → IdentityDb.Users
- `JobReadModel` → JobDb.Jobs
- `TransactionReadModel` → PaymentDb.Transactions
- `WalletReadModel` → PaymentDb.RecruiterWallets

**Infrastructure:**
- Database: `AdminDb` (SQL Server) — owns AuditLogs table
- Read-only contexts: `IdentityReadDbContext`, `JobReadDbContext`, `PaymentReadDbContext`

---

### 4.7 ApiGateway (Port 5000)

Ocelot-based API gateway. Single entry point for all frontend traffic.

**Responsibilities:**
- Route `/gateway/*` requests to downstream services
- JWT RS256 validation (fetches public key from IdentityService on startup)
- CORS policy for Angular dev servers (ports 4200, 4201, 4202)
- Rate limiting: 100 requests/minute per IP
- Swagger aggregation

**Route Mapping:**

| Gateway Path | Method | Downstream Service | Auth Required |
|---|---|---|---|
| `/gateway/auth/register` | POST | IdentityService :5001 | No |
| `/gateway/auth/login` | POST | IdentityService :5001 | No |
| `/gateway/auth/verify-email` | GET | IdentityService :5001 | No |
| `/gateway/auth/forgot-password` | POST | IdentityService :5001 | No |
| `/gateway/auth/reset-password` | POST | IdentityService :5001 | No |
| `/gateway/auth/public-key` | GET | IdentityService :5001 | No |
| `/gateway/auth/refresh-token` | POST | IdentityService :5001 | Yes |
| `/gateway/auth/logout` | POST | IdentityService :5001 | Yes |
| `/gateway/auth/me` | GET, PUT | IdentityService :5001 | Yes |
| `/gateway/jobs/search` | GET | JobCatalogService :5002 | No |
| `/gateway/jobs/{jobId}` | GET | JobCatalogService :5002 | No |
| `/gateway/jobs/company/{companyId}` | GET | JobCatalogService :5002 | No |
| `/gateway/jobs/my` | GET | JobCatalogService :5002 | Yes |
| `/gateway/jobs` | POST | JobCatalogService :5002 | Yes |
| `/gateway/jobs/{jobId}` | PUT, DELETE | JobCatalogService :5002 | Yes |
| `/gateway/applications/*` | * | ApplicationService :5003 | Yes |
| `/gateway/resumes/*` | * | ResumeService :5004 | Yes |
| `/gateway/payments/*` | * | PaymentService :5005 | Yes |
| `/gateway/admin/*` | * | AdminService :5006 | Yes (Admin role) |

---

## 5. Database Schema

Each service has its own isolated SQL Server database. EF Core migrations run automatically on startup.

### IdentityDb

```
Users
  Id                           uniqueidentifier  PK
  Email                        nvarchar          UNIQUE NOT NULL
  PasswordHash                 nvarchar          NOT NULL
  Role                         nvarchar          NOT NULL
  DisplayName                  nvarchar          NULL
  EmailVerified                bit               NOT NULL
  EmailVerificationToken       nvarchar          NULL
  EmailVerificationTokenExpiry datetime2         NULL
  PasswordResetToken           nvarchar          NULL
  PasswordResetTokenExpiry     datetime2         NULL
  FailedLoginAttempts          int               NOT NULL DEFAULT 0
  LockoutEnd                   datetime2         NULL
  IsDeleted                    bit               NOT NULL DEFAULT 0
  CreatedAt                    datetime2         NOT NULL
  UpdatedAt                    datetime2         NOT NULL

RefreshTokens
  Id          uniqueidentifier  PK
  UserId      uniqueidentifier  FK → Users.Id
  TokenHash   nvarchar          NOT NULL
  ExpiresAt   datetime2         NOT NULL
  IsRevoked   bit               NOT NULL DEFAULT 0
  CreatedAt   datetime2         NOT NULL
```

### JobDb

```
Companies
  Id          uniqueidentifier  PK
  Name        nvarchar          NOT NULL
  Description nvarchar          NULL
  Website     nvarchar          NULL
  LogoUrl     nvarchar          NULL
  Industry    nvarchar          NULL
  Location    nvarchar          NULL
  CreatedAt   datetime2         NOT NULL

Jobs
  Id                   uniqueidentifier  PK
  CompanyId            uniqueidentifier  FK → Companies.Id
  PostedByRecruiterId  uniqueidentifier  NOT NULL
  Title                nvarchar          NOT NULL
  Description          nvarchar          NOT NULL
  Location             nvarchar          NOT NULL
  JobType              nvarchar          NOT NULL
  SalaryMin            decimal           NULL
  SalaryMax            decimal           NULL
  ModerationStatus     nvarchar          NOT NULL DEFAULT 'Pending'
  CreatedAt            datetime2         NOT NULL
  UpdatedAt            datetime2         NOT NULL

CompanyReviews
  Id          uniqueidentifier  PK
  CompanyId   uniqueidentifier  FK → Companies.Id
  ReviewerId  uniqueidentifier  NOT NULL
  Rating      int               NOT NULL
  Comment     nvarchar          NULL
  IsApproved  bit               NOT NULL DEFAULT 1
  CreatedAt   datetime2         NOT NULL
```

### ApplicationDb

```
Applications
  Id           uniqueidentifier  PK
  JobSeekerId  uniqueidentifier  NOT NULL
  JobId        uniqueidentifier  NOT NULL
  Status       int               NOT NULL  (enum: 0=Submitted, 1=Reviewed, 2=Shortlisted, 3=Rejected, 4=Withdrawn)
  CoverLetter  nvarchar          NULL
  AppliedAt    datetime2         NOT NULL
  UpdatedAt    datetime2         NOT NULL
  UNIQUE (JobSeekerId, JobId)
```

### ResumeDb

```
Resumes
  Id             uniqueidentifier  PK
  OwnerId        uniqueidentifier  NOT NULL
  Title          nvarchar          NOT NULL
  Summary        nvarchar          NULL
  TemplateId     nvarchar          NOT NULL DEFAULT 'Classic'
  Certifications nvarchar          NULL
  CreatedAt      datetime2         NOT NULL
  UpdatedAt      datetime2         NOT NULL

ResumeEducations
  Id           uniqueidentifier  PK
  ResumeId     uniqueidentifier  FK → Resumes.Id
  Institution  nvarchar          NOT NULL
  Degree       nvarchar          NOT NULL
  FieldOfStudy nvarchar          NULL
  StartDate    datetime2         NOT NULL
  EndDate      datetime2         NULL

ResumeExperiences
  Id            uniqueidentifier  PK
  ResumeId      uniqueidentifier  FK → Resumes.Id
  Company       nvarchar          NOT NULL
  JobTitle      nvarchar          NOT NULL
  Description   nvarchar          NULL
  StartDate     datetime2         NOT NULL
  EndDate       datetime2         NULL
  IsCurrentRole bit               NOT NULL

ResumeSkills
  Id       uniqueidentifier  PK
  ResumeId uniqueidentifier  FK → Resumes.Id
  Name     nvarchar          NOT NULL
  Level    nvarchar          NULL

ResumeProjects
  Id          uniqueidentifier  PK
  ResumeId    uniqueidentifier  FK → Resumes.Id
  Name        nvarchar          NOT NULL
  Description nvarchar          NULL
  Url         nvarchar          NULL
```

### PaymentDb

```
RecruiterWallets
  Id             uniqueidentifier  PK
  RecruiterId    uniqueidentifier  UNIQUE NOT NULL
  PointsBalance  int               NOT NULL DEFAULT 0
  CreatedAt      datetime2         NOT NULL
  UpdatedAt      datetime2         NOT NULL
  RowVersion     rowversion        (optimistic concurrency)

Transactions
  Id                uniqueidentifier  PK
  WalletId          uniqueidentifier  FK → RecruiterWallets.Id
  Type              int               NOT NULL  (0=Credit, 1=Debit)
  Points            int               NOT NULL
  Description       nvarchar          NULL
  IdempotencyKey    nvarchar          UNIQUE NULL
  RazorpayPaymentId nvarchar          NULL
  AmountPaid        decimal           NULL
  Currency          nvarchar          NULL
  CreatedAt         datetime2         NOT NULL

PointsDeductionRules
  Id       uniqueidentifier  PK
  Action   nvarchar          NOT NULL
  Points   int               NOT NULL
  IsActive bit               NOT NULL DEFAULT 1
```

### AdminDb

```
AuditLogs
  Id         uniqueidentifier  PK
  AdminId    uniqueidentifier  NOT NULL
  Action     nvarchar          NOT NULL
  TargetType nvarchar          NOT NULL
  TargetId   uniqueidentifier  NOT NULL
  Details    nvarchar          NULL
  CreatedAt  datetime2         NOT NULL
```

---

## 6. API Reference

All responses follow the `ResponseEnvelope<T>` pattern:

```json
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "limit": 20, "total": 100 },
  "error": null,
  "traceId": "0HN..."
}
```

Error responses:
```json
{
  "success": false,
  "data": null,
  "error": "Human-readable error message",
  "traceId": "0HN..."
}
```

---

### IdentityService Endpoints (`/auth`)

#### POST /auth/register
Register a new JobSeeker or Recruiter account. Sends a verification email.

Request:
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "displayName": "John Doe",
  "role": "JobSeeker"
}
```
Response `201`:
```json
{ "success": true, "data": { "userId": "guid" } }
```
Errors: `409 Conflict` — email already registered

---

#### GET /auth/verify-email?token={token}
Verify email address using the token from the verification email.

Response `200`: `{ "message": "Email verified successfully." }`

Errors: `400` — invalid or expired token

---

#### POST /auth/login
Login and receive JWT tokens.

Request:
```json
{ "email": "user@example.com", "password": "SecurePass123!" }
```
Response `200`:
```json
{
  "data": {
    "accessToken": "eyJ...",
    "refreshToken": "raw-refresh-token",
    "expiresIn": 900
  }
}
```
Errors: `401` — invalid credentials, `403` — email not verified, `423` — account locked

---

#### POST /auth/refresh-token
Rotate refresh token. Old token is revoked, new pair issued.

Request: `{ "refreshToken": "raw-refresh-token" }`

Response `200`: `{ "accessToken": "...", "refreshToken": "..." }`

---

#### POST /auth/logout *(requires Bearer token)*
Revokes session. JWT JTI is added to Redis blocklist until token expiry.

Response `200`: `{ "message": "Logged out successfully." }`

---

#### POST /auth/forgot-password
Send password reset email. Always returns 200 to prevent email enumeration.

Request: `{ "email": "user@example.com" }`

---

#### POST /auth/reset-password
Reset password using token from reset email (valid 1 hour).

Request: `{ "token": "reset-token", "newPassword": "NewPass123!" }`

---

#### GET /auth/me *(requires Bearer token)*
Get current user profile.

Response `200`:
```json
{
  "data": {
    "id": "guid",
    "email": "user@example.com",
    "role": "JobSeeker",
    "displayName": "John Doe",
    "emailVerified": true,
    "createdAt": "2025-01-01T00:00:00Z"
  }
}
```

---

#### PUT /auth/me *(requires Bearer token)*
Update display name.

Request: `{ "displayName": "New Name" }`

---

#### GET /auth/public-key
Returns RSA public key in PEM format. Used by all other services on startup.

Response `200`: `{ "data": { "publicKey": "-----BEGIN PUBLIC KEY-----\n..." } }`

---

### JobCatalogService Endpoints (`/jobs`, `/companies`)

#### GET /jobs/search
Full-text search via Elasticsearch. Public endpoint.

Query params: `q`, `location`, `jobType`, `salaryMin`, `salaryMax`, `page` (default 1), `limit` (default 20)

Only returns `Approved` jobs.

---

#### GET /jobs/{jobId}
Get job detail by ID. Public endpoint.

---

#### GET /jobs/company/{companyId}
Get all approved jobs for a company. Public endpoint.

---

#### GET /jobs/my *(Recruiter)*
Get all jobs posted by the authenticated recruiter.

---

#### POST /jobs *(Recruiter)*
Post a new job listing. Status defaults to `Pending` (requires admin approval).

Request:
```json
{
  "title": "Senior Developer",
  "description": "...",
  "location": "Remote",
  "jobType": "FullTime",
  "salaryMin": 80000,
  "salaryMax": 120000,
  "companyName": "Acme Corp"
}
```

---

#### PUT /jobs/{jobId} *(Recruiter, own jobs only)*
Update a job listing. Recruiter can only edit their own jobs.

---

#### DELETE /jobs/{jobId} *(Recruiter, own jobs only)*
Delete a job listing. Also removes from Elasticsearch index.

---

#### PATCH /jobs/{jobId}/status *(Admin)*
Update moderation status.

Request: `{ "status": "Approved" }` or `{ "status": "Flagged" }`

Flagging removes the job from Elasticsearch. Approving updates the index.

---

### ApplicationService Endpoints (`/applications`)

#### POST /applications *(JobSeeker)*
Apply to a job. Duplicate applications are rejected (409).

Request: `{ "jobId": "guid", "coverLetter": "optional text" }`

---

#### GET /applications/my *(JobSeeker)*
Get all applications submitted by the authenticated JobSeeker.

---

#### GET /applications/{applicationId} *(authenticated)*
Get a single application by ID.

---

#### GET /applications/job/{jobId} *(Recruiter)*
Get all applications for a specific job. Supports filtering by `status` and `shortlisted`.

---

#### GET /applications/recruiter *(Recruiter)*
Get all applications across all of the recruiter's jobs. Optionally filter by `jobId`.

---

#### PATCH /applications/{applicationId}/status *(Recruiter)*
Update application status. Validates against the state machine.

Request: `{ "newStatus": "Reviewed" }`

---

#### PATCH /applications/{applicationId}/shortlist *(Recruiter)*
Shortlist a candidate (convenience endpoint).

---

#### DELETE /applications/{applicationId} *(JobSeeker)*
Withdraw an application. Only allowed when status is `Submitted`.

---

### ResumeService Endpoints (`/resumes`)

#### GET /resumes/templates
List available resume templates. Public endpoint.

Response: `[{ "templateId": "Classic", "name": "Classic" }, ...]`

---

#### GET /resumes/my *(JobSeeker)*
Get all resumes owned by the authenticated JobSeeker.

---

#### POST /resumes *(JobSeeker)*
Create a new resume with all sections.

Request:
```json
{
  "title": "My Resume",
  "summary": "Experienced developer...",
  "templateId": "Modern",
  "certifications": "AWS Certified, ...",
  "educations": [{ "institution": "MIT", "degree": "BSc CS", "startDate": "2018-09-01", "endDate": "2022-06-01" }],
  "experiences": [{ "company": "Acme", "jobTitle": "Dev", "startDate": "2022-07-01", "isCurrentRole": true }],
  "skills": [{ "name": "TypeScript", "level": "Expert" }],
  "projects": [{ "name": "My App", "description": "...", "url": "https://..." }]
}
```

---

#### PUT /resumes/{resumeId} *(JobSeeker, own resumes only)*
Replace all resume sections. Existing sections are deleted and replaced.

---

#### GET /resumes/{resumeId}/pdf *(JobSeeker, own resumes only)*
Download resume as PDF. Returns `application/pdf` binary.

---

#### GET /resumes/{resumeId}/view *(Recruiter)*
View a resume. Deducts 10 points from recruiter wallet.

Returns `402 Payment Required` if insufficient points.
Returns `503` if PaymentService is unavailable.

---

### PaymentService Endpoints (`/payments`)

#### GET /payments/wallet/balance *(Recruiter)*
Get current points balance.

Response: `{ "data": { "balance": 150 } }`

---

#### POST /payments/wallet/purchase *(Recruiter)*
Initiate a Razorpay order to purchase points.

Request: `{ "amountInPaise": 10000 }` (100 INR = 100 points)

Response: `{ "orderId": "order_xxx", "amount": 10000, "currency": "INR" }`

---

#### POST /payments/wallet/verify-payment *(Recruiter)*
Verify Razorpay payment signature and credit wallet.

Request: `{ "orderId": "...", "paymentId": "...", "signature": "...", "amountInPaise": 10000 }`

---

#### POST /payments/wallet/webhook
Razorpay webhook endpoint. Verifies HMAC-SHA256 signature. Idempotent via `IdempotencyKey`.

---

#### POST /payments/wallet/add-points *(Recruiter or Admin)*
Manually add points (for testing or admin grants).

Request: `{ "points": 100, "recruiterId": "guid (optional, Admin only)" }`

---

#### POST /payments/wallet/deduct *(internal — called by ResumeService)*
Deduct points for an action.

Request: `{ "recruiterId": "guid", "action": "ResumeView" }`

Returns `402` if insufficient points.

---

#### POST /payments/wallet/unlock-contact *(Recruiter)*
Unlock a candidate's contact details. Deducts 20 points.

Request: `{ "jobSeekerId": "guid" }`

---

#### GET /payments/wallet/transactions *(Recruiter)*
Get paginated transaction history.

---

#### GET /payments/admin/transactions *(Admin)*
Get all platform transactions (paginated).

---

#### GET /payments/admin/revenue *(Admin)*
Get revenue grouped by day.

---

### AdminService Endpoints (`/admin`)

All endpoints require `Admin` role.

#### GET /admin/users
List all users with optional `role` and `search` filters. Paginated.

---

#### PUT /admin/users/{userId}/role
Update a user's role. Valid values: `JobSeeker`, `Recruiter`, `Admin`. Creates an audit log entry.

Request: `{ "role": "Recruiter" }`

---

#### DELETE /admin/users/{userId}
Soft-delete a user (`IsDeleted = true`). Creates an audit log entry.

---

#### GET /admin/jobs
List all jobs with optional `status` filter.

---

#### GET /admin/jobs/moderation-queue
List all jobs with `Pending` status.

---

#### POST /admin/jobs/{jobId}/approve
Approve a job listing. Creates an audit log entry.

---

#### POST /admin/jobs/{jobId}/flag
Flag a job listing. Creates an audit log entry.

---

#### GET /admin/audit-logs
Get paginated audit logs. Filters: `adminId`, `action`, `from`, `to`.

---

#### GET /admin/reports/transactions
Get all platform transactions (paginated).

---

#### GET /admin/reports/revenue
Get revenue report grouped by day.

---

## 7. Frontend Applications

The frontend is an Angular 21 monorepo workspace (`job-portal-client`) with four projects: three standalone apps and one shared library.

### Angular Workspace Projects

| Project | Port | Role | Output Path |
|---|---|---|---|
| admin-app | 4200 | Admin | dist/admin-app |
| jobseeker-app | 4201 | JobSeeker | dist/jobseeker-app |
| recruiter-app | 4202 | Recruiter | dist/recruiter-app |
| shared | — | Library | (imported by all apps) |

All apps use Angular standalone components, lazy-loaded routes, and proxy all `/gateway/*` requests to the API Gateway at `http://localhost:5000`.

---

### 7.1 admin-app (Port 4200)

The admin dashboard for platform management.

**Routes:**

| Path | Component | Description |
|---|---|---|
| `/login` | LoginComponent (shared) | Admin login |
| `/forgot-password` | ForgotPasswordComponent (shared) | Password reset request |
| `/reset-password` | ResetPasswordComponent (shared) | Password reset form |
| `/verify-email` | VerifyEmailComponent (shared) | Email verification |
| `/dashboard` | DashboardComponent | Platform overview stats |
| `/users` | UsersComponent | User list, role management, soft-delete |
| `/jobs` | JobsComponent | Job moderation queue |
| `/audit-logs` | AuditLogsComponent | Immutable audit trail |
| `/reports` | ReportsComponent | Revenue charts and transaction history |
| `/profile` | ProfileComponent | Admin profile |

**Guards:** `authGuard` + `roleGuard('Admin')` on all protected routes.

No registration route — admins are created by seeding or role promotion.

---

### 7.2 jobseeker-app (Port 4201)

The job seeker portal for finding jobs and managing resumes.

**Routes:**

| Path | Component | Description |
|---|---|---|
| `/login` | LoginComponent (shared) | JobSeeker login |
| `/register` | RegisterComponent (shared) | Register as JobSeeker |
| `/forgot-password` | ForgotPasswordComponent (shared) | Password reset |
| `/dashboard` | JobSeekerDashboardComponent | Overview of applications and activity |
| `/jobs` | FindJobsComponent | Search and browse job listings |
| `/jobs/:id` | JobDetailComponent | Full job detail and apply button |
| `/applications` | MyApplicationsComponent | All submitted applications |
| `/applications/:id` | ApplicationDetailComponent | Single application detail |
| `/resumes` | MyResumesComponent | List of resumes |
| `/resumes/new` | ResumeBuilderComponent | Create new resume (canDeactivate guard) |
| `/resumes/:id/edit` | ResumeBuilderComponent | Edit existing resume (canDeactivate guard) |
| `/profile` | JobSeekerProfileComponent | Profile management |

**Guards:** `authGuard` + `roleGuard('JobSeeker')` on all protected routes. `canDeactivateGuard` on resume builder to warn on unsaved changes.

---

### 7.3 recruiter-app (Port 4202)

The recruiter portal for posting jobs and managing applicants.

**Routes:**

| Path | Component | Description |
|---|---|---|
| `/login` | LoginComponent (shared) | Recruiter login |
| `/register` | RegisterComponent (shared) | Register as Recruiter |
| `/forgot-password` | ForgotPasswordComponent (shared) | Password reset |
| `/dashboard` | DashboardComponent | Overview of jobs and applications |
| `/jobs` | RecruiterJobsComponent | All posted jobs |
| `/jobs/new` | PostJobComponent | Post a new job (canDeactivate guard) |
| `/jobs/:id/edit` | EditJobComponent | Edit a job listing (canDeactivate guard) |
| `/applications` | RecruiterApplicationsComponent | All applications across all jobs |
| `/applications/:id` | RecruiterApplicationDetailComponent | Application detail with status controls |
| `/wallet` | WalletComponent | Points balance, purchase, transaction history |
| `/profile` | RecruiterProfileComponent | Profile management |

**Guards:** `authGuard` + `roleGuard('Recruiter')` on all protected routes. `canDeactivateGuard` on job form pages.

---

## 8. Shared Library

The `shared` project is an Angular library (`@shared`) consumed by all three apps. It exports reusable components, services, guards, interceptors, and models.

### Components

| Component | Description |
|---|---|
| `LoginComponent` | Shared login form. Accepts `data.registerRoute` and `data.tagline` from route config |
| `RegisterComponent` | Registration form. Accepts `data.role` to pre-select JobSeeker or Recruiter |
| `ForgotPasswordComponent` | Email input form to trigger password reset |
| `ResetPasswordComponent` | New password form using token from URL |
| `VerifyEmailComponent` | Handles email verification token from URL |
| `VerifyEmailSentComponent` | Confirmation screen after registration |
| `UnauthorizedComponent` | 403 page shown when role guard fails |
| `NotFoundComponent` | 404 page for unmatched routes |
| `BreadcrumbComponent` | Navigation breadcrumb trail |
| `ConfirmDialogComponent` | Reusable confirmation modal |
| `EmptyStateComponent` | Empty list placeholder with icon and message |
| `SkeletonComponent` | Loading skeleton placeholder |
| `StatCardComponent` | Dashboard stat card with icon and value |
| `StatusBadgeComponent` | Colored badge for application/job status |
| `ToastComponent` | Toast notification display |
| `OfflineBannerComponent` | Banner shown when network is offline |

### Services

**AuthService**
- Manages JWT tokens in `localStorage` (`access_token`, `refresh_token`)
- Exposes `currentUser` as an Angular `signal<UserProfile | null>`
- Decodes JWT on init to restore session without an API call
- Handles `.NET` role claim URI (`http://schemas.microsoft.com/ws/2008/06/identity/claims/role`)
- Methods: `login()`, `register()`, `logout()`, `refreshToken()`, `initFromStorage()`

**ToastService**
- Manages toast notification queue
- Methods: `show(message, type)` — types: `success`, `error`, `info`, `warning`

### Guards

| Guard | Description |
|---|---|
| `authGuard` | Redirects to `/login` if no valid JWT in localStorage |
| `roleGuard(role)` | Redirects to `/unauthorized` if user's role doesn't match |
| `canDeactivateGuard` | Prompts user before leaving a page with unsaved changes |

### Interceptors

**auth.interceptor**
- Automatically attaches `Authorization: Bearer {token}` to all outgoing HTTP requests
- On `401` response: attempts token refresh, retries original request
- On refresh failure: clears tokens and redirects to `/login`

### Models

| Model File | Types Exported |
|---|---|
| `user.model.ts` | `UserProfile`, `LoginRequest`, `RegisterRequest`, `LoginResponse`, `ResponseEnvelope<T>` |
| `job.model.ts` | `Job`, `Company`, `CompanyReview`, `CreateJobRequest`, `JobType`, `ModerationStatus` |
| `application.model.ts` | `Application`, `CreateApplicationRequest`, `UpdateApplicationStatusRequest`, `ApplicationStatus` |
| `resume.model.ts` | `Resume`, `EducationEntry`, `ExperienceEntry`, `SkillEntry`, `ProjectEntry`, `ResumeTemplate` |
| `wallet.model.ts` | `WalletBalance`, `Transaction`, `PurchaseRequest`, `PurchaseResponse`, `TransactionType` |

---

## 9. Authentication & Security

### JWT RS256 Flow

1. IdentityService generates an RSA 2048-bit key pair on first startup and saves to `keys/private.pem` and `keys/public.pem`
2. On login, IdentityService signs a JWT with the private key
3. JWT payload includes: `sub` (userId), `email`, `role` (as .NET ClaimTypes.Role URI), `displayName`, `emailVerified`, `jti` (unique token ID), `exp`
4. All other services (and the API Gateway) fetch the public key from `GET /auth/public-key` on startup
5. Every protected request is validated against the public key — no shared secret needed

### Token Lifecycle

```
Login → AccessToken (15 min) + RefreshToken (7 days, BCrypt-hashed in DB)
     ↓
AccessToken expires → POST /auth/refresh-token → new pair issued, old refresh token revoked
     ↓
Logout → JWT JTI added to Redis blocklist with TTL = remaining token lifetime
```

### Account Security

- Passwords hashed with BCrypt (work factor default)
- 5 failed login attempts → 15-minute account lockout
- Email must be verified before login is allowed
- Soft-delete on users (`IsDeleted` flag) — data preserved for audit purposes
- Password reset tokens expire after 1 hour
- Email verification tokens expire after 24 hours

### Role-Based Access Control

| Endpoint Category | JobSeeker | Recruiter | Admin |
|---|---|---|---|
| Auth (register, login, profile) | ✓ | ✓ | ✓ |
| Job search / detail | ✓ | ✓ | ✓ |
| Post / edit / delete jobs | — | ✓ (own) | — |
| Approve / flag jobs | — | — | ✓ |
| Apply to jobs | ✓ | — | — |
| View own applications | ✓ | — | — |
| View / manage applicants | — | ✓ | — |
| Create / edit resumes | ✓ | — | — |
| Download own resume PDF | ✓ | — | — |
| View recruiter resumes (costs points) | — | ✓ | — |
| Wallet / points / payments | — | ✓ | — |
| User management | — | — | ✓ |
| Audit logs | — | — | ✓ |
| Revenue reports | — | — | ✓ |

---

## 10. Inter-Service Communication

### Synchronous HTTP

**ResumeService → PaymentService**

When a recruiter requests `GET /resumes/{id}/view`, ResumeService calls:
```
POST http://localhost:5005/payments/wallet/deduct
Body: { "recruiterId": "guid", "action": "ResumeView" }
```
- Returns `200` → resume data returned to recruiter
- Returns `402` → `INSUFFICIENT_POINTS` error propagated to frontend
- Returns `503` / network error → `PAYMENT_SERVICE_UNAVAILABLE` error

**AdminService → Other Databases**

AdminService does not call other services via HTTP. Instead it registers read-only `DbContext` instances pointing directly at IdentityDb, JobDb, and PaymentDb. These contexts have no migrations and are used only for `SELECT` queries.

### Asynchronous RabbitMQ

**ApplicationService → (subscribers)**

Every application status change publishes an `ApplicationStatusChanged` event:
```json
{
  "applicationId": "guid",
  "jobSeekerId": "guid",
  "jobId": "guid",
  "oldStatus": "Submitted",
  "newStatus": "Reviewed"
}
```

Exchange: `application.status.changed` (fanout or direct — configured in `RabbitMqPublisher`)

This event can be consumed by notification services, analytics, or email services in future extensions.

---

## 11. Points & Payment System

### How Points Work

- Recruiters purchase points using real money via Razorpay
- 1 INR = 1 point (amount in paise / 100)
- Points are stored in `RecruiterWallet.PointsBalance`
- Points are spent on:
  - Viewing a resume: **10 points**
  - Unlocking candidate contact details: **20 points**

### Purchase Flow

```
1. Recruiter clicks "Buy Points" → POST /payments/wallet/purchase { amountInPaise: 10000 }
2. PaymentService creates Razorpay order → returns { orderId, amount, currency }
3. Frontend opens Razorpay checkout modal
4. User completes payment in Razorpay UI
5. Frontend receives { orderId, paymentId, signature } from Razorpay
6. Frontend calls POST /payments/wallet/verify-payment
7. PaymentService verifies HMAC-SHA256 signature
8. If valid → credits wallet, creates Transaction record
9. Idempotency: if paymentId already exists in Transactions → returns "already processed"
```

### Webhook Flow (alternative credit path)

```
1. Razorpay sends POST /payments/wallet/webhook
2. PaymentService verifies X-Razorpay-Signature header (HMAC-SHA256)
3. Parses event type "payment.captured"
4. Extracts recruiterId from payment notes
5. Credits wallet (idempotent via IdempotencyKey = paymentId)
```

### Concurrency Protection

`RecruiterWallet` uses a SQL Server `rowversion` column (`RowVersion`). On deduction:
1. Read wallet with current RowVersion
2. Check balance ≥ required points
3. Update balance with `WHERE RowVersion = @original`
4. If 0 rows affected → `DbUpdateConcurrencyException` → return conflict error

This prevents two simultaneous deductions from over-spending the balance.

---

## 12. Configuration Reference

### IdentityService (appsettings.json)

```json
{
  "ConnectionStrings": {
    "IdentityDb": "Server=ROY\\SQLEXPRESS;Initial Catalog=IdentityDb;..."
  },
  "Jwt": {
    "Issuer": "JobPortal",
    "Audience": "JobPortalClients",
    "AccessTokenExpiryMinutes": 15,
    "RefreshTokenExpiryDays": 7,
    "PrivateKeyPath": "keys/private.pem",
    "PublicKeyPath": "keys/public.pem"
  },
  "Redis": { "ConnectionString": "localhost:6379" },
  "SendGrid": {
    "ApiKey": "SG.PLACEHOLDER",
    "FromEmail": "noreply@jobportal.local",
    "FromName": "Job Portal"
  },
  "Urls": "http://localhost:5001"
}
```

### JobCatalogService (appsettings.json)

```json
{
  "ConnectionStrings": { "JobDb": "..." },
  "Elasticsearch": { "Uri": "http://localhost:9200", "IndexName": "jobs" },
  "Jwt": { "Issuer": "JobPortal", "Audience": "JobPortalClients", "PublicKeyPath": "../IdentityService/keys/public.pem" },
  "IdentityService": { "PublicKeyUrl": "http://localhost:5001/auth/public-key" },
  "Urls": "http://localhost:5002"
}
```

### ApplicationService (appsettings.json)

```json
{
  "ConnectionStrings": { "ApplicationDb": "..." },
  "RabbitMQ": { "Host": "localhost", "Username": "guest", "Password": "guest" },
  "Jwt": { "PublicKeyPath": "../IdentityService/keys/public.pem" },
  "IdentityService": { "PublicKeyUrl": "http://localhost:5001/auth/public-key" },
  "Urls": "http://localhost:5003"
}
```

### ResumeService (appsettings.json)

```json
{
  "ConnectionStrings": { "ResumeDb": "..." },
  "PaymentService": { "BaseUrl": "http://localhost:5005" },
  "Jwt": { "PublicKeyPath": "../IdentityService/keys/public.pem" },
  "IdentityService": { "PublicKeyUrl": "http://localhost:5001/auth/public-key" },
  "Urls": "http://localhost:5004"
}
```

### PaymentService (appsettings.json)

```json
{
  "ConnectionStrings": { "PaymentDb": "..." },
  "Razorpay": {
    "KeyId": "rzp_test_...",
    "KeySecret": "...",
    "WebhookSecret": "..."
  },
  "Jwt": { "PublicKeyPath": "../IdentityService/keys/public.pem" },
  "IdentityService": { "PublicKeyUrl": "http://localhost:5001/auth/public-key" },
  "Urls": "http://localhost:5005"
}
```

### AdminService (appsettings.json)

```json
{
  "ConnectionStrings": {
    "AdminDb": "...",
    "IdentityDb": "...",
    "JobDb": "...",
    "PaymentDb": "..."
  },
  "Jwt": { "PublicKeyPath": "../IdentityService/keys/public.pem" },
  "IdentityService": { "PublicKeyUrl": "http://localhost:5001/auth/public-key" },
  "Urls": "http://localhost:5006"
}
```

### ApiGateway (appsettings.json)

```json
{
  "IdentityService": { "PublicKeyUrl": "http://localhost:5001/auth/public-key" },
  "Jwt": { "Issuer": "JobPortal", "Audience": "JobPortalClients" },
  "Urls": "http://localhost:5000"
}
```

### Frontend Proxy (proxy.conf.json — all apps)

```json
{
  "/gateway": {
    "target": "http://localhost:5000",
    "secure": false,
    "changeOrigin": true
  }
}
```

---

## 13. Running the Project

### Prerequisites

| Software | Version | Notes |
|---|---|---|
| .NET SDK | 10.x | `dotnet --version` |
| SQL Server Express | 2022 | Windows Auth (`localhost\SQLEXPRESS`) |
| Redis | 7.x | `redis-cli ping` → PONG |
| Elasticsearch | 8.x | `http://localhost:9200` → JSON |
| RabbitMQ | 3.x | `http://localhost:15672` (guest/guest) |
| Erlang | 26.x | Required by RabbitMQ |
| Node.js | 20+ | For Angular frontend |
| npm | 11.x | `npm --version` |

### Step 1 — Start Infrastructure

```powershell
# Redis (Windows)
redis-server

# Elasticsearch — run from install directory
.\bin\elasticsearch.bat

# RabbitMQ — run from install directory
.\sbin\rabbitmq-server.bat
```

### Step 2 — Start Backend Services (in order)

IdentityService must start first — all other services fetch its public key on startup.

```powershell
# Terminal 1
cd JobPortalSystem/IdentityService
dotnet run

# Terminal 2
cd JobPortalSystem/PaymentService
dotnet run

# Terminal 3
cd JobPortalSystem/JobCatalogService
dotnet run

# Terminal 4
cd JobPortalSystem/ApplicationService
dotnet run

# Terminal 5
cd JobPortalSystem/ResumeService
dotnet run

# Terminal 6
cd JobPortalSystem/AdminService
dotnet run

# Terminal 7
cd JobPortalSystem/ApiGateway
dotnet run
```

EF Core migrations run automatically on startup for each service.

### Step 3 — Start Frontend Apps

```powershell
cd job-portal-client

# Admin app (port 4200)
npx ng serve admin-app --port 4200

# JobSeeker app (port 4201)
npx ng serve jobseeker-app --port 4201

# Recruiter app (port 4202)
npx ng serve recruiter-app --port 4202
```

### Service URLs Summary

| Service | URL | Swagger |
|---|---|---|
| ApiGateway | http://localhost:5000 | http://localhost:5000/swagger |
| IdentityService | http://localhost:5001 | http://localhost:5001/swagger |
| JobCatalogService | http://localhost:5002 | http://localhost:5002/swagger |
| ApplicationService | http://localhost:5003 | http://localhost:5003/swagger |
| ResumeService | http://localhost:5004 | http://localhost:5004/swagger |
| PaymentService | http://localhost:5005 | http://localhost:5005/swagger |
| AdminService | http://localhost:5006 | http://localhost:5006/swagger |
| Admin App | http://localhost:4200 | — |
| JobSeeker App | http://localhost:4201 | — |
| Recruiter App | http://localhost:4202 | — |

### Build Frontend for Production

```powershell
cd job-portal-client
npx ng build admin-app --configuration production
npx ng build jobseeker-app --configuration production
npx ng build recruiter-app --configuration production
```

Output goes to `dist/admin-app`, `dist/jobseeker-app`, `dist/recruiter-app`.

---

## 14. Data Flow Walkthroughs

### Registration & Login

```
1. User fills register form → POST /gateway/auth/register
2. IdentityService creates User (EmailVerified=false), sends verification email
3. User clicks email link → GET /gateway/auth/verify-email?token=xxx
4. IdentityService sets EmailVerified=true
5. User logs in → POST /gateway/auth/login
6. IdentityService verifies password, issues JWT (RS256) + refresh token
7. Frontend stores tokens in localStorage
8. AuthService decodes JWT, sets currentUser signal
9. roleGuard reads currentUser.role, redirects to correct app section
```

### Job Search & Application

```
1. JobSeeker opens /jobs → GET /gateway/jobs/search?q=developer&location=remote
2. ApiGateway forwards to JobCatalogService
3. JobCatalogService queries Elasticsearch → returns approved jobs
4. JobSeeker clicks job → GET /gateway/jobs/{jobId}
5. JobSeeker clicks Apply → POST /gateway/applications { jobId, coverLetter }
6. ApplicationService checks for duplicate, creates Application (status=Submitted)
7. ApplicationService publishes ApplicationStatusChanged event to RabbitMQ
8. JobSeeker sees application in /applications list
```

### Recruiter Reviews Application

```
1. Recruiter opens /applications → GET /gateway/applications/recruiter
2. Recruiter clicks application → GET /gateway/applications/{id}
3. Recruiter clicks "View Resume" → GET /gateway/resumes/{resumeId}/view
4. ResumeService calls POST http://localhost:5005/payments/wallet/deduct { action: "ResumeView" }
5. PaymentService checks balance (optimistic lock), deducts 10 points, logs transaction
6. ResumeService returns full resume data to recruiter
7. Recruiter updates status → PATCH /gateway/applications/{id}/status { newStatus: "Shortlisted" }
8. ApplicationService validates state machine transition, updates status
9. RabbitMQ event published: ApplicationStatusChanged (Submitted → Shortlisted)
```

### Admin Moderates a Job

```
1. Admin opens /jobs → GET /gateway/admin/jobs/moderation-queue
2. AdminService reads JobDb.Jobs WHERE ModerationStatus='Pending'
3. Admin clicks Approve → POST /gateway/admin/jobs/{jobId}/approve
4. AdminService updates JobDb.Jobs.ModerationStatus = 'Approved'
5. AdminService creates AuditLog { Action: "ApproveJob", TargetType: "Job", TargetId: jobId }
6. Job now appears in Elasticsearch search results for JobSeekers
```

### Points Purchase

```
1. Recruiter opens /wallet → GET /gateway/payments/wallet/balance
2. Recruiter clicks "Buy 100 Points" → POST /gateway/payments/wallet/purchase { amountInPaise: 10000 }
3. PaymentService creates Razorpay order → returns orderId
4. Frontend opens Razorpay checkout modal
5. Recruiter completes payment → Razorpay returns { orderId, paymentId, signature }
6. Frontend calls POST /gateway/payments/wallet/verify-payment
7. PaymentService verifies HMAC-SHA256 signature
8. PaymentService credits wallet: PointsBalance += 100, creates Transaction (Credit, 100pts)
9. Recruiter sees updated balance
```

### Token Refresh

```
1. Auth interceptor detects 401 response
2. Calls POST /gateway/auth/refresh-token { refreshToken: localStorage.refresh_token }
3. IdentityService validates refresh token hash, revokes old token
4. Issues new access token + refresh token
5. Interceptor stores new tokens, retries original request
6. If refresh fails → clears localStorage, redirects to /login
```

---

*Documentation generated from source code — April 2026*
