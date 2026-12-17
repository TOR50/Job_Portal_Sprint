# Requirements Document

## Introduction

This document defines the UI/UX and functional requirements for three separate Angular frontend applications in the Job Portal system: **Admin App**, **JobSeeker App**, and **Recruiter App**. All three apps communicate exclusively through the API Gateway at `http://localhost:5000/gateway/`. The apps share a common authentication flow but have entirely distinct navigation structures, pages, and feature sets aligned to each user role.

The Admin App runs on port 4200, the JobSeeker App on port 4201, and the Recruiter App on port 4202. Each app is a standalone Angular project (Angular 17+ with standalone components, signals, and the new control flow syntax). All apps use Tailwind CSS for styling and Angular's built-in HTTP client with interceptors for API communication.

---

## Glossary

- **Admin_App**: The Angular application for platform administrators, running on port 4200.
- **JobSeeker_App**: The Angular application for job seekers, running on port 4201.
- **Recruiter_App**: The Angular application for recruiters, running on port 4202.
- **Gateway**: The API Gateway at `http://localhost:5000/gateway/` that all frontend apps communicate through.
- **AuthService**: The Angular service responsible for login, registration, token storage, and session management, shared across all three apps.
- **JWT**: The JSON Web Token stored in `localStorage` under the key `access_token`, used to authenticate API requests.
- **RefreshToken**: The opaque token stored in `localStorage` under the key `refresh_token`, used to silently renew the access token.
- **AuthGuard**: The Angular route guard that redirects unauthenticated users to the login page.
- **RoleGuard**: The Angular route guard that redirects users whose role does not match the required role for a route.
- **HttpInterceptor**: The Angular HTTP interceptor that attaches the `Authorization: Bearer <token>` header to all outgoing requests and handles 401 responses by attempting token refresh.
- **RouteGuard**: Collective term for AuthGuard and RoleGuard.
- **JobSeeker**: A registered user with role `JobSeeker` who uses the JobSeeker_App.
- **Recruiter**: A registered user with role `Recruiter` who uses the Recruiter_App.
- **Admin**: A registered user with role `Admin` who uses the Admin_App.
- **Points**: The internal currency used by Recruiters to unlock resume views and contact details.
- **ModerationStatus**: The approval state of a job listing: `Pending`, `Approved`, or `Flagged`.
- **ApplicationStatus**: The lifecycle state of a job application: `Submitted`, `Reviewed`, `Shortlisted`, `Rejected`, or `Withdrawn`.
- **ResumeTemplate**: One of four visual layouts for a resume: `Classic`, `Modern`, `Minimal`, or `Creative`.
- **Toast**: A transient notification component displayed at the top-right of the screen for success, error, and info messages.
- **Spinner**: A full-page or inline loading indicator shown while async operations are in progress.
- **EmptyState**: A placeholder UI component shown when a list or data set has no items.
- **Breadcrumb**: A navigation aid showing the current page's position in the app hierarchy.
- **Sidebar**: The primary navigation panel on the left side of the screen for authenticated pages.
- **Topbar**: The horizontal header bar containing the app logo, user avatar, and global actions.

---

## Requirements

### Requirement 1: Project Structure — Three Separate Angular Applications

**User Story:** As a developer, I want three independent Angular applications in a single workspace, so that each role has its own deployable bundle with no shared runtime code.

#### Acceptance Criteria

1. THE System SHALL contain three Angular projects within the `job-portal-client` workspace: `admin-app`, `jobseeker-app`, and `recruiter-app`, each defined as a separate project in `angular.json`.
2. THE admin-app SHALL serve on port 4200, THE jobseeker-app SHALL serve on port 4201, and THE recruiter-app SHALL serve on port 4202.
3. THE System SHALL contain a `shared` library project within the workspace that exports common models, interfaces, and utility functions used by all three apps.
4. WHEN a user navigates to a route that does not exist within an app, THE System SHALL display a 404 Not Found page specific to that app.
5. THE System SHALL configure each app's `proxy.conf.json` to forward `/gateway/*` requests to `http://localhost:5000` during development.

---

### Requirement 2: Shared Authentication Flow — Login Page

**User Story:** As any user (Admin, JobSeeker, or Recruiter), I want to log in with my email and password, so that I can access my role-specific dashboard.

#### Acceptance Criteria

1. THE System SHALL display a Login page at the `/login` route in all three apps, containing an email input field, a password input field with a show/hide toggle, a "Remember me" checkbox, a "Forgot password?" link, and a "Sign In" submit button.
2. WHEN the user submits the login form with valid credentials, THE AuthService SHALL call `POST /gateway/auth/login`, store the returned `accessToken` in `localStorage` as `access_token`, store the `refreshToken` as `refresh_token`, and redirect the user to the app's default authenticated route (`/dashboard`).
3. WHEN the login form is submitted with an empty email or password, THE System SHALL display inline validation error messages below the respective fields without making an API call.
4. IF the API returns HTTP 401, THEN THE System SHALL display a Toast with the message "Invalid email or password."
5. IF the API returns HTTP 423, THEN THE System SHALL display a Toast with the message "Account locked. Please try again later."
6. IF the API returns HTTP 403, THEN THE System SHALL display a Toast with the message "Please verify your email before logging in."
7. WHILE the login API call is in progress, THE System SHALL disable the submit button and display a Spinner inside the button.
8. THE Login page SHALL display the app-specific logo and a role-appropriate tagline (Admin: "Platform Administration", JobSeeker: "Find Your Next Opportunity", Recruiter: "Hire Top Talent").

---

### Requirement 3: Shared Authentication Flow — Registration Page

**User Story:** As a new JobSeeker or Recruiter, I want to register an account, so that I can access the platform.

#### Acceptance Criteria

1. THE jobseeker-app and recruiter-app SHALL each display a Registration page at the `/register` route containing: full name input, email input, password input with strength indicator, confirm password input, and a "Create Account" submit button.
2. THE System SHALL pre-select the role based on the app: `JobSeeker` for jobseeker-app and `Recruiter` for recruiter-app, and SHALL NOT display a role selector to the user.
3. WHEN the registration form is submitted with valid data, THE AuthService SHALL call `POST /gateway/auth/register` and, on success (HTTP 201), redirect the user to a `/verify-email-sent` confirmation page.
4. WHEN the password field loses focus, THE System SHALL display a password strength indicator showing requirements: minimum 8 characters, at least one uppercase letter, at least one number.
5. IF the confirm password does not match the password, THEN THE System SHALL display the inline error "Passwords do not match" below the confirm password field.
6. IF the API returns HTTP 409, THEN THE System SHALL display a Toast with the message "An account with this email already exists."
7. THE admin-app SHALL NOT expose a registration page; admin accounts are created via the Admin_App user management interface.

---

### Requirement 4: Shared Authentication Flow — Forgot Password and Reset Password Pages

**User Story:** As a user who forgot their password, I want to request a reset link and set a new password, so that I can regain access to my account.

#### Acceptance Criteria

1. THE System SHALL display a Forgot Password page at `/forgot-password` in all three apps, containing an email input field and a "Send Reset Link" button.
2. WHEN the forgot password form is submitted, THE AuthService SHALL call `POST /gateway/auth/forgot-password` and, regardless of the API response, display the message "If an account exists for this email, a reset link has been sent."
3. THE System SHALL display a Reset Password page at `/reset-password?token=<token>` containing a new password input, a confirm password input, and a "Reset Password" button.
4. WHEN the reset password form is submitted with a valid token and matching passwords, THE AuthService SHALL call `POST /gateway/auth/reset-password` and, on success, redirect to `/login` with a Toast "Password reset successfully."
5. IF the API returns HTTP 400 on reset password, THEN THE System SHALL display a Toast with the message "This reset link is invalid or has expired."

---

### Requirement 5: Shared Authentication Flow — Email Verification Page

**User Story:** As a newly registered user, I want to verify my email address, so that I can activate my account.

#### Acceptance Criteria

1. THE System SHALL display a Verify Email Sent page at `/verify-email-sent` showing the message "Check your inbox — we've sent a verification link to your email address."
2. THE System SHALL display an Email Verification page at `/verify-email?token=<token>` that automatically calls `GET /gateway/auth/verify-email?token=<token>` on page load.
3. WHEN the verification API call succeeds, THE System SHALL display a success message "Email verified successfully!" and a "Go to Login" button.
4. IF the verification API call fails, THEN THE System SHALL display an error message "This verification link is invalid or has expired" and a "Resend Verification Email" button.

---

### Requirement 6: Shared Infrastructure — JWT Interceptor and Token Refresh

**User Story:** As a logged-in user, I want my session to be maintained automatically, so that I am not unexpectedly logged out while using the app.

#### Acceptance Criteria

1. THE HttpInterceptor SHALL attach the `Authorization: Bearer <access_token>` header to every outgoing HTTP request to `/gateway/*` routes.
2. WHEN an API call returns HTTP 401, THE HttpInterceptor SHALL automatically call `POST /gateway/auth/refresh-token` with the stored `refresh_token`, update `localStorage` with the new tokens, and retry the original request.
3. IF the refresh token call also returns HTTP 401, THEN THE HttpInterceptor SHALL clear `localStorage`, and redirect the user to `/login`.
4. THE AuthGuard SHALL redirect unauthenticated users (no valid `access_token` in `localStorage`) to `/login`.
5. THE RoleGuard SHALL redirect users whose JWT `role` claim does not match the required role to a `/unauthorized` page.
6. WHEN the user clicks "Logout" in any app, THE AuthService SHALL call `POST /gateway/auth/logout`, clear `localStorage`, and redirect to `/login`.

---

### Requirement 7: Shared Infrastructure — Responsive Layout and Navigation Shell

**User Story:** As a user on any device, I want the app to be usable on desktop, tablet, and mobile screens, so that I can access the platform from anywhere.

#### Acceptance Criteria

1. THE System SHALL implement a responsive shell layout for all authenticated pages consisting of a collapsible Sidebar on the left and a Topbar at the top, with the main content area occupying the remaining space.
2. WHEN the viewport width is below 768px, THE System SHALL collapse the Sidebar into a hamburger menu icon in the Topbar, and display the Sidebar as a full-height overlay drawer when the hamburger icon is clicked.
3. THE Topbar SHALL display the app logo on the left, the current page title in the center, and a user avatar with a dropdown menu (showing "My Profile" and "Logout") on the right.
4. THE Sidebar SHALL highlight the currently active navigation item.
5. THE System SHALL display a Toast notification component anchored to the top-right corner of the viewport for all success, error, and informational messages, with an auto-dismiss timeout of 5 seconds.
6. THE System SHALL display a full-page Spinner overlay when navigating between routes (route-level lazy loading).
7. WHEN a list page has no data to display, THE System SHALL render an EmptyState component with an icon, a descriptive message, and a contextual call-to-action button.

---

---

## JobSeeker App — Pages and UI/UX Requirements

### Requirement 8: JobSeeker App — Navigation Structure

**User Story:** As a JobSeeker, I want a clear navigation menu, so that I can quickly access all features available to me.

#### Acceptance Criteria

1. THE jobseeker-app Sidebar SHALL contain the following navigation items in order: Dashboard (icon: home), Find Jobs (icon: search), My Applications (icon: briefcase), My Resumes (icon: document), and My Profile (icon: user).
2. THE jobseeker-app SHALL use lazy-loaded route modules for each major section: `/dashboard`, `/jobs`, `/applications`, `/resumes`, `/profile`.
3. WHEN a JobSeeker is not authenticated, THE jobseeker-app SHALL redirect all protected routes to `/login`.

---

### Requirement 9: JobSeeker App — Dashboard Page

**User Story:** As a JobSeeker, I want a dashboard overview, so that I can see my activity at a glance when I log in.

#### Acceptance Criteria

1. THE JobSeeker_App Dashboard page at `/dashboard` SHALL display four summary stat cards: "Total Applications" (count), "Shortlisted" (count), "Under Review" (count), and "Saved Jobs" (count, placeholder 0 for MVP).
2. THE Dashboard SHALL display a "Recent Applications" section showing the last 5 applications as a list, each item showing: job title, company name, application date, and a colored status badge (Submitted: blue, Reviewed: yellow, Shortlisted: green, Rejected: red, Withdrawn: gray).
3. THE Dashboard SHALL display a "Recommended Jobs" section showing 4 job cards fetched from `GET /gateway/jobs/search` with no filters, each card showing: job title, company name, location, job type badge, and salary range (if available).
4. WHEN a job card is clicked, THE System SHALL navigate to the Job Detail page at `/jobs/:id`.
5. WHEN an application list item is clicked, THE System SHALL navigate to the Application Detail page at `/applications/:id`.
6. THE Dashboard SHALL display a "Complete Your Profile" banner if the JobSeeker has no resumes, with a "Create Resume" call-to-action button linking to `/resumes/new`.

---

### Requirement 10: JobSeeker App — Find Jobs Page

**User Story:** As a JobSeeker, I want to search and filter job listings, so that I can find opportunities that match my skills and preferences.

#### Acceptance Criteria

1. THE JobSeeker_App Find Jobs page at `/jobs` SHALL display a search bar at the top accepting a keyword query, a location input, a Job Type dropdown (All, FullTime, PartTime, Contract, Remote), and a Salary Range dual-handle slider (min: 0, max: 500000, step: 5000).
2. WHEN the user types in the search bar or changes any filter, THE System SHALL debounce the input by 400ms and then call `GET /gateway/jobs/search` with the current filter values, updating the results list without a full page reload.
3. THE jobs results list SHALL display each job as a card containing: job title (bold), company name with logo placeholder, location with a pin icon, job type badge (color-coded), salary range (if available), and a "Posted X days ago" relative timestamp.
4. THE System SHALL display the total count of results above the list (e.g., "124 jobs found").
5. THE System SHALL implement pagination at the bottom of the results list with "Previous" and "Next" buttons and a current page indicator, loading 10 jobs per page.
6. WHEN a job card is clicked, THE System SHALL navigate to `/jobs/:id`.
7. IF the search returns zero results, THE System SHALL display an EmptyState with the message "No jobs found matching your criteria. Try adjusting your filters."
8. THE Find Jobs page SHALL display a skeleton loading state (gray placeholder cards) while the API call is in progress.

---

### Requirement 11: JobSeeker App — Job Detail Page

**User Story:** As a JobSeeker, I want to view the full details of a job listing, so that I can decide whether to apply.

#### Acceptance Criteria

1. THE JobSeeker_App Job Detail page at `/jobs/:id` SHALL display: job title, company name and logo, location, job type badge, salary range, full job description (rendered as formatted text), and a "Posted on" date.
2. THE Job Detail page SHALL display an "Apply Now" button in a sticky sidebar on the right (desktop) or at the bottom of the page (mobile).
3. WHEN the "Apply Now" button is clicked, THE System SHALL open a modal dialog containing a cover letter textarea (optional, max 2000 characters) and a "Submit Application" button.
4. WHEN the "Submit Application" button is clicked inside the modal, THE System SHALL call `POST /gateway/applications` with the `jobId` and `coverLetter`, and on success display a Toast "Application submitted successfully!" and close the modal.
5. IF the JobSeeker has already applied to this job (API returns HTTP 409), THEN THE System SHALL display a Toast "You have already applied to this job" and replace the "Apply Now" button with a disabled "Already Applied" badge.
6. THE Job Detail page SHALL display a "Company Info" section below the job description showing the company description and website link.
7. THE Job Detail page SHALL display a "Company Reviews" section fetched from `GET /gateway/companies/:companyId/reviews`, showing each review as a star rating (1–5) and comment text.
8. THE Job Detail page SHALL include a "Write a Review" button that opens a modal with a star rating selector (1–5) and a comment textarea, calling `POST /gateway/companies/:companyId/reviews` on submit.
9. THE Job Detail page SHALL display a Breadcrumb: "Find Jobs > [Job Title]".

---

### Requirement 12: JobSeeker App — My Applications Page

**User Story:** As a JobSeeker, I want to view and manage all my job applications, so that I can track my job search progress.

#### Acceptance Criteria

1. THE JobSeeker_App My Applications page at `/applications` SHALL display a filterable list of all applications fetched from `GET /gateway/applications/my`, with filter tabs at the top: All, Submitted, Reviewed, Shortlisted, Rejected, Withdrawn.
2. EACH application list item SHALL display: job title, company name, application date, status badge, and a "View Details" link.
3. WHEN a filter tab is clicked, THE System SHALL filter the displayed list client-side without making a new API call.
4. THE My Applications page SHALL display a summary count badge on each filter tab showing the number of applications in that status.
5. WHEN "View Details" is clicked, THE System SHALL navigate to `/applications/:id`.

---

### Requirement 13: JobSeeker App — Application Detail Page

**User Story:** As a JobSeeker, I want to view the details of a specific application, so that I can review my cover letter and current status.

#### Acceptance Criteria

1. THE JobSeeker_App Application Detail page at `/applications/:id` SHALL display: job title (linked to `/jobs/:jobId`), company name, application date, current status with a visual status timeline, and the submitted cover letter.
2. THE status timeline SHALL show all five statuses (Submitted → Reviewed → Shortlisted → Rejected/Withdrawn) as a horizontal stepper, with the current status highlighted and completed steps marked with a checkmark.
3. WHEN the application status is `Submitted`, THE System SHALL display a "Withdraw Application" button.
4. WHEN the "Withdraw Application" button is clicked, THE System SHALL show a confirmation dialog "Are you sure you want to withdraw this application?", and on confirmation call `DELETE /gateway/applications/:id`, then update the status badge to "Withdrawn" and hide the withdraw button.
5. IF the application status is `Rejected` or `Withdrawn`, THE System SHALL display a "Find Similar Jobs" button linking to `/jobs` with the job title pre-filled in the search bar.

---

### Requirement 14: JobSeeker App — My Resumes Page

**User Story:** As a JobSeeker, I want to manage multiple resumes, so that I can tailor my application to different job types.

#### Acceptance Criteria

1. THE JobSeeker_App My Resumes page at `/resumes` SHALL display all resumes fetched from `GET /gateway/resumes/my` as a grid of cards, each showing: resume title, selected template name, last updated date, and three action buttons: "Edit", "Download PDF", and "Delete" (with confirmation dialog).
2. THE My Resumes page SHALL display a "Create New Resume" button at the top right that navigates to `/resumes/new`.
3. WHEN "Download PDF" is clicked, THE System SHALL call `GET /gateway/resumes/:id/pdf` and trigger a browser file download with the filename `<resume-title>.pdf`.
4. THE My Resumes page SHALL display a "Templates" section below the resume grid showing the four available templates fetched from `GET /gateway/resumes/templates`, each displayed as a small preview card with the template name.
5. IF the user has no resumes, THE System SHALL display an EmptyState with the message "You haven't created any resumes yet" and a "Create Your First Resume" button.

---

### Requirement 15: JobSeeker App — Resume Builder Page (Create/Edit)

**User Story:** As a JobSeeker, I want to build a structured resume using a guided form, so that I can create a professional resume without design skills.

#### Acceptance Criteria

1. THE JobSeeker_App Resume Builder page at `/resumes/new` and `/resumes/:id/edit` SHALL display a two-panel layout: a form panel on the left (60% width) and a live preview panel on the right (40% width).
2. THE form panel SHALL contain the following sections as collapsible accordion panels: Basic Info (title, summary), Education, Experience, Skills, Projects, and Certifications.
3. THE Basic Info section SHALL contain: a "Resume Title" text input and a "Professional Summary" textarea (max 500 characters with character counter).
4. THE Education section SHALL allow adding multiple entries, each with: Institution name, Degree, Field of Study, Start Date (month/year picker), End Date (month/year picker or "Present" checkbox).
5. THE Experience section SHALL allow adding multiple entries, each with: Company name, Job Title, Start Date, End Date (or "Current" checkbox), and Description textarea.
6. THE Skills section SHALL allow adding multiple skill tags, each with a skill name input and a Level dropdown (Beginner, Intermediate, Expert). Skills SHALL be displayed as removable chips.
7. THE Projects section SHALL allow adding multiple entries, each with: Project Name, Description textarea, and URL input.
8. THE Certifications section SHALL allow adding multiple certification entries as free-text inputs.
9. THE Template Selector SHALL be displayed above the form as a horizontal row of four template preview thumbnails; clicking a thumbnail SHALL update the live preview panel immediately.
10. THE live preview panel SHALL re-render in real time as the user types in the form, showing a scaled-down representation of the final PDF layout using the selected template's styling.
11. WHEN the "Save Resume" button is clicked, THE System SHALL call `POST /gateway/resumes` (for new) or `PUT /gateway/resumes/:id` (for edit) and display a Toast "Resume saved successfully."
12. WHEN the user attempts to navigate away from the Resume Builder with unsaved changes, THE System SHALL display a browser confirmation dialog "You have unsaved changes. Are you sure you want to leave?"

---

### Requirement 16: JobSeeker App — My Profile Page

**User Story:** As a JobSeeker, I want to view and update my profile information, so that my account details are accurate.

#### Acceptance Criteria

1. THE JobSeeker_App My Profile page at `/profile` SHALL display the user's current profile data fetched from `GET /gateway/auth/me`: display name, email (read-only), role badge, email verification status, and account creation date.
2. THE Profile page SHALL contain an editable "Display Name" field and a "Save Changes" button that calls `PUT /gateway/auth/me` on click.
3. THE Profile page SHALL contain a "Change Password" section with a "Send Password Reset Email" button that calls `POST /gateway/auth/forgot-password` with the user's email and displays a Toast "Password reset email sent."
4. WHEN the "Save Changes" button is clicked with a valid display name, THE System SHALL call `PUT /gateway/auth/me` and display a Toast "Profile updated successfully."

---

---

## Recruiter App — Pages and UI/UX Requirements

### Requirement 17: Recruiter App — Navigation Structure

**User Story:** As a Recruiter, I want a clear navigation menu, so that I can quickly access all features available to me.

#### Acceptance Criteria

1. THE recruiter-app Sidebar SHALL contain the following navigation items in order: Dashboard (icon: home), My Job Postings (icon: briefcase), Applications (icon: users), Resume Search (icon: search), Wallet (icon: credit-card), and My Profile (icon: user).
2. THE recruiter-app SHALL use lazy-loaded route modules for each major section: `/dashboard`, `/jobs`, `/applications`, `/resumes`, `/wallet`, `/profile`.
3. THE Topbar SHALL display the Recruiter's current wallet points balance as a badge (e.g., "💎 150 pts") next to the user avatar, updated after every wallet-related action.
4. WHEN a Recruiter is not authenticated, THE recruiter-app SHALL redirect all protected routes to `/login`.

---

### Requirement 18: Recruiter App — Dashboard Page

**User Story:** As a Recruiter, I want a dashboard overview, so that I can see my hiring activity at a glance.

#### Acceptance Criteria

1. THE Recruiter_App Dashboard page at `/dashboard` SHALL display four summary stat cards: "Active Job Postings" (count of Approved jobs), "Total Applications Received" (count), "Shortlisted Candidates" (count), and "Wallet Balance" (points with a "Top Up" link).
2. THE Dashboard SHALL display a "Recent Applications" section showing the last 5 applications across all the Recruiter's jobs, each item showing: applicant name (if available, else "Anonymous"), job title, application date, and status badge.
3. THE Dashboard SHALL display a "My Job Postings" section showing the last 3 job postings as cards, each showing: job title, location, job type, moderation status badge (Pending: yellow, Approved: green, Flagged: red), and application count.
4. WHEN a job card is clicked, THE System SHALL navigate to `/jobs/:id`.
5. THE Dashboard SHALL display a "Low Balance Warning" banner when the wallet balance is below 50 points, with a "Purchase Points" call-to-action button linking to `/wallet`.

---

### Requirement 19: Recruiter App — My Job Postings Page

**User Story:** As a Recruiter, I want to manage all my job listings, so that I can attract and track candidates.

#### Acceptance Criteria

1. THE Recruiter_App My Job Postings page at `/jobs` SHALL display all jobs posted by the authenticated Recruiter fetched from `GET /gateway/jobs/company/:companyId` (or filtered by recruiterId), displayed as a table with columns: Job Title, Location, Job Type, Salary Range, Moderation Status, Applications Count, Posted Date, and Actions.
2. THE page SHALL display filter tabs at the top: All, Pending, Approved, Flagged.
3. THE Actions column SHALL contain "Edit" and "View Applications" buttons for each job row.
4. THE page SHALL display a "Post New Job" button at the top right that navigates to `/jobs/new`.
5. WHEN the Moderation Status is "Pending", THE System SHALL display a tooltip on the status badge: "Your job is awaiting admin review."
6. WHEN the Moderation Status is "Flagged", THE System SHALL display a tooltip: "Your job has been flagged by an admin and is not visible to job seekers."

---

### Requirement 20: Recruiter App — Post New Job / Edit Job Page

**User Story:** As a Recruiter, I want to create and edit job listings, so that I can attract qualified candidates.

#### Acceptance Criteria

1. THE Recruiter_App Post New Job page at `/jobs/new` and Edit Job page at `/jobs/:id/edit` SHALL display a single-column form with the following fields: Job Title (required, text input), Job Description (required, rich text area with basic formatting: bold, italic, bullet lists), Location (required, text input), Job Type (required, dropdown: FullTime, PartTime, Contract, Remote), Minimum Salary (optional, number input), Maximum Salary (optional, number input), and Company (required, text input for company name).
2. WHEN the "Post Job" button is clicked with valid data, THE System SHALL call `POST /gateway/jobs` and on success display a Toast "Job posted successfully! It is now pending admin review." and navigate to `/jobs`.
3. WHEN the "Save Changes" button is clicked on the edit form, THE System SHALL call `PUT /gateway/jobs/:id` and on success display a Toast "Job updated successfully."
4. THE form SHALL display inline validation errors for all required fields when the form is submitted with missing values.
5. WHEN the user attempts to navigate away from the form with unsaved changes, THE System SHALL display a browser confirmation dialog.

---

### Requirement 21: Recruiter App — Applications Page (All Jobs)

**User Story:** As a Recruiter, I want to see all applications across all my job postings in one place, so that I can manage my hiring pipeline efficiently.

#### Acceptance Criteria

1. THE Recruiter_App Applications page at `/applications` SHALL display a two-panel layout: a list of the Recruiter's jobs on the left panel, and the applications for the selected job on the right panel.
2. THE left panel SHALL list all the Recruiter's jobs with the job title and a count badge showing the number of applications for each job.
3. WHEN a job is selected in the left panel, THE right panel SHALL display all applications for that job, each showing: applicant name (or "Anonymous"), application date, status badge, and action buttons.
4. THE right panel SHALL display filter tabs: All, Submitted, Reviewed, Shortlisted, Rejected.
5. EACH application row in the right panel SHALL have action buttons: "View Resume" (costs 10 points, calls `GET /gateway/resumes/:resumeId/view`), "Mark as Reviewed", "Shortlist", and "Reject".
6. WHEN "View Resume" is clicked, THE System SHALL display a confirmation dialog "Viewing this resume costs 10 points. Your current balance: X pts. Continue?" and on confirmation call the resume view endpoint.
7. WHEN "Mark as Reviewed" is clicked, THE System SHALL call `PATCH /gateway/applications/:id/status` with `{ newStatus: "Reviewed" }` and update the status badge inline.
8. WHEN "Shortlist" is clicked, THE System SHALL call `PATCH /gateway/applications/:id/shortlist` and update the status badge to "Shortlisted".
9. WHEN "Reject" is clicked, THE System SHALL show a confirmation dialog and on confirmation call `PATCH /gateway/applications/:id/status` with `{ newStatus: "Rejected" }`.
10. IF the Recruiter has insufficient points to view a resume (API returns HTTP 402), THEN THE System SHALL display a Toast "Insufficient points. Please top up your wallet." with a "Top Up" link.

---

### Requirement 22: Recruiter App — Application Detail / Resume View Page

**User Story:** As a Recruiter, I want to view a candidate's full resume and application details, so that I can make an informed hiring decision.

#### Acceptance Criteria

1. THE Recruiter_App Application Detail page at `/applications/:id` SHALL display: applicant's display name, application date, status badge, cover letter (if provided), and the full resume content (after points deduction).
2. THE resume content SHALL be displayed in a structured format matching the resume's template styling, showing all sections: Summary, Education, Experience, Skills, Projects, and Certifications.
3. THE page SHALL display action buttons at the top: "Shortlist", "Reject", and "Unlock Contact" (costs 20 points).
4. WHEN "Unlock Contact" is clicked, THE System SHALL display a confirmation dialog "Unlocking contact details costs 20 points. Continue?" and on confirmation call `POST /gateway/payments/wallet/unlock-contact` with the applicant's userId.
5. WHEN contact details are unlocked, THE System SHALL display the applicant's email address in a highlighted info box.
6. THE page SHALL display a Breadcrumb: "Applications > [Job Title] > [Applicant Name]".

---

### Requirement 23: Recruiter App — Wallet Page

**User Story:** As a Recruiter, I want to manage my points wallet, so that I can purchase points and track my spending.

#### Acceptance Criteria

1. THE Recruiter_App Wallet page at `/wallet` SHALL display the current points balance in a large, prominent card at the top, with a "Purchase Points" button.
2. THE Wallet page SHALL display a "Purchase Points" section with predefined point packages displayed as selectable cards: 100 pts (₹99), 500 pts (₹449), 1000 pts (₹799), and a custom amount input.
3. WHEN a package card is selected and "Proceed to Payment" is clicked, THE System SHALL call `POST /gateway/payments/wallet/purchase` with the selected amount, receive the Razorpay `orderId`, and open the Razorpay payment modal using the Razorpay JavaScript SDK.
4. WHEN the Razorpay payment is completed successfully, THE System SHALL display a Toast "Payment successful! Points have been added to your wallet." and refresh the wallet balance.
5. THE Wallet page SHALL display a "Transaction History" section below the purchase section, showing a paginated table fetched from `GET /gateway/payments/wallet/transactions` with columns: Date, Type (Credit/Debit), Points, Description, and Balance After.
6. THE transaction type SHALL be color-coded: Credit entries in green, Debit entries in red.
7. THE Wallet page SHALL display a "Points Usage Guide" info box explaining: "Resume View: 10 pts | Contact Unlock: 20 pts".

---

### Requirement 24: Recruiter App — My Profile Page

**User Story:** As a Recruiter, I want to view and update my profile, so that my account details are accurate.

#### Acceptance Criteria

1. THE Recruiter_App My Profile page at `/profile` SHALL display the same profile fields as the JobSeeker profile page: display name (editable), email (read-only), role badge, and account creation date.
2. THE Profile page SHALL contain a "Save Changes" button that calls `PUT /gateway/auth/me` and a "Change Password" section identical to the JobSeeker profile page.
3. WHEN the "Save Changes" button is clicked with a valid display name, THE System SHALL call `PUT /gateway/auth/me` and display a Toast "Profile updated successfully."

---

---

## Admin App — Pages and UI/UX Requirements

### Requirement 25: Admin App — Navigation Structure

**User Story:** As an Admin, I want a clear navigation menu, so that I can quickly access all platform management features.

#### Acceptance Criteria

1. THE admin-app Sidebar SHALL contain the following navigation items in order: Dashboard (icon: home), User Management (icon: users), Job Moderation (icon: shield-check), Audit Logs (icon: clipboard-list), Reports (icon: chart-bar), and My Profile (icon: user).
2. THE admin-app SHALL use lazy-loaded route modules for each major section: `/dashboard`, `/users`, `/jobs`, `/audit-logs`, `/reports`, `/profile`.
3. THE Topbar SHALL display a notification badge on the "Job Moderation" sidebar item showing the count of pending jobs awaiting moderation, fetched on app load.
4. WHEN an Admin is not authenticated, THE admin-app SHALL redirect all protected routes to `/login`.
5. THE admin-app SHALL NOT expose a `/register` route; the registration page SHALL be absent from the admin app entirely.

---

### Requirement 26: Admin App — Dashboard Page

**User Story:** As an Admin, I want a platform overview dashboard, so that I can monitor the health and activity of the job portal.

#### Acceptance Criteria

1. THE Admin_App Dashboard page at `/dashboard` SHALL display six summary stat cards: "Total Users" (count), "Total Jobs" (count), "Pending Moderation" (count with link to `/jobs`), "Total Applications" (count), "Total Revenue" (formatted currency), and "Active Recruiters" (count).
2. THE Dashboard SHALL display a "Pending Moderation Queue" section showing the first 5 jobs awaiting moderation, each as a card with: job title, company name, posted by (recruiter name), posted date, and "Approve" / "Flag" quick-action buttons.
3. WHEN "Approve" is clicked on a moderation card, THE System SHALL call `POST /gateway/admin/jobs/:id/approve` and remove the card from the list with a success Toast "Job approved."
4. WHEN "Flag" is clicked on a moderation card, THE System SHALL call `POST /gateway/admin/jobs/:id/flag` and remove the card from the list with a warning Toast "Job flagged."
5. THE Dashboard SHALL display a "Recent Audit Activity" section showing the last 5 audit log entries as a timeline, each showing: action type, target (user/job), admin name, and timestamp.
6. THE Dashboard SHALL display a "Revenue Overview" chart (line chart) showing daily revenue for the last 30 days, fetched from `GET /gateway/admin/reports/revenue`.

---

### Requirement 27: Admin App — User Management Page

**User Story:** As an Admin, I want to view and manage all user accounts, so that I can maintain platform integrity.

#### Acceptance Criteria

1. THE Admin_App User Management page at `/users` SHALL display a paginated table of all users fetched from `GET /gateway/admin/users`, with columns: Avatar/Initials, Display Name, Email, Role badge, Email Verified status (checkmark or X), Account Status (Active/Deleted), Created Date, and Actions.
2. THE page SHALL display a search input at the top that filters the user list by name or email (client-side filtering on the current page).
3. THE page SHALL display role filter tabs: All, JobSeeker, Recruiter, Admin.
4. THE Actions column SHALL contain a "Change Role" dropdown button and a "Delete User" button (with confirmation dialog) for each user row.
5. WHEN "Change Role" is clicked, THE System SHALL display a dropdown with role options (JobSeeker, Recruiter, Admin) and on selection call `PUT /gateway/admin/users/:id/role` with the new role, then update the role badge inline.
6. WHEN "Delete User" is clicked, THE System SHALL display a confirmation dialog "Are you sure you want to delete this user? This action cannot be undone." and on confirmation call `DELETE /gateway/admin/users/:id`, then mark the row as deleted (grayed out with a "Deleted" badge).
7. THE table SHALL support pagination with 20 users per page, showing "Showing X–Y of Z users" and Previous/Next buttons.
8. IF `PUT /gateway/admin/users/:id/role` returns HTTP 400, THEN THE System SHALL display a Toast "Invalid role value."

---

### Requirement 28: Admin App — Job Moderation Page

**User Story:** As an Admin, I want to review and moderate all job listings, so that only appropriate content is visible to job seekers.

#### Acceptance Criteria

1. THE Admin_App Job Moderation page at `/jobs` SHALL display a paginated table of all jobs fetched from `GET /gateway/admin/jobs/moderation-queue` (Pending jobs), with columns: Job Title, Company, Posted By (recruiter name), Location, Job Type, Posted Date, and Actions.
2. THE page SHALL display status filter tabs at the top: Pending (default), Approved, Flagged — switching tabs SHALL update the displayed list.
3. THE Actions column SHALL contain "View Details", "Approve", and "Flag" buttons for each job row.
4. WHEN "View Details" is clicked, THE System SHALL open a side drawer panel showing the full job description, company info, and recruiter details without navigating away from the page.
5. WHEN "Approve" is clicked, THE System SHALL call `POST /gateway/admin/jobs/:id/approve` and move the row to the "Approved" tab with a success Toast.
6. WHEN "Flag" is clicked, THE System SHALL display a "Reason for flagging" textarea dialog, and on confirmation call `POST /gateway/admin/jobs/:id/flag` and move the row to the "Flagged" tab with a warning Toast.
7. THE Pending tab SHALL display a count badge showing the number of jobs awaiting review.
8. THE page SHALL display a "Last reviewed" timestamp for each job that has been actioned.

---

### Requirement 29: Admin App — Audit Logs Page

**User Story:** As an Admin, I want to view a complete audit trail of all administrative actions, so that I have full accountability and traceability.

#### Acceptance Criteria

1. THE Admin_App Audit Logs page at `/audit-logs` SHALL display a paginated table of all audit log entries fetched from `GET /gateway/admin/audit-logs`, with columns: Timestamp, Admin (name/email), Action, Target Type (User/Job), Target ID (truncated with copy button), and Details.
2. THE page SHALL display filter controls: a date range picker (From / To), an Action Type dropdown (All, UpdateUserRole, DeleteUser, ApproveJob, FlagJob), and a Target Type dropdown (All, User, Job).
3. WHEN filters are changed, THE System SHALL re-fetch the audit logs with the updated filter parameters.
4. THE Details column SHALL display a "View" button that opens a modal showing the full JSON snapshot of the audit log entry's `details` field, formatted with syntax highlighting.
5. THE table SHALL support pagination with 25 entries per page.
6. THE Timestamp column SHALL display dates in the format "DD MMM YYYY, HH:mm" in the user's local timezone.

---

### Requirement 30: Admin App — Reports Page

**User Story:** As an Admin, I want to view revenue and transaction reports, so that I can monitor the financial health of the platform.

#### Acceptance Criteria

1. THE Admin_App Reports page at `/reports` SHALL display two sections: "Revenue Overview" and "Transaction History".
2. THE Revenue Overview section SHALL display a line chart showing daily revenue (in INR) for a selectable time period (Last 7 days, Last 30 days, Last 90 days), fetched from `GET /gateway/admin/reports/revenue`.
3. THE Revenue Overview section SHALL display three summary cards above the chart: "Total Revenue (Period)", "Average Daily Revenue", and "Peak Revenue Day".
4. THE Transaction History section SHALL display a paginated table fetched from `GET /gateway/admin/reports/transactions` with columns: Date, Recruiter Name, Transaction Type (Credit/Debit), Points, Amount (INR, for credits), and Description.
5. THE Transaction History table SHALL support filtering by Transaction Type (All, Credit, Debit) and a date range picker.
6. THE page SHALL display an "Export CSV" button above the Transaction History table that downloads the current filtered data as a CSV file (client-side generation).
7. WHEN the time period selector is changed in the Revenue Overview, THE System SHALL re-fetch the revenue data and animate the chart transition.

---

### Requirement 31: Admin App — My Profile Page

**User Story:** As an Admin, I want to view my profile, so that I can verify my account details.

#### Acceptance Criteria

1. THE Admin_App My Profile page at `/profile` SHALL display the Admin's profile data fetched from `GET /gateway/auth/me`: display name (editable), email (read-only), role badge (Admin), and account creation date.
2. THE Profile page SHALL contain a "Save Changes" button that calls `PUT /gateway/auth/me` and a "Change Password" section with a "Send Password Reset Email" button.
3. WHEN the "Save Changes" button is clicked with a valid display name, THE System SHALL call `PUT /gateway/auth/me` and display a Toast "Profile updated successfully."

---

## Cross-Cutting UI/UX Requirements

### Requirement 32: Error Handling and API Error Display

**User Story:** As a user, I want clear error messages when something goes wrong, so that I understand what happened and what to do next.

#### Acceptance Criteria

1. WHEN any API call returns HTTP 500, THE System SHALL display a Toast with the message "Something went wrong. Please try again later."
2. WHEN any API call returns HTTP 403, THE System SHALL display a Toast with the message "You do not have permission to perform this action."
3. WHEN any API call returns HTTP 404, THE System SHALL display a Toast with the message "The requested resource was not found."
4. WHEN the browser loses network connectivity, THE System SHALL display a persistent banner at the top of the page: "You are offline. Some features may not be available."
5. WHEN network connectivity is restored, THE System SHALL hide the offline banner and display a Toast "Connection restored."
6. THE HttpInterceptor SHALL extract the `error` field from the `ResponseEnvelope` response body and use it as the Toast message when available, falling back to the generic messages above.

---

### Requirement 33: Form Validation UX

**User Story:** As a user filling out any form, I want immediate feedback on validation errors, so that I can correct mistakes before submitting.

#### Acceptance Criteria

1. THE System SHALL display inline validation error messages below each form field when the field loses focus (on blur) and the value is invalid.
2. THE System SHALL highlight invalid form fields with a red border and display a red error message text below the field.
3. THE System SHALL display a green border on form fields that have been successfully validated.
4. WHEN a form is submitted with validation errors, THE System SHALL scroll to and focus the first invalid field.
5. THE System SHALL disable the submit button on all forms while an API call is in progress to prevent duplicate submissions.

---

### Requirement 34: Accessibility Requirements

**User Story:** As a user with accessibility needs, I want the app to be navigable with a keyboard and compatible with screen readers, so that I can use the platform effectively.

#### Acceptance Criteria

1. THE System SHALL ensure all interactive elements (buttons, links, inputs, dropdowns) are focusable and operable via keyboard (Tab, Enter, Space, Escape keys).
2. THE System SHALL provide `aria-label` attributes on all icon-only buttons.
3. THE System SHALL ensure all form inputs have associated `<label>` elements or `aria-label` attributes.
4. THE System SHALL ensure color is not the only means of conveying information (e.g., status badges SHALL include text labels in addition to color).
5. THE System SHALL maintain a minimum color contrast ratio of 4.5:1 for all text elements against their backgrounds.

---

### Requirement 35: State Management and Data Persistence

**User Story:** As a developer, I want a consistent state management approach, so that the app behaves predictably and data is not lost on page refresh.

#### Acceptance Criteria

1. THE System SHALL use Angular Signals for local component state and Angular's built-in `inject(HttpClient)` pattern for API calls, without a third-party state management library.
2. THE System SHALL store the JWT access token and refresh token in `localStorage` under the keys `access_token` and `refresh_token` respectively.
3. THE System SHALL store the decoded user profile (id, email, role, displayName) in a `signal<UserProfile | null>` within the AuthService, initialized from the stored JWT on app startup.
4. WHEN the app is loaded and a valid `access_token` exists in `localStorage`, THE AuthService SHALL decode the JWT, populate the user profile signal, and allow navigation to protected routes without requiring a new login.
5. THE System SHALL use Angular's `Router` with `canActivate` guards (AuthGuard, RoleGuard) on all protected routes.
