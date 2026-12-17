# Implementation Plan: Job Portal Frontend

## Overview

Three standalone Angular 17+ apps (admin-app :4200, jobseeker-app :4201, recruiter-app :4202) plus a `shared` library, all within the existing `job-portal-client` workspace. Implementation proceeds from workspace scaffolding → shared library → shared auth pages → per-app shells → per-app feature pages.

## Tasks

- [x] 1. Configure Angular workspace for three apps and shared library
  - Update `angular.json` to add `admin-app`, `jobseeker-app`, `recruiter-app` projects (ports 4200/4201/4202) and a `shared` library project under `projects/`
  - Create `projects/admin-app/`, `projects/jobseeker-app/`, `projects/recruiter-app/`, `projects/shared/` directory skeletons with `src/`, `tsconfig.app.json`, and `project.json`/`angular.json` entries
  - Create `proxy.conf.json` for each app forwarding `/gateway/*` to `http://localhost:5000`
  - Create shared `tailwind.config.js` with the custom color palette (`primary`, `bg-secondary`, `text-primary`, etc.) and Inter font family; wire it into each app's `postcss` config
  - Install `ng2-charts`, `chart.js`, and `lucide-angular` into `package.json`
  - _Requirements: 1.1, 1.2, 1.3, 1.5_

- [x] 2. Build the shared library — models, services, guards, and interceptor
  - [x] 2.1 Create TypeScript model interfaces in `shared/src/lib/models/`
    - Write `user.model.ts` (`UserProfile`), `job.model.ts` (`Job`), `application.model.ts` (`Application`), `resume.model.ts` (`Resume`, `EducationEntry`, `ExperienceEntry`, `SkillEntry`, `ProjectEntry`)
    - Export all models from `shared/src/public-api.ts`
    - _Requirements: 35.1_

  - [x] 2.2 Implement `AuthService` in `shared/src/lib/services/auth.service.ts`
    - Implement `login()`, `register()`, `logout()`, `refreshToken()`, `forgotPassword()`, `resetPassword()`, `verifyEmail()`, `getMe()`, `updateMe()` using `HttpClient`
    - Initialize `currentUser = signal<UserProfile | null>(null)` from stored JWT on construction; decode JWT to populate signal
    - Store `access_token` and `refresh_token` in `localStorage`
    - _Requirements: 2.2, 3.3, 4.2, 4.4, 5.2, 6.6, 35.2, 35.3, 35.4_

  - [ ]* 2.3 Write unit tests for `AuthService`
    - Test token storage, signal initialization from stored JWT, and logout clearing localStorage
    - _Requirements: 35.2, 35.3_

  - [x] 2.4 Implement `authInterceptor` in `shared/src/lib/interceptors/auth.interceptor.ts`
    - Attach `Authorization: Bearer <token>` header to all `/gateway/*` requests
    - On HTTP 401: call `AuthService.refreshToken()`, retry original request; if refresh also 401, clear localStorage and redirect to `/login`
    - Extract `error` field from `ResponseEnvelope` body for toast messages; fall back to `HTTP_ERROR_MESSAGES` map (403, 404, 500)
    - _Requirements: 6.1, 6.2, 6.3, 32.1, 32.2, 32.3, 32.6_

  - [ ]* 2.5 Write unit tests for `authInterceptor`
    - Test header attachment, 401 refresh-and-retry path, and double-401 logout path
    - _Requirements: 6.1, 6.2, 6.3_

  - [x] 2.6 Implement `authGuard` and `roleGuard` in `shared/src/lib/guards/`
    - `authGuard`: redirect to `/login` when no valid `access_token` in localStorage
    - `roleGuard(requiredRole)`: redirect to `/unauthorized` when JWT `role` claim mismatches
    - _Requirements: 6.4, 6.5_

  - [x] 2.7 Implement `ToastService` in `shared/src/lib/services/toast.service.ts`
    - `toasts = signal<Toast[]>([])`, `show(type, message)` auto-removes after 5 s, `dismiss(id)`
    - _Requirements: 7.5_

  - [ ]* 2.8 Write unit tests for `ToastService`
    - Test auto-dismiss timing and manual dismiss
    - _Requirements: 7.5_


- [x] 3. Build shared UI components in `shared/src/lib/components/`
  - [x] 3.1 Implement `ToastComponent`
    - Fixed `top-4 right-4 z-50` container; slide-in-from-right animation; success/error/info border-left colors; manual close button; auto-dismiss via `ToastService`
    - _Requirements: 7.5_

  - [x] 3.2 Implement `ConfirmDialogComponent`
    - Modal overlay with title, message, Cancel and Confirm (destructive variant) buttons; emits confirmed/cancelled events
    - _Requirements: 13.4, 14.1, 21.9, 27.6_

  - [x] 3.3 Implement `EmptyStateComponent`
    - Accepts `icon`, `heading`, `description`, `ctaLabel`, `ctaRoute` inputs; renders centered layout with CTA button
    - _Requirements: 7.7_

  - [x] 3.4 Implement `SkeletonComponent`
    - `animate-pulse bg-gray-200 rounded` shimmer block; accepts `width`, `height`, `count` inputs
    - _Requirements: 10.8_

  - [x] 3.5 Implement `StatusBadgeComponent`
    - Accepts `status` input; maps to correct Tailwind bg/text classes per the color map; always renders text label
    - _Requirements: 34.4_

  - [x] 3.6 Implement `BreadcrumbComponent`
    - Accepts `items: {label, route}[]` input; renders nav with `/` separators and hover links
    - _Requirements: 11.9, 22.6_

  - [x] 3.7 Implement `StatCardComponent`
    - Accepts `label`, `value`, `trend` inputs; renders the stat card layout with optional trend badge
    - _Requirements: 9.1, 18.1, 26.1_

  - [x] 3.8 Implement `OfflineBannerComponent` and wire offline detection into each app's root component
    - Use `fromEvent(window, 'offline'/'online')` with `isOffline = signal(false)`; show fixed top banner; show "Connection restored" toast on reconnect
    - _Requirements: 32.4, 32.5_

  - [x] 3.9 Implement `CanDeactivateGuard` (`can-deactivate.guard.ts`)
    - `CanDeactivateFn` that calls `component.hasUnsavedChanges()` and shows browser confirm dialog
    - _Requirements: 15.12, 20.5_


- [x] 4. Build shared auth pages (used by all three apps)
  - [x] 4.1 Implement `LoginComponent` (`/login`)
    - Full-screen centered card; email + password inputs with show/hide toggle; "Remember me" checkbox; "Forgot password?" link; "Sign In" button with inline spinner while loading; app-specific logo and role tagline via `@Input()`; inline validation on blur; HTTP 401/423/403 toast messages
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_

  - [x] 4.2 Implement `RegisterComponent` (`/register`) — JobSeeker & Recruiter apps only
    - Full name, email, password with 4-segment strength indicator, confirm password fields; role pre-selected from app context (not shown to user); "Create Account" button; HTTP 409 toast; redirect to `/verify-email-sent` on success
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x] 4.3 Implement `ForgotPasswordComponent` (`/forgot-password`)
    - Email input + "Send Reset Link" button; always show inline success message regardless of API response
    - _Requirements: 4.1, 4.2_

  - [x] 4.4 Implement `ResetPasswordComponent` (`/reset-password`)
    - New password + confirm password inputs; read `token` from query params; HTTP 400 toast; redirect to `/login` with success toast on success
    - _Requirements: 4.3, 4.4, 4.5_

  - [x] 4.5 Implement `VerifyEmailSentComponent` (`/verify-email-sent`)
    - Envelope icon, heading, body text, "Resend Email" outlined button
    - _Requirements: 5.1_

  - [x] 4.6 Implement `VerifyEmailComponent` (`/verify-email`)
    - Auto-call `GET /gateway/auth/verify-email?token=` on init; success state with "Go to Login" button; failure state with "Resend Verification Email" button
    - _Requirements: 5.2, 5.3, 5.4_

  - [x] 4.7 Implement `NotFoundComponent` (`**`) and `UnauthorizedComponent` (`/unauthorized`)
    - 404: large "404", description, "Go Home" → `/dashboard`
    - Unauthorized: lock icon, "Access Denied", "Go Back" button
    - _Requirements: 1.4, 6.5_

- [x] 5. Checkpoint — Ensure shared library and auth pages compile cleanly
  - Ensure all tests pass, ask the user if questions arise.


- [x] 6. Build Admin App shell and routing (`projects/admin-app/`)
  - [x] 6.1 Implement `AppComponent` root with offline banner, toast outlet, and route outlet; configure `app.config.ts` with `provideRouter`, `provideHttpClient(withInterceptors([authInterceptor]))`, and `provideAnimations`
    - _Requirements: 1.1, 32.4_

  - [x] 6.2 Implement `ShellComponent` with fixed sidebar + topbar layout
    - Sidebar: 220px, logo area ("GOVERNANCE PORTAL" subtitle), nav list with Lucide icons, active item highlight (border-l-3 primary), user area with avatar initials and green dot
    - Topbar: search input, notification bell, settings, help icons, "GOVERNANCE" label
    - Responsive: below 768px collapse sidebar to hamburger overlay drawer
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 25.1_

  - [x] 6.3 Configure lazy-loaded routes in `app.routes.ts`
    - Auth routes (login, forgot-password, reset-password, verify-email, verify-email-sent) outside shell
    - Shell routes guarded by `authGuard` + `roleGuard('Admin')`: dashboard, users, jobs, audit-logs, reports, profile
    - Unauthorized and `**` (404) routes
    - _Requirements: 25.2, 25.4, 25.5_

  - [x] 6.4 Fetch pending-jobs count on app load and display as badge on "Job Moderation" sidebar item
    - Call `GET /gateway/admin/jobs/moderation-queue` (Pending filter) on shell init; store count in signal; bind to nav item badge
    - _Requirements: 25.3_


- [x] 7. Build Admin App pages
  - [x] 7.1 Implement `AdminDashboardComponent` (`/dashboard`)
    - Three stat cards (Active Users, Pending Jobs, Revenue to Date) with progress bars and trend badges
    - Two-column layout: Job Moderation Queue table (company avatar, flag reason chip, Approve/Reject buttons) + right column with revenue bar chart (Chart.js, dark primary card) and Recent Audit Logs list
    - Fetch data from `GET /gateway/admin/reports/revenue` and `GET /gateway/admin/audit-logs`; Approve/Flag call `POST /gateway/admin/jobs/:id/approve|flag`
    - _Requirements: 26.1, 26.2, 26.3, 26.4, 26.5, 26.6_

  - [ ]* 7.2 Write unit tests for `AdminDashboardComponent`
    - Test approve/flag actions update the moderation queue list
    - _Requirements: 26.3, 26.4_

  - [x] 7.3 Implement `AdminUsersComponent` (`/users`)
    - Paginated table (20/page) fetched from `GET /gateway/admin/users`; columns: avatar initials, name, email, role badge, verified checkmark, status, created date, actions
    - Search input (client-side filter on current page); role filter tabs (All/JobSeeker/Recruiter/Admin)
    - "Change Role" dropdown → `PUT /gateway/admin/users/:id/role`; "Delete User" with `ConfirmDialogComponent` → `DELETE /gateway/admin/users/:id`; deleted rows grayed out
    - _Requirements: 27.1, 27.2, 27.3, 27.4, 27.5, 27.6, 27.7, 27.8_

  - [ ]* 7.4 Write unit tests for `AdminUsersComponent`
    - Test role change inline update and delete row grayout
    - _Requirements: 27.5, 27.6_

  - [x] 7.5 Implement `AdminJobModerationComponent` (`/jobs`)
    - Filter tabs (Pending default with count badge, Approved, Flagged); table with columns: title, company, posted by, location, type, date, actions
    - "View Details" opens `JobDetailDrawerComponent` (480px right drawer with full description, approve/flag action bar)
    - "Approve" → `POST /gateway/admin/jobs/:id/approve`; "Flag" opens flag-reason modal → `POST /gateway/admin/jobs/:id/flag`
    - _Requirements: 28.1, 28.2, 28.3, 28.4, 28.5, 28.6, 28.7, 28.8_

  - [x] 7.6 Implement `AdminAuditLogsComponent` (`/audit-logs`)
    - Paginated table (25/page) from `GET /gateway/admin/audit-logs`; columns: timestamp (DD MMM YYYY HH:mm local), admin, action, target type badge, target ID (truncated + copy button), details
    - Filter bar: date range pickers, action type dropdown, target type dropdown; re-fetch on filter change
    - "View" button opens modal with JSON syntax-highlighted in `bg-gray-900 text-green-400 font-mono`
    - _Requirements: 29.1, 29.2, 29.3, 29.4, 29.5, 29.6_

  - [x] 7.7 Implement `AdminReportsComponent` (`/reports`)
    - Time period pill tabs (7/30/90 days); three summary stat cards; Chart.js line chart (revenue over time, primary color, fill); re-fetch and animate on period change
    - Transaction History table (25/page) from `GET /gateway/admin/reports/transactions`; type/date-range filters; Credit (green) / Debit (red) badges
    - "Export CSV" button: client-side CSV generation from current filtered data
    - _Requirements: 30.1, 30.2, 30.3, 30.4, 30.5, 30.6, 30.7_

  - [x] 7.8 Implement `AdminProfileComponent` (`/profile`)
    - Centered card: avatar initials, editable display name, read-only email, role badge, created date; "Save Changes" → `PUT /gateway/auth/me`; "Send Password Reset Email" → `POST /gateway/auth/forgot-password`
    - _Requirements: 31.1, 31.2, 31.3_

- [x] 8. Checkpoint — Ensure Admin App builds and all tests pass
  - Ensure all tests pass, ask the user if questions arise.


- [x] 9. Build Recruiter App shell and routing (`projects/recruiter-app/`)
  - [x] 9.1 Implement `AppComponent` root with offline banner, toast outlet, and route outlet; configure `app.config.ts`
    - _Requirements: 1.1, 32.4_

  - [x] 9.2 Implement `ShellComponent` with sidebar + topbar
    - Sidebar: "RECRUITER PORTAL" subtitle; nav items (Dashboard, My Job Postings, Applications, Wallet, My Profile); "Post a New Job" button at bottom; user area
    - Topbar: search input, wallet badge ("💎 X pts") bound to `WalletService.balance` signal, notification bell, "Post Job" button, user avatar dropdown
    - Responsive hamburger drawer below 768px
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 17.1, 17.3_

  - [x] 9.3 Implement `WalletService` in recruiter-app with `balance = signal<number>(0)` and `refreshBalance()` method calling `GET /gateway/payments/wallet/balance`
    - _Requirements: 17.3, 35.1_

  - [x] 9.4 Configure lazy-loaded routes in `app.routes.ts`
    - Auth routes outside shell; shell routes guarded by `authGuard` + `roleGuard('Recruiter')`: dashboard, jobs, jobs/new, jobs/:id/edit, applications, applications/:id, wallet, profile
    - _Requirements: 17.2, 17.4_


- [x] 10. Build Recruiter App pages
  - [x] 10.1 Implement `RecruiterDashboardComponent` (`/dashboard`)
    - Three stat cards (Active Jobs, Total Applicants, Wallet Balance with "Top Up" link); low-balance warning banner (< 50 pts) with "Purchase Points" CTA
    - Two-column layout: Recent Job Postings cards (status badge, stats row with applicant counts) + Recent Applications list
    - Fetch jobs from `GET /gateway/jobs/my` and applications from `GET /gateway/applications/recruiter`
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5_

  - [x] 10.2 Implement `RecruiterJobsComponent` (`/jobs`)
    - Filter tabs (All/Pending/Approved/Flagged); table with columns: title, location, type, salary, status (with tooltip), applications count, posted date, actions (Edit, View Applications)
    - "Post New Job" button top-right; skeleton loading state
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6_

  - [x] 10.3 Implement `PostJobComponent` (`/jobs/new`) and `EditJobComponent` (`/jobs/:id/edit`)
    - Single-column form: title, description (rich text toolbar B/I/bullet), location, job type dropdown, min/max salary, company name
    - Inline validation on submit; `CanDeactivateGuard` for unsaved changes
    - Post: `POST /gateway/jobs` → toast + navigate to `/jobs`; Edit: `PUT /gateway/jobs/:id` → toast
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5_

  - [x] 10.4 Implement `RecruiterApplicationsComponent` (`/applications`) — Kanban board
    - Job selector dropdown at top; three-column Kanban (NEW / SCREENING / SHORTLISTED) mapping Submitted→NEW, Reviewed→SCREENING, Shortlisted→SHORTLISTED
    - Candidate cards with avatar, name, status badge, timestamp; click navigates to `/applications/:id`
    - _Requirements: 21.1, 21.2, 21.3, 21.4_

  - [x] 10.5 Implement application action buttons in `RecruiterApplicationsComponent`
    - "View Resume" (10 pts): show `ConfirmDialogComponent` with balance info → `GET /gateway/resumes/:resumeId/view`; HTTP 402 toast with "Top Up" link
    - "Mark as Reviewed" → `PATCH /gateway/applications/:id/status { newStatus: "Reviewed" }`; inline badge update
    - "Shortlist" → `PATCH /gateway/applications/:id/shortlist`; "Reject" with confirm dialog → `PATCH /gateway/applications/:id/status { newStatus: "Rejected" }`
    - _Requirements: 21.5, 21.6, 21.7, 21.8, 21.9, 21.10_

  - [ ]* 10.6 Write unit tests for application status actions
    - Test inline badge update after each status change and 402 toast for insufficient points
    - _Requirements: 21.7, 21.10_

  - [x] 10.7 Implement `RecruiterApplicationDetailComponent` (`/applications/:id`)
    - Breadcrumb; two-panel layout: left (applicant name, date, status badge, Shortlist/Reject/Unlock Contact buttons, unlocked contact box, cover letter); right (resume content card with all sections, skills as chips)
    - "Unlock Contact" (20 pts): confirm dialog → `POST /gateway/payments/wallet/unlock-contact`; show email in green box after unlock
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5, 22.6_

  - [x] 10.8 Implement `WalletComponent` (`/wallet`)
    - Balance card (primary bg, "YOUR BALANCE", "Top Up" button); Points Usage Guide info box; package cards grid (100/500/1000 pts + custom input); "Proceed to Payment" → `POST /gateway/payments/wallet/purchase` → Razorpay modal (dynamically loaded SDK); success toast + `WalletService.refreshBalance()`
    - Transaction History table (25/page) from `GET /gateway/payments/wallet/transactions`; Credit green / Debit red
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7_

  - [x] 10.9 Implement `RecruiterProfileComponent` (`/profile`)
    - Identical layout to Admin profile; role badge "Recruiter"; Save Changes + Send Password Reset Email
    - _Requirements: 24.1, 24.2, 24.3_

- [x] 11. Checkpoint — Ensure Recruiter App builds and all tests pass
  - Ensure all tests pass, ask the user if questions arise.


- [x] 12. Build JobSeeker App shell and routing (`projects/jobseeker-app/`)
  - [x] 12.1 Implement `AppComponent` root with offline banner, toast outlet, and route outlet; configure `app.config.ts`
    - _Requirements: 1.1, 32.4_

  - [x] 12.2 Implement `TopNavComponent` (no sidebar — full-width layout)
    - Sticky topbar (h-16, max-w-1200 inner): logo, nav links (Opportunities, My Applications, My Resumes, My Profile) with active border-b-2 highlight, notification bell, user avatar dropdown (My Profile / Logout)
    - Content area: `flex-1 max-w-[1200px] mx-auto px-6 py-8`
    - _Requirements: 7.1, 7.3, 7.4, 8.1_

  - [x] 12.3 Configure lazy-loaded routes in `app.routes.ts`
    - Auth routes outside shell; shell routes guarded by `authGuard` + `roleGuard('JobSeeker')`: dashboard, jobs, jobs/:id, applications, applications/:id, resumes, resumes/new, resumes/:id/edit, profile
    - _Requirements: 8.2, 8.3_


- [x] 13. Build JobSeeker App pages
  - [x] 13.1 Implement `JobSeekerDashboardComponent` (`/dashboard`)
    - Four stat cards (Total Applications, Shortlisted, Under Review, Saved Jobs placeholder)
    - "Complete Your Profile" banner (shown when no resumes) with "Create Resume" CTA
    - Two-column layout: 2×2 grid of Recommended Jobs cards (from `GET /gateway/jobs/search` no filters) + Recent Applications list (last 5 from `GET /gateway/applications/my`)
    - Click job card → `/jobs/:id`; click application → `/applications/:id`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 13.2 Implement `FindJobsComponent` (`/jobs`)
    - Hero search section (keywords + location inputs, Search button); left filter panel (commitment checkboxes, salary dropdown, Clear Filters link); results area with count header and sort dropdown
    - Debounced search (400ms) via `FormControl.valueChanges` + `debounceTime(400)` + `switchMap` → `GET /gateway/jobs/search`
    - Job cards with company logo placeholder, title, company+location, description (line-clamp-2), type badge, salary, posted date, "Apply Now" button
    - Skeleton loading (5 cards); EmptyState on zero results; pagination (10/page, numbered pages)
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8_

  - [ ]* 13.3 Write unit test for debounced search
    - Verify no API call fires until 400ms after last keystroke
    - _Requirements: 10.2_

  - [x] 13.4 Implement `JobDetailComponent` (`/jobs/:id`)
    - Breadcrumb; two-column layout: left (title, meta row, description rendered HTML, Company Info section, Company Reviews section with star ratings); right sticky sidebar (Apply Now / Already Applied button, job metadata)
    - Apply modal: cover letter textarea (max 2000 chars with counter), Submit → `POST /gateway/applications`; HTTP 409 → toast + replace button with "Already Applied" badge
    - Write a Review modal: 5-star selector + comment → `POST /gateway/companies/:companyId/reviews`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9_

  - [ ]* 13.5 Write unit tests for `JobDetailComponent`
    - Test 409 response replaces Apply button with Already Applied badge
    - _Requirements: 11.5_

  - [x] 13.6 Implement `MyApplicationsComponent` (`/applications`)
    - Filter tabs (All/Submitted/Reviewed/Shortlisted/Rejected/Withdrawn) with count badges; client-side filtering (no re-fetch on tab switch)
    - "Active Pipelines" section: application rows with company logo, job title, date, status badge, next-step info, chevron
    - "Completed Cycles" section (Rejected/Withdrawn): same rows at 60% opacity
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

  - [x] 13.7 Implement `ApplicationDetailComponent` (`/applications/:id`)
    - Breadcrumb; header card (job title linked to `/jobs/:jobId`, company, date, status badge); status timeline stepper (5 steps: Submitted→Reviewed→Shortlisted→Rejected/Withdrawn, completed=green checkmark, current=primary dot, connector lines); cover letter card
    - "Withdraw Application" button (status=Submitted only) → `ConfirmDialogComponent` → `DELETE /gateway/applications/:id` → update status to Withdrawn
    - "Find Similar Jobs" button (Rejected/Withdrawn) → `/jobs` with job title pre-filled
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

  - [ ]* 13.8 Write unit tests for `ApplicationDetailComponent`
    - Test withdraw flow updates status badge and hides withdraw button
    - _Requirements: 13.4_

  - [x] 13.9 Implement `MyResumesComponent` (`/resumes`)
    - 3-column grid of resume cards (template thumbnail placeholder, title, template name, last updated, Edit/Download PDF/Delete actions); "Create New Resume" button top-right
    - "Download PDF" → `GET /gateway/resumes/:id/pdf` (blob) → browser download as `<title>.pdf`
    - "Delete" → `ConfirmDialogComponent` → `DELETE /gateway/resumes/:id`
    - Templates section: 4-column grid of template preview cards from `GET /gateway/resumes/templates`
    - EmptyState when no resumes
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

  - [x] 13.10 Implement `ResumeBuilderComponent` (`/resumes/new`, `/resumes/:id/edit`)
    - Template selector row (4 thumbnails, selected = border-primary); two-panel layout (3fr/2fr)
    - Left form panel: 6 accordion sections (Basic Info, Education, Experience, Skills, Projects, Certifications); repeatable entry cards with add/remove; skills as removable chips with level dropdown; character counter on summary textarea
    - Right preview panel: sticky, scaled-down (scale-0.65) live preview re-rendering synchronously on every signal change using selected template styles (Classic/Modern/Minimal/Creative)
    - Sticky bottom bar with "Save Resume" button and "● Unsaved changes" indicator
    - Save: `POST /gateway/resumes` (new) or `PUT /gateway/resumes/:id` (edit); `CanDeactivateGuard` for unsaved changes
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9, 15.10, 15.11, 15.12_

  - [ ]* 13.11 Write unit tests for `ResumeBuilderComponent`
    - Test live preview updates synchronously on form value change; test CanDeactivate blocks navigation when dirty
    - _Requirements: 15.10, 15.12_

  - [x] 13.12 Implement `JobSeekerProfileComponent` (`/profile`)
    - Centered card: avatar initials, editable display name, read-only email, role badge (green "JobSeeker"), email verification status, created date; "Save Changes" → `PUT /gateway/auth/me`; "Send Password Reset Email" → `POST /gateway/auth/forgot-password`
    - _Requirements: 16.1, 16.2, 16.3, 16.4_

- [x] 14. Implement cross-cutting form validation UX across all apps
  - Add `(blur)` validation triggers on all form inputs showing red border + `text-xs text-error` message below field; green border on valid fields; scroll-to-first-invalid on submit; disable submit button while API call in progress
  - _Requirements: 33.1, 33.2, 33.3, 33.4, 33.5_

- [x] 15. Implement accessibility attributes across all components
  - Add `aria-label` to all icon-only buttons; associate all form inputs with `<label>` or `aria-label`; ensure all interactive elements are keyboard-focusable (Tab/Enter/Space/Escape); verify status badges always include text labels alongside color
  - _Requirements: 34.1, 34.2, 34.3, 34.4_

- [x] 16. Final checkpoint — Ensure all apps build and all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- The design uses TypeScript/Angular throughout — no pseudocode
- All components are standalone (`standalone: true`) with Angular Signals for state
- No third-party UI component library; all components are custom Tailwind CSS
- Razorpay JS SDK is loaded dynamically at runtime (not bundled)
