# Design Document: Job Portal Frontend

## Overview

Three standalone Angular 17+ applications — Admin App (port 4200), JobSeeker App (port 4201), and Recruiter App (port 4202) — sharing a common `shared` library within a single Angular workspace (`job-portal-client`). All apps communicate exclusively through the API Gateway at `http://localhost:5000/gateway/`. The design language is inspired by Wellfound, using a deep maroon accent (`#3D0C11`), off-white card surfaces (`#F5F5F0`), and the Inter typeface throughout.

The Admin and Recruiter apps use a fixed left sidebar + topbar shell. The JobSeeker app uses a top navigation bar with no sidebar. All three apps use Tailwind CSS with a custom color palette, Angular Signals for state, and no third-party component libraries.

---

## Architecture

```mermaid
graph TD
    WS[Angular Workspace: job-portal-client]
    WS --> AA[admin-app :4200]
    WS --> JA[jobseeker-app :4201]
    WS --> RA[recruiter-app :4202]
    WS --> SL[shared library]

    AA --> SL
    JA --> SL
    RA --> SL

    SL --> AUTH[AuthService]
    SL --> INT[HttpInterceptor]
    SL --> MODELS[Models & Interfaces]
    SL --> GUARDS[AuthGuard / RoleGuard]

    AA --> GW[API Gateway :5000/gateway]
    JA --> GW
    RA --> GW
```


## Tailwind Custom Configuration

```js
// tailwind.config.js (shared across all apps)
module.exports = {
  theme: {
    extend: {
      colors: {
        primary:    '#3D0C11',
        'primary-hover': '#5C1A22',
        bg:         '#FFFFFF',
        'bg-secondary': '#F5F5F0',
        'text-primary':  '#1A1A1A',
        'text-secondary': '#6B6B6B',
        'text-muted':    '#9B9B9B',
        border:     '#E5E5E5',
        success:    '#16A34A',
        warning:    '#D97706',
        error:      '#DC2626',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
}
```

Status badge color map (used as Tailwind utility classes):

| Status      | Background  | Text        |
|-------------|-------------|-------------|
| Approved / Active / Shortlisted | `#DCFCE7` | `#16A34A` |
| Pending / Reviewed  | `#FEF3C7` | `#D97706` |
| Flagged / Rejected  | `#FEE2E2` | `#DC2626` |
| Withdrawn / Draft   | `#F3F4F6` | `#6B7280` |
| Submitted           | `#DBEAFE` | `#1D4ED8` |

---

## Shared Library (`shared`)

### Models & Interfaces

```typescript
// shared/src/lib/models/user.model.ts
export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: 'Admin' | 'JobSeeker' | 'Recruiter';
  emailVerified: boolean;
  createdAt: string;
}

// shared/src/lib/models/job.model.ts
export interface Job {
  id: string;
  title: string;
  description: string;
  location: string;
  jobType: 'FullTime' | 'PartTime' | 'Contract' | 'Remote';
  minSalary?: number;
  maxSalary?: number;
  companyName: string;
  recruiterId: string;
  moderationStatus: 'Pending' | 'Approved' | 'Flagged';
  createdAt: string;
  applicationCount?: number;
}

// shared/src/lib/models/application.model.ts
export interface Application {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  applicantId: string;
  applicantName?: string;
  coverLetter?: string;
  status: 'Submitted' | 'Reviewed' | 'Shortlisted' | 'Rejected' | 'Withdrawn';
  createdAt: string;
  resumeId?: string;
}

// shared/src/lib/models/resume.model.ts
export interface Resume {
  id: string;
  title: string;
  template: 'Classic' | 'Modern' | 'Minimal' | 'Creative';
  summary?: string;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: SkillEntry[];
  projects: ProjectEntry[];
  certifications: string[];
  updatedAt: string;
}

export interface EducationEntry {
  institution: string; degree: string; field: string;
  startDate: string; endDate?: string; current: boolean;
}
export interface ExperienceEntry {
  company: string; title: string; description: string;
  startDate: string; endDate?: string; current: boolean;
}
export interface SkillEntry { name: string; level: 'Beginner' | 'Intermediate' | 'Expert'; }
export interface ProjectEntry { name: string; description: string; url?: string; }
```

### AuthService

```typescript
// shared/src/lib/services/auth.service.ts
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  currentUser = signal<UserProfile | null>(null);

  constructor() {
    // On startup: decode stored JWT and populate signal
    const token = localStorage.getItem('access_token');
    if (token) {
      const decoded = this.decodeJwt(token);
      if (decoded && decoded.exp * 1000 > Date.now()) {
        this.currentUser.set(decoded as UserProfile);
      }
    }
  }

  login(email: string, password: string): Observable<void> { /* POST /gateway/auth/login */ }
  register(payload: RegisterRequest): Observable<void> { /* POST /gateway/auth/register */ }
  logout(): Observable<void> { /* POST /gateway/auth/logout, clear localStorage */ }
  refreshToken(): Observable<void> { /* POST /gateway/auth/refresh-token */ }
  forgotPassword(email: string): Observable<void> { /* POST /gateway/auth/forgot-password */ }
  resetPassword(token: string, password: string): Observable<void> { /* POST /gateway/auth/reset-password */ }
  verifyEmail(token: string): Observable<void> { /* GET /gateway/auth/verify-email?token= */ }
  getMe(): Observable<UserProfile> { /* GET /gateway/auth/me */ }
  updateMe(displayName: string): Observable<UserProfile> { /* PUT /gateway/auth/me */ }
}
```

### HTTP Interceptor

```typescript
// shared/src/lib/interceptors/auth.interceptor.ts
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('access_token');
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        // attempt refresh, retry, or redirect to /login
      }
      return throwError(() => err);
    })
  );
};
```

### Route Guards

```typescript
// AuthGuard: redirects to /login if no valid token
export const authGuard: CanActivateFn = () => {
  const token = localStorage.getItem('access_token');
  return token ? true : inject(Router).createUrlTree(['/login']);
};

// RoleGuard: redirects to /unauthorized if role mismatch
export const roleGuard = (requiredRole: string): CanActivateFn => () => {
  const auth = inject(AuthService);
  const user = auth.currentUser();
  return user?.role === requiredRole
    ? true
    : inject(Router).createUrlTree(['/unauthorized']);
};
```

### ToastService

```typescript
// shared/src/lib/services/toast.service.ts
export interface Toast { id: string; type: 'success' | 'error' | 'info'; message: string; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  toasts = signal<Toast[]>([]);
  show(type: Toast['type'], message: string): void { /* add toast, auto-remove after 5s */ }
  dismiss(id: string): void { /* remove by id */ }
}
```

---

## Shared Components

### Toast Notification

Position: `fixed top-4 right-4 z-50 flex flex-col gap-2`

Each toast: `flex items-start gap-3 bg-white rounded-lg shadow-lg border-l-4 p-4 min-w-[320px] max-w-[400px]`

- Success: `border-l-success` + green checkmark icon
- Error: `border-l-error` + red X icon
- Info: `border-l-blue-500` + blue info icon

Auto-dismiss after 5 seconds. Manual close button (`×`) top-right of each toast.

Animation: slide in from right (`translate-x-full → translate-x-0`), fade out on dismiss.

### Confirmation Dialog

```
Overlay: fixed inset-0 bg-black/40 z-50 flex items-center justify-center
Card: bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full mx-4
Title: text-lg font-bold text-text-primary mb-2
Message: text-sm text-text-secondary mb-6
Buttons: flex justify-end gap-3
  Cancel: border border-border rounded px-4 py-2 text-sm hover:bg-bg-secondary
  Confirm: bg-primary text-white rounded px-4 py-2 text-sm hover:bg-primary-hover
  Destructive Confirm: bg-error text-white rounded px-4 py-2 text-sm
```

### Empty State

```
Container: flex flex-col items-center justify-center py-16 text-center
Icon: w-16 h-16 text-text-muted mb-4
Heading: text-lg font-semibold text-text-primary mb-2
Description: text-sm text-text-secondary mb-6 max-w-sm
CTA Button: bg-primary text-white rounded px-5 py-2.5 text-sm hover:bg-primary-hover
```

### Skeleton Loader

Gray animated shimmer blocks (`animate-pulse bg-gray-200 rounded`) matching the shape of the content. Used on all list/table pages during initial load.

### Status Badge

```
Base: inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
```

Applied color classes per status (see color map above). Always includes text label.

### Breadcrumb

```
nav aria-label="breadcrumb": flex items-center gap-1.5 text-sm text-text-secondary mb-6
Separator: / (muted)
Current page: text-text-primary font-medium
Links: hover:text-primary hover:underline
```

### Stat Card

```
Card: bg-white border border-border rounded-lg p-6 shadow-sm
Label: text-[10px] font-semibold uppercase tracking-widest text-text-muted mb-1
Value: text-4xl font-bold text-text-primary
Trend: text-xs font-medium (green for positive, red for negative)
```

---


---

## Shared Auth Pages (All Apps)

### Login Page (`/login`)

Layout: full-screen centered, `min-h-screen bg-bg-secondary flex items-center justify-center`

Card: `bg-white rounded-xl shadow-md p-8 w-full max-w-[440px]`

Structure (top to bottom):
1. App logo (SVG, 40px) + app name bold 20px
2. Role tagline: `text-sm text-text-secondary mt-1 mb-8` — "Platform Administration" / "Find Your Next Opportunity" / "Hire Top Talent"
3. Email input: label "Email address", `type="email"`, full-width, `border border-border rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary`
4. Password input: label "Password", `type="password"` with show/hide toggle button (eye icon, `absolute right-3 top-1/2 -translate-y-1/2`)
5. Row: "Remember me" checkbox (left) + "Forgot password?" link (right, `text-primary text-sm hover:underline`)
6. "Sign In" button: `w-full bg-primary text-white rounded-lg py-2.5 font-semibold hover:bg-primary-hover disabled:opacity-50` — shows inline spinner when loading
7. Register link (JobSeeker/Recruiter only): `text-sm text-center text-text-secondary mt-4` — "Don't have an account? Sign up"

Validation: inline error below each field, `text-xs text-error mt-1`

Error toasts:
- HTTP 401 → "Invalid email or password."
- HTTP 423 → "Account locked. Please try again later."
- HTTP 403 → "Please verify your email before logging in."

### Register Page (`/register`) — JobSeeker & Recruiter only

Same card layout as Login.

Fields (top to bottom):
1. Full Name input
2. Email input
3. Password input + strength indicator bar below:
   - 4 segments, `h-1 rounded-full`, fills left-to-right
   - Segment colors: 1 = red, 2 = orange, 3 = yellow, 4 = green
   - Criteria: 8+ chars, uppercase, number, special char
4. Confirm Password input
5. "Create Account" button (same style as Sign In)
6. "Already have an account? Sign in" link

Error toasts:
- HTTP 409 → "An account with this email already exists."

### Forgot Password (`/forgot-password`)

Card: same container. Email input + "Send Reset Link" button. On submit (any response): show inline success message "If an account exists for this email, a reset link has been sent." in a green info box.

### Reset Password (`/reset-password`)

Card: New Password input + Confirm Password input + "Reset Password" button.
- Success → redirect to `/login` + Toast "Password reset successfully."
- HTTP 400 → Toast "This reset link is invalid or has expired."

### Email Verification Sent (`/verify-email-sent`)

Card: envelope icon (48px, `text-primary`), heading "Check your inbox", body text "We've sent a verification link to your email address.", "Resend Email" outlined button.

### Email Verification (`/verify-email`)

On load: auto-calls `GET /gateway/auth/verify-email?token=<token>`.
- Success: green checkmark icon, "Email verified successfully!", "Go to Login" button.
- Failure: red X icon, "This verification link is invalid or has expired.", "Resend Verification Email" button.

### 404 Not Found

Centered: large "404" in `text-8xl font-bold text-border`, "Page not found" heading, description, "Go Home" button → `/dashboard`.

### Unauthorized (`/unauthorized`)

Centered: lock icon (48px, `text-text-muted`), "Access Denied" heading, "You don't have permission to view this page.", "Go Back" button.

---


---

## Admin App (port 4200)

### Global Shell

```
Root layout: flex h-screen overflow-hidden bg-bg
├── Sidebar: w-[220px] flex-shrink-0 bg-white border-r border-border flex flex-col
│   ├── Logo area: px-5 py-5 border-b border-border
│   │   ├── "Job Portal" — text-base font-bold text-text-primary
│   │   └── "GOVERNANCE PORTAL" — text-[10px] tracking-widest text-text-muted uppercase mt-0.5
│   ├── Nav list: flex-1 overflow-y-auto py-4 px-3 space-y-0.5
│   │   └── Nav item: flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-text-secondary
│   │       Active: border-l-[3px] border-primary bg-primary/5 text-text-primary font-semibold pl-[9px]
│   │       Hover: bg-bg-secondary text-text-primary
│   │       Icon: w-4 h-4 (Lucide icons)
│   └── User area: px-4 py-4 border-t border-border
│       ├── Avatar circle: w-8 h-8 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center
│       ├── Name: text-sm font-medium text-text-primary
│       ├── Role: text-xs text-text-muted "Super Admin"
│       └── Green dot: w-2 h-2 rounded-full bg-success inline-block
└── Main area: flex-1 flex flex-col overflow-hidden
    ├── Topbar: h-14 bg-white border-b border-border flex items-center px-6 gap-4
    │   ├── Search: flex-1 bg-bg-secondary rounded-lg px-3 py-2 text-sm placeholder:text-text-muted
    │   ├── Icons: notification bell, settings gear, help circle (w-5 h-5 text-text-secondary, hover:text-text-primary)
    │   └── "GOVERNANCE" label: text-[10px] tracking-widest text-text-muted uppercase
    └── Content: flex-1 overflow-y-auto p-8 bg-bg
```

Admin sidebar nav items (icon, label, route):
- `LayoutDashboard` Dashboard `/dashboard`
- `Users` User Management `/users`
- `ShieldCheck` Job Moderation `/jobs` (with pending count badge)
- `ClipboardList` Audit Logs `/audit-logs`
- `BarChart2` Reports `/reports`
- `User` My Profile `/profile`

---

### Admin Dashboard (`/dashboard`)

Page title: `text-3xl font-bold text-text-primary` "System Overview"
Subtitle: `text-sm text-text-secondary mt-1` "Live snapshots from the last 24 hours."
Top-right: "DOWNLOAD REPORT ↓" — `text-xs font-semibold text-primary hover:underline uppercase tracking-wide`

#### Stat Cards Row (3 cards, `grid grid-cols-3 gap-6 mt-8`)

Card 1 — ACTIVE USERS:
```
Label: "ACTIVE USERS" (10px caps tracking-widest text-muted)
Value: "12,482" (text-4xl font-bold)
Trend badge: "+4.2%" — bg-green-100 text-success text-xs px-2 py-0.5 rounded-full
Progress bar: h-1 bg-border rounded-full mt-3; filled portion bg-primary w-[72%]
```

Card 2 — PENDING JOBS:
```
Label: "PENDING JOBS"
Value: "86" (text-4xl font-bold text-error)
Badge: "URGENT" — bg-red-100 text-error text-[10px] font-bold px-2 py-0.5 rounded uppercase
Subtitle: "text-xs text-text-muted mt-2" "Estimated review time: ~4 hours"
```

Card 3 — REVENUE TO DATE:
```
Label: "REVENUE TO DATE"
Value: "$142.8k" (text-4xl font-bold)
Sub-label: "MONTHLY TARGET" (10px caps text-muted mt-2)
Two mini progress bars stacked (h-1.5 rounded-full bg-border):
  - "This Month" filled 68% bg-primary
  - "Last Month" filled 82% bg-text-muted
```

#### Two-column layout below stats (`grid grid-cols-[1fr_360px] gap-6 mt-8`)

**Left: Job Moderation Queue**

Section header: `flex items-center justify-between mb-4`
- "Job Moderation Queue" — `text-base font-semibold text-text-primary`
- "12 FLAGGED" badge — `bg-red-100 text-error text-[10px] font-bold px-2.5 py-1 rounded-full uppercase`

Table: `w-full border border-border rounded-lg overflow-hidden`

Table header row: `bg-bg-secondary text-[10px] font-semibold uppercase tracking-widest text-text-muted px-4 py-3`
Columns: COMPANY & ROLE | FLAG REASON | ACTIONS

Each data row: `flex items-center px-4 py-3.5 border-b border-border last:border-0 hover:bg-bg-secondary`
- Company avatar: `w-9 h-9 rounded-lg flex items-center justify-center text-white text-sm font-bold mr-3` (background color derived from company name hash — e.g., `bg-blue-500`, `bg-purple-500`, `bg-orange-500`)
- Company name: `text-sm font-semibold text-text-primary`
- Role title: `text-xs text-text-secondary`
- Flag reason chip: `border border-border rounded px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-text-secondary`
- "Reject" button: `border border-border rounded px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-bg-secondary`
- "Approve" button: `bg-primary text-white rounded px-3 py-1.5 text-xs font-medium hover:bg-primary-hover ml-2`

Footer: `text-center py-3 border-t border-border`
- "VIEW ALL PENDING LISTINGS" — `text-xs font-semibold text-primary hover:underline uppercase tracking-wide`

**Right column (flex flex-col gap-6)**

Revenue Chart Card:
```
bg-primary rounded-xl p-6 text-white
Label: "REVENUE REPORTING" — text-[10px] tracking-widest uppercase text-white/60 mb-4
Chart: bar chart (Chart.js), bars in white/40 opacity, active bar white, height 120px
Bottom row:
  "Current Month" — text-xs text-white/60
  "$28,402" — text-2xl font-bold text-white
  Trend arrow: ↑ text-xs text-green-300 "12.4%"
```

Recent Audit Logs:
```
Section title: "Recent Audit Logs" text-base font-semibold mb-3
List of 3 items, each: flex items-start gap-3 py-3 border-b border-border last:border-0
  Icon circle: w-8 h-8 rounded-full bg-bg-secondary flex items-center justify-center
    (ShieldAlert / Edit / LogOut icons, w-4 h-4 text-text-secondary)
  Content:
    Action title: text-sm font-semibold text-text-primary
    Meta: text-xs text-text-muted "Admin Name • 2 hours ago"
```

---

### Admin User Management (`/users`)

Page title: "User Management" `text-3xl font-bold`

Controls row: `flex items-center gap-4 mt-6 mb-4`
- Search input: `flex-1 max-w-sm bg-bg-secondary border border-border rounded-lg px-3 py-2 text-sm`
- Role filter tabs: `flex gap-1 bg-bg-secondary rounded-lg p-1`
  - Tab: `px-3 py-1.5 text-sm rounded-md`
  - Active tab: `bg-white shadow-sm font-semibold text-text-primary`
  - Inactive: `text-text-secondary hover:text-text-primary`
  - Options: All | JobSeeker | Recruiter | Admin

Table: `w-full border border-border rounded-xl overflow-hidden mt-2`

Header: `bg-bg-secondary text-[10px] font-semibold uppercase tracking-widest text-text-muted`
Columns: Avatar | Display Name | Email | Role | Verified | Status | Created | Actions

Row: `border-b border-border hover:bg-bg-secondary/50 transition-colors`
- Avatar: `w-8 h-8 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center` (initials)
- Display Name: `text-sm font-medium text-text-primary`
- Email: `text-sm text-text-secondary`
- Role badge: status badge component
- Verified: `✓` in green or `✗` in red, `text-sm font-bold`
- Status: "Active" (green badge) or "Deleted" (gray badge)
- Created: `text-sm text-text-secondary` formatted date
- Actions:
  - "Change Role" dropdown: `border border-border rounded px-3 py-1.5 text-xs flex items-center gap-1 hover:bg-bg-secondary`
  - "Delete" icon button: `w-8 h-8 rounded flex items-center justify-center text-text-muted hover:bg-red-50 hover:text-error`

Deleted rows: `opacity-50 pointer-events-none`

Pagination: `flex items-center justify-between mt-4 text-sm text-text-secondary`
- "Showing 1–20 of 847 users"
- Previous / Next buttons: `border border-border rounded px-3 py-1.5 text-sm hover:bg-bg-secondary disabled:opacity-40`

---

### Admin Job Moderation (`/jobs`)

Page title: "Job Moderation" `text-3xl font-bold`

Filter tabs (same style as Users page): Pending (default, with count badge) | Approved | Flagged

Table columns: Job Title | Company | Posted By | Location | Job Type | Posted Date | Actions

Actions per row:
- "View Details" → opens right side drawer
- "Approve" → `text-success border border-success rounded px-3 py-1.5 text-xs hover:bg-green-50`
- "Flag" → `text-error border border-error rounded px-3 py-1.5 text-xs hover:bg-red-50`

**Side Drawer** (slides in from right):
```
Overlay: fixed inset-0 bg-black/20 z-40
Drawer: fixed right-0 top-0 h-full w-[480px] bg-white shadow-2xl z-50 flex flex-col
  Header: px-6 py-4 border-b border-border flex items-center justify-between
    Title: "Job Details" text-lg font-semibold
    Close button: X icon
  Action bar: px-6 py-3 border-b border-border flex gap-3
    "Approve" button (filled primary) + "Flag" button (outlined error)
  Content: flex-1 overflow-y-auto px-6 py-4
    Job title: text-xl font-bold mb-1
    Company + recruiter: text-sm text-text-secondary mb-4
    Section labels: text-[10px] uppercase tracking-widest text-text-muted mb-1
    Description: text-sm text-text-primary leading-relaxed (rendered HTML)
    Location / Type / Salary: flex gap-4 text-sm text-text-secondary mt-4
```

**Flag Dialog** (modal):
```
Title: "Flag this job listing"
Textarea: "Reason for flagging" placeholder, 4 rows, border border-border rounded-lg p-3 text-sm w-full
Buttons: Cancel (outlined) + "Confirm Flag" (bg-error text-white)
```

---

### Admin Audit Logs (`/audit-logs`)

Page title: "Audit Trail" `text-3xl font-bold`

Filter bar: `flex items-center gap-4 mt-6 mb-4 flex-wrap`
- Date range: "From" date input + "To" date input (`border border-border rounded-lg px-3 py-2 text-sm`)
- Action Type dropdown: All | UpdateUserRole | DeleteUser | ApproveJob | FlagJob
- Target Type dropdown: All | User | Job

Table columns: Timestamp | Admin | Action | Target Type | Target ID | Details

- Timestamp: `text-sm text-text-secondary` "27 Mar 2025, 14:32"
- Admin: `text-sm font-medium text-text-primary`
- Action: `text-sm font-semibold text-text-primary`
- Target Type badge: status badge (User = blue, Job = amber)
- Target ID: `font-mono text-xs text-text-secondary` truncated to 8 chars + `...` + copy icon button
- Details: "View" button → opens modal

**Details Modal**:
```
Title: "Audit Log Details"
Content: pre-formatted JSON with syntax highlighting
  bg-gray-900 text-green-400 font-mono text-xs p-4 rounded-lg overflow-auto max-h-[400px]
Close button
```

Pagination: 25 per page, same style as Users page.

---

### Admin Reports (`/reports`)

Page title: "Revenue & Transactions" `text-3xl font-bold`

Time period selector: `flex gap-1 bg-bg-secondary rounded-lg p-1 w-fit mt-6`
- "Last 7 days" | "Last 30 days" | "Last 90 days" (pill tabs, same style as filter tabs)

Summary cards row (`grid grid-cols-3 gap-6 mt-6`):
- "TOTAL REVENUE (PERIOD)" — large INR value
- "AVG DAILY REVENUE" — INR value
- "PEAK REVENUE DAY" — date + INR value

Revenue Chart Card: `bg-white border border-border rounded-xl p-6 mt-6`
- Title: "Revenue Overview" `text-base font-semibold mb-4`
- Chart.js line chart, `height: 280px`
  - X-axis: dates, `text-xs text-text-muted`
  - Y-axis: INR amounts
  - Line color: `#3D0C11`, fill: `rgba(61,12,17,0.08)`
  - Smooth curve, dots on hover

Transaction History: `mt-8`
- Section title + "Export CSV" button (top-right, `border border-border rounded px-4 py-2 text-sm hover:bg-bg-secondary`)
- Filter row: Type dropdown + date range inputs
- Table columns: Date | Recruiter Name | Type | Points | Amount (INR) | Description
  - Type: "Credit" badge (green) / "Debit" badge (red)
- Pagination: 25 per page

---

### Admin Profile (`/profile`)

Centered card: `max-w-lg mx-auto bg-white border border-border rounded-xl p-8 mt-8`

Layout:
1. Avatar circle: `w-20 h-20 rounded-full bg-primary text-white text-2xl font-bold flex items-center justify-center mx-auto mb-6`
2. Display Name input (editable): full-width, labeled
3. Email input (read-only): `bg-bg-secondary cursor-not-allowed`
4. Role badge: "Admin" (blue badge)
5. Created date: `text-sm text-text-muted`
6. "Save Changes" button: `w-full bg-primary text-white rounded-lg py-2.5 font-semibold mt-6 hover:bg-primary-hover`

Change Password section: `mt-8 pt-8 border-t border-border`
- Title: "Change Password" `text-base font-semibold mb-3`
- Description: `text-sm text-text-secondary mb-4`
- "Send Password Reset Email" button: `border border-border rounded-lg px-4 py-2.5 text-sm hover:bg-bg-secondary`

---


---

## Recruiter App (port 4202)

### Global Shell

Same structural pattern as Admin shell.

```
Sidebar: w-[220px] bg-white border-r border-border flex flex-col
  Logo area: "Job Portal" + "RECRUITER PORTAL" subtitle
  Nav items:
    LayoutDashboard  Dashboard        /dashboard
    Briefcase        My Job Postings  /jobs
    Users            Applications     /applications
    CreditCard       Wallet           /wallet
    User             My Profile       /profile
  Bottom:
    "Post a New Job" button: w-full bg-primary text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-primary-hover mb-4
    User area: avatar + name + "Recruiter" role label

Topbar:
  Search: "Search applicants or roles..." (flex-1)
  Wallet badge: "💎 150 pts" — bg-bg-secondary border border-border rounded-full px-3 py-1 text-xs font-semibold text-text-primary
  Notification bell icon
  "Post Job" button: bg-primary text-white rounded-lg px-4 py-2 text-sm font-semibold
  User avatar dropdown
```

---

### Recruiter Dashboard (`/dashboard`)

Page title: "Dashboard" `text-3xl font-bold`
Subtitle: `text-sm text-text-secondary mt-1`

#### Stat Cards (`grid grid-cols-3 gap-6 mt-8`)

Card 1 — ACTIVE JOBS:
```
Label: "ACTIVE JOBS"
Value: large bold number
Trend: "+2 this month" text-xs text-success
```

Card 2 — TOTAL APPLICANTS:
```
Label: "TOTAL APPLICANTS"
Value: large bold number
Trend: "+124 since last week" text-xs text-success
```

Card 3 — WALLET BALANCE:
```
Label: "WALLET BALANCE"
Value: "150 pts" text-4xl font-bold
Link: "Top Up →" text-xs text-primary hover:underline mt-1
```

#### Low Balance Warning Banner (shown when balance < 50 pts):
```
bg-amber-50 border border-warning rounded-lg p-4 flex items-center justify-between mt-6
Left: warning icon + "Your wallet balance is low (X pts). Top up to continue viewing resumes."
  text-sm text-warning font-medium
Right: "Purchase Points" button bg-warning text-white rounded px-4 py-2 text-sm
```

#### Two-column layout (`grid grid-cols-[1fr_300px] gap-6 mt-8`)

**Left: Recent Job Postings**

Section header: "Recent Job Postings" + "VIEW ALL JOBS →" link (right-aligned, `text-xs text-primary font-semibold uppercase tracking-wide`)

Each job card: `bg-white border border-border rounded-xl p-5 mb-3 relative hover:shadow-md transition-shadow`
```
Status badge: absolute top-4 right-4
Company icon: w-10 h-10 rounded-lg bg-bg-secondary flex items-center justify-center text-text-muted mr-3
Job title: text-base font-semibold text-text-primary
Location + type + date: text-xs text-text-secondary flex gap-3 mt-1
  pin icon + location | briefcase icon + type | calendar icon + "X days ago"
Stats row: mt-3 pt-3 border-t border-border flex items-center gap-4
  "APPLICANTS" label text-[10px] caps + count text-sm font-bold
  "IN REVIEW" label text-[10px] caps + count text-sm font-bold
  "Manage →" link text-xs text-primary font-semibold ml-auto
```

**Right: Recent Applications**

Section title: "Recent Applications" `text-base font-semibold mb-3`

Each item: `flex items-center gap-3 py-3 border-b border-border last:border-0`
- Avatar: `w-8 h-8 rounded-full bg-bg-secondary text-text-muted text-xs font-bold flex items-center justify-center`
- Applicant name: `text-sm font-medium text-text-primary`
- Job title: `text-xs text-text-secondary`
- Date: `text-xs text-text-muted ml-auto`
- Status badge

---

### Recruiter My Job Postings (`/jobs`)

Page title: "My Job Postings" `text-3xl font-bold`

Controls: filter tabs (All | Pending | Approved | Flagged) + "Post New Job" button (top-right, `bg-primary text-white rounded-lg px-4 py-2.5 text-sm font-semibold`)

Table: same structure as Admin tables.
Columns: Job Title | Location | Job Type | Salary Range | Status | Applications | Posted Date | Actions

- Salary Range: "₹X – ₹Y" or "Not specified" `text-text-muted`
- Status badge with tooltip on hover:
  - Pending: "Your job is awaiting admin review."
  - Flagged: "Your job has been flagged and is not visible to job seekers."
- Actions: "Edit" (`border border-border rounded px-3 py-1.5 text-xs`) + "View Applications" (`bg-primary/10 text-primary rounded px-3 py-1.5 text-xs font-medium`)

---

### Recruiter Post / Edit Job (`/jobs/new`, `/jobs/:id/edit`)

Page title: "Post a New Job" / "Edit Job" `text-3xl font-bold`

Form container: `max-w-[720px] mx-auto mt-8`

Fields (each with label + input + error message):

```
Job Title *
  input type="text" placeholder="e.g. Senior Frontend Engineer"

Job Description *
  Rich text toolbar: B | I | • (bullet list) — simple contenteditable div or textarea
  min-height: 200px, border border-border rounded-lg p-3

Location *
  input type="text" placeholder="e.g. Mumbai, India or Remote"

Job Type *
  select dropdown: FullTime | PartTime | Contract | Remote
  styled: border border-border rounded-lg px-3 py-2.5 text-sm w-full

Salary Range (optional)
  grid grid-cols-2 gap-4:
    Min Salary: input type="number" placeholder="e.g. 500000"
    Max Salary: input type="number" placeholder="e.g. 1200000"
  Helper: text-xs text-text-muted mt-1 "Annual salary in INR. Leave blank if not specified."

Company Name *
  input type="text" placeholder="e.g. Acme Corp"
```

Submit button: `w-full bg-primary text-white rounded-lg py-3 font-semibold text-base mt-8 hover:bg-primary-hover disabled:opacity-50`

Inline validation: red border + `text-xs text-error mt-1` below each invalid field on submit.

---

### Recruiter Applications (`/applications`)

Page title: "Applicant Pipeline"
Sub-label above title: `text-[10px] font-semibold uppercase tracking-widest text-text-muted mb-1` "HIRING MANAGEMENT"

Role selector: `flex items-center gap-2 mt-2`
- "ROLE:" label `text-[10px] caps text-text-muted`
- Dropdown button: `border border-border rounded-lg px-3 py-1.5 text-sm flex items-center gap-2` showing selected job title + chevron-down icon

**Kanban Board**: `grid grid-cols-3 gap-6 mt-8`

Each column:
```
Column header: flex items-center gap-2 mb-4
  Column title: text-sm font-semibold uppercase tracking-wide text-text-secondary
  Count badge: bg-bg-secondary text-text-secondary text-xs font-bold px-2 py-0.5 rounded-full

Column body: flex flex-col gap-3 min-h-[400px]
```

Columns: NEW | SCREENING | SHORTLISTED

Candidate card: `bg-white border border-border rounded-xl p-4 cursor-pointer hover:shadow-md transition-shadow`
```
Top row: avatar (w-10 h-10 rounded-full bg-bg-secondary) + name (text-sm font-semibold) + status badge (top-right)
  Status badges: "URGENT" (red) / "TOP TALENT" (green) — optional
Role/title: text-xs text-text-secondary mt-1
Timestamp: text-xs text-text-muted mt-2 "X days ago"
```

Clicking a card → navigate to `/applications/:id`

Status → column mapping:
- Submitted → NEW
- Reviewed → SCREENING
- Shortlisted → SHORTLISTED

---

### Recruiter Application Detail (`/applications/:id`)

Breadcrumb: "Applications > [Job Title] > [Applicant Name]"

Two-panel layout: `grid grid-cols-[1fr_400px] gap-8 mt-6`

**Left panel (60%)**:
```
Applicant name: text-2xl font-bold text-text-primary
Application date: text-sm text-text-secondary mt-1
Status badge: mt-2

Action buttons row: flex gap-3 mt-6
  "Shortlist": bg-success text-white rounded-lg px-4 py-2.5 text-sm font-semibold
  "Reject": border border-error text-error rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-red-50
  "Unlock Contact (20 pts)": border border-primary text-primary rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-primary/5

Unlocked contact box (shown after unlock):
  bg-green-50 border border-success rounded-lg p-4 mt-4
  "Contact Details" label text-xs caps text-success font-semibold mb-1
  Email: text-sm font-medium text-text-primary

Cover Letter section: mt-8
  Label: "COVER LETTER" text-[10px] caps tracking-widest text-text-muted mb-2
  Content: text-sm text-text-primary leading-relaxed bg-bg-secondary rounded-lg p-4
  (If no cover letter: italic text-text-muted "No cover letter provided.")
```

**Right panel (40%)**:
```
Section title: "Resume" text-base font-semibold mb-4
Resume content card: bg-white border border-border rounded-xl p-6
  Each section with label in text-[10px] caps text-text-muted tracking-widest mb-2:
    SUMMARY, EDUCATION, EXPERIENCE, SKILLS, PROJECTS, CERTIFICATIONS
  Content: text-sm text-text-primary
  Skills: displayed as chips (bg-bg-secondary rounded-full px-3 py-1 text-xs)
```

---

### Recruiter Wallet (`/wallet`)

Page title: "Wallet" `text-3xl font-bold`

Balance card: `bg-primary text-white rounded-2xl p-8 mt-8 flex items-center justify-between`
```
Left:
  "YOUR BALANCE" — text-[10px] uppercase tracking-widest text-white/60 mb-1
  "150 pts" — text-5xl font-bold
Right:
  "Top Up" button — bg-white text-primary rounded-lg px-5 py-2.5 font-semibold text-sm hover:bg-white/90
```

Points Usage Guide: `bg-amber-50 border border-warning/30 rounded-lg p-4 mt-6 flex items-center gap-3`
```
Info icon (text-warning)
Text: "Resume View: 10 pts  |  Contact Unlock: 20 pts" — text-sm text-text-primary
```

Purchase Points section: `mt-8`
Title: "Purchase Points" `text-lg font-semibold mb-4`

Package cards: `grid grid-cols-4 gap-4`
Each card: `border-2 border-border rounded-xl p-5 cursor-pointer hover:border-primary transition-colors`
Selected: `border-primary bg-primary/5`
```
Points: text-2xl font-bold text-text-primary "100 pts"
Price: text-sm text-text-secondary mt-1 "₹99"
"Best Value" badge (on 500 pts card): bg-primary text-white text-[10px] px-2 py-0.5 rounded-full
```

Custom amount: `border border-border rounded-lg px-3 py-2.5 text-sm w-full mt-2 max-w-xs`
Label: "Or enter custom amount (pts)"

"Proceed to Payment" button: `w-full max-w-xs bg-primary text-white rounded-lg py-3 font-semibold mt-6 hover:bg-primary-hover disabled:opacity-50`

Transaction History: `mt-10`
Title: "Transaction History" `text-lg font-semibold mb-4`
Table columns: Date | Type | Points | Description | Balance After
- Credit: green badge + `text-success font-semibold` for points
- Debit: red badge + `text-error font-semibold` for points
Pagination: 25 per page

---

### Recruiter Profile (`/profile`)

Identical layout to Admin Profile. Role badge shows "Recruiter" (purple/indigo badge).

---


---

## JobSeeker App (port 4201)

### Global Shell

No sidebar. Full-width layout with top navigation bar.

```
Root layout: flex flex-col min-h-screen bg-bg
├── Topbar: h-16 bg-white border-b border-border sticky top-0 z-30
│   ├── Inner: max-w-[1200px] mx-auto px-6 flex items-center h-full
│   │   ├── Logo: "Job Portal" text-base font-bold text-text-primary mr-10
│   │   ├── Nav links: flex items-center gap-1 flex-1
│   │   │   Each link: px-4 py-2 text-sm text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-secondary
│   │   │   Active: text-text-primary font-semibold border-b-2 border-primary rounded-none
│   │   │   Links: Opportunities (/jobs) | My Applications (/applications) | My Resumes (/resumes) | My Profile (/profile)
│   │   ├── Notification bell icon: w-5 h-5 text-text-secondary hover:text-text-primary
│   │   └── User avatar: w-8 h-8 rounded-full bg-primary text-white text-xs font-bold
│   │       Dropdown: "My Profile" + "Logout"
└── Content: flex-1 max-w-[1200px] mx-auto px-6 py-8 w-full
```

---

### JobSeeker Dashboard (`/dashboard`)

Page title: "Welcome back, [Name]" `text-3xl font-bold`
Subtitle: `text-sm text-text-secondary mt-1`

#### Stat Cards (`grid grid-cols-4 gap-6 mt-8`)

- "TOTAL APPLICATIONS" — count
- "SHORTLISTED" — count (green value)
- "UNDER REVIEW" — count (amber value)
- "SAVED JOBS" — "0" (placeholder, `text-text-muted`)

#### Complete Your Profile Banner (shown when no resumes):
```
bg-primary text-white rounded-xl p-6 mt-8 flex items-center justify-between
Left:
  "Complete Your Profile" — text-lg font-semibold
  "Create a resume to start applying for jobs." — text-sm text-white/80 mt-1
Right:
  "Create Resume →" — bg-white text-primary rounded-lg px-5 py-2.5 text-sm font-semibold hover:bg-white/90
```

#### Two-column layout (`grid grid-cols-[1fr_380px] gap-8 mt-8`)

**Left: Recommended Jobs**

Section header: "Recommended Jobs" `text-base font-semibold mb-4`

Grid of 4 job cards (`grid grid-cols-2 gap-4`):
Each card: `bg-white border border-border rounded-xl p-5 cursor-pointer hover:shadow-md transition-shadow`
```
Company logo placeholder: w-10 h-10 rounded-lg bg-bg-secondary mb-3
Job title: text-sm font-semibold text-text-primary
Company + location: text-xs text-text-secondary mt-1 flex items-center gap-1
Job type badge: mt-2
Salary: text-xs text-text-muted mt-1 (if available)
```

**Right: Recent Applications**

Section header: "Recent Applications" `text-base font-semibold mb-4`

Each item: `flex items-center gap-3 py-3 border-b border-border last:border-0 cursor-pointer hover:bg-bg-secondary -mx-3 px-3 rounded-lg`
```
Company logo placeholder: w-9 h-9 rounded-lg bg-bg-secondary
Content:
  Job title: text-sm font-semibold text-text-primary
  Company name: text-xs text-text-secondary
  Date: text-xs text-text-muted
Status badge: ml-auto
```

---

### JobSeeker Find Jobs (`/jobs`)

#### Hero Search Section

```
bg-bg-secondary border-b border-border py-10
Inner: max-w-[1200px] mx-auto px-6
  Heading: "Discover your next opportunity." text-4xl font-bold text-text-primary mb-2
  Subheading: text-base text-text-secondary mb-8

  Search bar: flex gap-3 max-w-3xl
    Keywords input: flex-1 bg-white border border-border rounded-lg px-4 py-3 text-sm
      placeholder: "Job title, skills, or keywords"
      prefix: Search icon (w-4 h-4 text-text-muted)
    Location input: w-48 bg-white border border-border rounded-lg px-4 py-3 text-sm
      placeholder: "Location"
      prefix: MapPin icon
    "Search" button: bg-primary text-white rounded-lg px-6 py-3 font-semibold hover:bg-primary-hover
```

#### Main Content Area

`flex gap-8 mt-8`

**Left Filter Panel** (fixed, `w-[220px] flex-shrink-0`):
```
"FILTERS" label: text-[10px] font-semibold uppercase tracking-widest text-text-muted mb-4

COMMITMENT section:
  Label: text-xs font-semibold text-text-primary uppercase tracking-wide mb-2
  Checkboxes: Full-time | Part-time | Contract | Remote
  Each: flex items-center gap-2 py-1.5 text-sm text-text-secondary cursor-pointer hover:text-text-primary

ANNUAL SALARY section:
  Label: same style
  Dropdown: border border-border rounded-lg px-3 py-2 text-sm w-full
  Options: Any | ₹0–₹3L | ₹3L–₹6L | ₹6L–₹12L | ₹12L–₹24L | ₹24L+

"Clear Filters" link: text-xs text-primary hover:underline mt-4
```

**Results Area** (`flex-1`):
```
Results header: flex items-center justify-between mb-4
  "SHOWING 124 RESULTS" — text-[10px] font-semibold uppercase tracking-widest text-text-muted
  Sort dropdown: "Sort by: Recent" border border-border rounded-lg px-3 py-1.5 text-sm

Job cards list: flex flex-col gap-4
```

Each job card: `bg-white border border-border rounded-xl p-6 hover:shadow-md transition-shadow`
```
Top row: flex items-start gap-4
  Company logo: w-12 h-12 rounded-xl bg-bg-secondary flex-shrink-0
  Content:
    Job title: text-lg font-semibold text-text-primary hover:text-primary cursor-pointer
    Company + location row: flex items-center gap-3 text-sm text-text-secondary mt-1
      company name | pin icon + location
    Description: text-sm text-text-secondary mt-2 line-clamp-2
    Tags row: flex flex-wrap gap-2 mt-3
      Job type badge
      Skill tags (if any): bg-bg-secondary text-text-secondary text-xs px-2.5 py-1 rounded-full
    Bottom row: flex items-center justify-between mt-4
      Salary: text-sm font-semibold text-text-primary (or "Salary not specified" text-text-muted)
      "Posted X days ago": text-xs text-text-muted
      "Apply Now" button: bg-primary text-white rounded-lg px-5 py-2 text-sm font-semibold hover:bg-primary-hover
```

Skeleton loading: 5 skeleton cards (gray shimmer blocks matching card shape).

Empty state: EmptyState component with search icon, "No jobs found matching your criteria. Try adjusting your filters."

Pagination: `flex items-center justify-center gap-2 mt-8`
```
← Previous button
Page numbers: 1 2 3 ... 24
  Active page: bg-primary text-white rounded-lg w-9 h-9 flex items-center justify-center text-sm font-semibold
  Other pages: border border-border rounded-lg w-9 h-9 flex items-center justify-center text-sm hover:bg-bg-secondary
Next button →
```

---

### JobSeeker Job Detail (`/jobs/:id`)

Breadcrumb: "Opportunities > [Job Title]"

Two-column layout: `grid grid-cols-[1fr_340px] gap-10 mt-6`

**Left content (65%)**:
```
Job title: text-3xl font-bold text-text-primary
Meta row: flex items-center gap-4 mt-3 text-sm text-text-secondary
  Company name (bold) | pin icon + location | job type badge | salary range
  "Posted on [date]" — text-xs text-text-muted

"Apply Now" button (mobile only, shown below meta on small screens)

Job Description section: mt-8
  Label: "JOB DESCRIPTION" text-[10px] caps tracking-widest text-text-muted mb-3
  Content: text-sm text-text-primary leading-relaxed prose (rendered HTML/markdown)

Company Info section: mt-8 pt-8 border-t border-border
  Label: "ABOUT THE COMPANY" text-[10px] caps tracking-widest text-text-muted mb-3
  Company name: text-base font-semibold
  Description: text-sm text-text-secondary leading-relaxed
  Website link: text-primary text-sm hover:underline flex items-center gap-1

Company Reviews section: mt-8 pt-8 border-t border-border
  Label: "COMPANY REVIEWS" text-[10px] caps tracking-widest text-text-muted mb-3
  "Write a Review" button: border border-border rounded-lg px-4 py-2 text-sm hover:bg-bg-secondary (top-right)
  Each review: flex gap-3 py-4 border-b border-border last:border-0
    Star rating: 5 stars, filled = text-warning, empty = text-border
    Comment: text-sm text-text-primary
    Date: text-xs text-text-muted
```

**Right sticky sidebar (35%)**:
```
position: sticky top-24 (sticks below topbar)
Card: bg-white border border-border rounded-xl p-6 shadow-sm

"Apply Now" button: w-full bg-primary text-white rounded-lg py-3 font-semibold text-base hover:bg-primary-hover
"Already Applied" state: w-full bg-bg-secondary text-text-muted rounded-lg py-3 font-semibold text-base cursor-not-allowed

Job metadata: mt-6 space-y-3
  Each item: flex items-center gap-2 text-sm
    Icon (w-4 h-4 text-text-muted) + label text-text-secondary + value text-text-primary font-medium
  Items: Posted Date | Job Type | Location | Salary Range
```

**Apply Modal**:
```
Title: "Apply for [Job Title]"
Subtitle: text-sm text-text-secondary "at [Company Name]"
Cover letter textarea:
  Label: "Cover Letter (optional)"
  placeholder: "Tell the recruiter why you're a great fit..."
  rows: 6, max 2000 chars
  Character counter: text-xs text-text-muted text-right "X / 2000"
"Submit Application" button: w-full bg-primary text-white rounded-lg py-2.5 font-semibold
Cancel link: text-sm text-text-secondary hover:text-text-primary text-center mt-3 cursor-pointer
```

**Write a Review Modal**:
```
Title: "Write a Review"
Star selector: 5 clickable stars, hover highlights, selected = text-warning
Comment textarea: rows 4, placeholder "Share your experience..."
"Submit Review" button: bg-primary text-white
```

---

### JobSeeker My Applications (`/applications`)

Page title: "Application Lifecycle" `text-3xl font-bold`
Subtitle: `text-sm text-text-secondary mt-1` "Tracking X active journeys."

#### Focus Area Card + Stats Row (`grid grid-cols-[1fr_200px_200px] gap-6 mt-8`)

Focus Area card: `bg-primary text-white rounded-xl p-6`
```
"FOCUS AREA" — text-[10px] uppercase tracking-widest text-white/60 mb-2
Status name: text-2xl font-bold (e.g. "Shortlisted")
Description: text-sm text-white/80 mt-1
CTA: "View Applications →" bg-white text-primary rounded-lg px-4 py-2 text-sm font-semibold mt-4 hover:bg-white/90
```

Stat card 1: "OFFERS RECEIVED" (= Shortlisted count) — large bold number
Stat card 2: "DAYS ACTIVE" — days since first application

#### Filter Tabs + Applications List (`mt-8`)

Filter tabs: ALL | SUBMITTED | REVIEWED | SHORTLISTED | REJECTED | WITHDRAWN
Each tab has count badge: `bg-bg-secondary text-text-secondary text-xs px-2 py-0.5 rounded-full ml-1.5`

**Active Pipelines** section title: `text-base font-semibold mb-4`

Each application row: `bg-white border border-border rounded-xl p-5 flex items-center gap-4 mb-3 cursor-pointer hover:shadow-md transition-shadow`
```
Company logo: w-10 h-10 rounded-lg bg-bg-secondary flex-shrink-0
Content:
  Company name: text-[10px] uppercase tracking-widest text-text-muted font-semibold
  Job title: text-base font-semibold text-text-primary
  Applied date: text-xs text-text-muted mt-0.5
Status badge: ml-auto
Next step info: text-xs text-text-secondary (e.g. "Awaiting recruiter review")
Chevron: ChevronRight w-4 h-4 text-text-muted
```

**Completed Cycles** section (Rejected/Withdrawn):
Same row style but `opacity-60` and no hover effect.
Section title: "Completed Cycles" `text-base font-semibold mb-4 mt-8`

---

### JobSeeker Application Detail (`/applications/:id`)

Breadcrumb: "My Applications > [Job Title]"

Page layout: `max-w-3xl mx-auto`

Header: `bg-white border border-border rounded-xl p-6 mt-6`
```
Job title: text-2xl font-bold text-text-primary (linked to /jobs/:jobId, hover:text-primary)
Company name: text-base text-text-secondary mt-1
Applied date: text-sm text-text-muted mt-0.5
Status badge: mt-3
```

Status Timeline: `bg-white border border-border rounded-xl p-6 mt-4`
```
Title: "Application Status" text-base font-semibold mb-6
Horizontal stepper: flex items-center
  Each step: flex flex-col items-center flex-1
    Circle: w-8 h-8 rounded-full border-2 flex items-center justify-center
      Completed: bg-success border-success text-white (checkmark icon)
      Current: bg-primary border-primary text-white (dot)
      Future: bg-white border-border text-text-muted
    Label: text-xs text-text-secondary mt-2 text-center
    Connector line between steps: flex-1 h-0.5 bg-border (completed portion: bg-success)
  Steps: Submitted → Reviewed → Shortlisted → [Rejected | Withdrawn]
```

Cover Letter: `bg-white border border-border rounded-xl p-6 mt-4`
```
Label: "COVER LETTER" text-[10px] caps tracking-widest text-text-muted mb-3
Content: text-sm text-text-primary leading-relaxed
(Empty: italic text-text-muted "No cover letter was provided.")
```

Actions: `mt-6 flex gap-3`
- "Withdraw Application" button (shown only when status = Submitted): `border border-error text-error rounded-lg px-5 py-2.5 text-sm font-semibold hover:bg-red-50`
- "Find Similar Jobs" button (shown when Rejected/Withdrawn): `border border-border rounded-lg px-5 py-2.5 text-sm hover:bg-bg-secondary`

Withdraw confirmation dialog: "Are you sure you want to withdraw this application? This action cannot be undone."

---

### JobSeeker My Resumes (`/resumes`)

Page title: "My Resumes" `text-3xl font-bold`

Controls: "Create New Resume" button top-right (`bg-primary text-white rounded-lg px-4 py-2.5 text-sm font-semibold`)

Resume grid: `grid grid-cols-3 gap-6 mt-8`

Each resume card: `bg-white border border-border rounded-xl p-5 hover:shadow-md transition-shadow`
```
Template preview thumbnail: w-full h-32 bg-bg-secondary rounded-lg mb-4 flex items-center justify-center
  (Placeholder showing template name in text-text-muted)
Resume title: text-base font-semibold text-text-primary
Template name: text-xs text-text-secondary mt-0.5
Last updated: text-xs text-text-muted mt-1

Actions row: flex gap-2 mt-4 pt-4 border-t border-border
  "Edit": flex-1 border border-border rounded-lg py-2 text-xs text-center hover:bg-bg-secondary
  "Download PDF": flex-1 border border-border rounded-lg py-2 text-xs text-center hover:bg-bg-secondary
    (download icon + "PDF")
  "Delete": w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:bg-red-50 hover:text-error
    (trash icon)
```

Templates section: `mt-12`
Title: "Available Templates" `text-lg font-semibold mb-4`
Grid: `grid grid-cols-4 gap-4`
Each template card: `bg-white border border-border rounded-xl p-4 cursor-pointer hover:border-primary transition-colors`
```
Preview: w-full h-24 bg-bg-secondary rounded-lg mb-3
Name: text-sm font-semibold text-text-primary text-center
```

Empty state: EmptyState with document icon, "You haven't created any resumes yet", "Create Your First Resume" button.

---

### JobSeeker Resume Builder (`/resumes/new`, `/resumes/:id/edit`)

Full-width layout (no max-width constraint on outer container).

Page header: `flex items-center justify-between mb-6`
- Title: "Resume Builder" `text-2xl font-bold`
- Template selector row: `flex gap-3`
  - 4 template thumbnails: `w-16 h-20 rounded-lg border-2 cursor-pointer hover:border-primary transition-colors`
  - Selected: `border-primary`
  - Label below each: `text-[10px] text-center text-text-secondary mt-1`

Two-panel layout: `grid grid-cols-[3fr_2fr] gap-8 h-[calc(100vh-180px)]`

**Left Panel (60%) — Form**:
```
overflow-y-auto pr-4
Sections as accordion-style blocks, each:
  Section header: flex items-center gap-2 mb-4 mt-6 first:mt-0
    Number label: text-[10px] font-bold text-primary "01."
    Section name: text-xs font-semibold uppercase tracking-widest text-text-muted
```

Section 01 — BASIC INFO:
```
Resume Title: input type="text" label="Resume Title" required
Professional Summary: textarea rows=4 maxlength=500
  Character counter: text-xs text-text-muted text-right "X / 500"
```

Section 02 — EDUCATION (repeatable):
```
Each entry card: bg-bg-secondary rounded-lg p-4 mb-3 relative
  Remove button: absolute top-3 right-3 text-text-muted hover:text-error (X icon)
  Grid grid-cols-2 gap-3:
    Institution (full width, col-span-2)
    Degree | Field of Study
    Start Date (month/year) | End Date (month/year) or "Present" checkbox
"+ ADD EDUCATION" link: text-sm text-primary hover:underline flex items-center gap-1 mt-2
```

Section 03 — EXPERIENCE (repeatable):
```
Each entry card: same bg-bg-secondary card
  Company (full width)
  Job Title (full width)
  Start Date | End Date / "Current" checkbox
  Description: textarea rows=3
"+ ADD EXPERIENCE" link
```

Section 04 — SKILLS:
```
Skills chips display: flex flex-wrap gap-2 mb-3
  Each chip: bg-bg-secondary border border-border rounded-full px-3 py-1.5 flex items-center gap-2 text-sm
    Skill name | Level badge (text-[10px] text-text-muted) | × remove button
Add skill row: flex gap-2
  Skill name input: flex-1 border border-border rounded-lg px-3 py-2 text-sm
  Level dropdown: w-32 border border-border rounded-lg px-3 py-2 text-sm
  "Add" button: bg-primary text-white rounded-lg px-3 py-2 text-sm
```

Section 05 — PROJECTS (repeatable):
```
Each entry: bg-bg-secondary rounded-lg p-4 mb-3
  Project Name (full width)
  Description: textarea rows=2
  URL: input type="url" placeholder="https://..."
"+ ADD PROJECT" link
```

Section 06 — CERTIFICATIONS (repeatable):
```
Each entry: flex items-center gap-2 mb-2
  input type="text" flex-1 placeholder="e.g. AWS Certified Developer"
  × remove button
"+ ADD CERTIFICATION" link
```

Sticky bottom bar: `sticky bottom-0 bg-white border-t border-border py-4 -mx-4 px-4`
```
"Save Resume" button: bg-primary text-white rounded-lg px-8 py-3 font-semibold hover:bg-primary-hover
Unsaved indicator: text-xs text-warning flex items-center gap-1 (shown when dirty)
  "● Unsaved changes"
```

**Right Panel (40%) — Live Preview**:
```
position: sticky top-24
overflow-y-auto
Preview container: bg-white border border-border rounded-xl shadow-sm overflow-hidden
  Scale wrapper: transform scale-[0.65] origin-top-left (scaled down to fit panel)
  Actual resume layout at full A4 width (794px), rendered using selected template styles
  Download icon button: absolute top-3 right-3 text-text-muted hover:text-text-primary
```

Template rendering (each template applies different typography/layout to the same data):
- Classic: serif-like, traditional two-column header
- Modern: clean sans-serif, colored section headers in primary
- Minimal: ultra-clean, minimal borders, lots of whitespace
- Creative: accent colors, sidebar layout

---

### JobSeeker Profile (`/profile`)

Identical layout to Admin/Recruiter Profile. Role badge shows "JobSeeker" (green badge). Includes email verification status indicator.

---


---

## Technical Design Notes

### Angular Workspace Structure

```
job-portal-client/
├── projects/
│   ├── admin-app/          # port 4200, role: Admin
│   ├── jobseeker-app/      # port 4201, role: JobSeeker
│   ├── recruiter-app/      # port 4202, role: Recruiter
│   └── shared/             # library: models, services, guards, interceptors
├── angular.json
├── package.json
└── tailwind.config.js
```

Each app's `angular.json` entry:
```json
{
  "serve": {
    "options": { "port": 4200 }
  }
}
```

Each app's `proxy.conf.json`:
```json
{
  "/gateway": {
    "target": "http://localhost:5000",
    "secure": false,
    "changeOrigin": true
  }
}
```

### Component Architecture

All components are standalone (`standalone: true`). Each page is a lazy-loaded route component.

```typescript
// Example route config (admin-app)
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login.component') },
  {
    path: '',
    canActivate: [authGuard, roleGuard('Admin')],
    loadComponent: () => import('./shell/shell.component'),
    children: [
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard/dashboard.component') },
      { path: 'users', loadComponent: () => import('./pages/users/users.component') },
      { path: 'jobs', loadComponent: () => import('./pages/jobs/jobs.component') },
      { path: 'audit-logs', loadComponent: () => import('./pages/audit-logs/audit-logs.component') },
      { path: 'reports', loadComponent: () => import('./pages/reports/reports.component') },
      { path: 'profile', loadComponent: () => import('./pages/profile/profile.component') },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ]
  },
  { path: 'unauthorized', loadComponent: () => import('./pages/unauthorized/unauthorized.component') },
  { path: '**', loadComponent: () => import('./pages/not-found/not-found.component') },
];
```

### State Management

- Angular Signals for all reactive state (no NgRx, no BehaviorSubject)
- `AuthService.currentUser` signal: `signal<UserProfile | null>(null)`
- `ToastService.toasts` signal: `signal<Toast[]>([])`
- Page-level state: local `signal()` within each component
- Wallet balance: `signal<number>(0)` in a `WalletService` (recruiter-app only), updated after every wallet action

### API Service Pattern

```typescript
// Example: jobs.service.ts (recruiter-app)
@Injectable({ providedIn: 'root' })
export class JobsService {
  private http = inject(HttpClient);

  getMyJobs(status?: string): Observable<Job[]> {
    const params = status ? { status } : {};
    return this.http.get<ResponseEnvelope<Job[]>>('/gateway/jobs/my', { params })
      .pipe(map(r => r.data));
  }

  createJob(payload: CreateJobRequest): Observable<Job> {
    return this.http.post<ResponseEnvelope<Job>>('/gateway/jobs', payload)
      .pipe(map(r => r.data));
  }
}
```

### Responsive Behavior

- Breakpoints: `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`
- Below 768px: sidebar collapses to hamburger overlay drawer
- Kanban board: scrollable horizontally on mobile
- Resume builder: stacks vertically (form on top, preview below) on mobile
- Job search: filter panel collapses to a "Filters" button + bottom sheet on mobile

### Charts (Chart.js via ng2-charts)

Revenue line chart configuration:
```typescript
chartData: ChartData<'line'> = {
  labels: [...dates],
  datasets: [{
    data: [...values],
    borderColor: '#3D0C11',
    backgroundColor: 'rgba(61,12,17,0.08)',
    tension: 0.4,
    fill: true,
    pointRadius: 3,
    pointHoverRadius: 6,
  }]
};
chartOptions: ChartOptions<'line'> = {
  responsive: true,
  plugins: { legend: { display: false } },
  scales: {
    x: { grid: { display: false }, ticks: { color: '#9B9B9B', font: { size: 11 } } },
    y: { grid: { color: '#F5F5F0' }, ticks: { color: '#9B9B9B', font: { size: 11 } } }
  }
};
```

Admin dashboard revenue bar chart (dark card):
```typescript
// Same config but bars in rgba(255,255,255,0.4), active bar rgba(255,255,255,0.9)
// Chart background: transparent (card bg is #3D0C11)
```

### Razorpay Integration

```typescript
// wallet.component.ts
async openRazorpay(orderId: string, amount: number): Promise<void> {
  // Dynamically load Razorpay script
  await this.loadScript('https://checkout.razorpay.com/v1/checkout.js');

  const options = {
    key: environment.razorpayKeyId,
    amount: amount * 100, // paise
    currency: 'INR',
    order_id: orderId,
    handler: (response: RazorpayResponse) => {
      this.verifyPayment(response);
    },
    prefill: { email: this.authService.currentUser()?.email },
    theme: { color: '#3D0C11' },
  };

  const rzp = new (window as any).Razorpay(options);
  rzp.open();
}
```

### PDF Download

```typescript
// resumes.service.ts
downloadPdf(resumeId: string, title: string): void {
  this.http.get(`/gateway/resumes/${resumeId}/pdf`, { responseType: 'blob' })
    .subscribe(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    });
}
```

### Unsaved Changes Guard

```typescript
// can-deactivate.guard.ts
export interface CanDeactivateComponent {
  hasUnsavedChanges(): boolean;
}

export const canDeactivateGuard: CanDeactivateFn<CanDeactivateComponent> = (component) => {
  if (component.hasUnsavedChanges()) {
    return confirm('You have unsaved changes. Are you sure you want to leave?');
  }
  return true;
};
```

### Offline Detection

```typescript
// app.component.ts (all apps)
isOffline = signal(false);

constructor() {
  fromEvent(window, 'offline').subscribe(() => this.isOffline.set(true));
  fromEvent(window, 'online').subscribe(() => {
    this.isOffline.set(false);
    this.toastService.show('info', 'Connection restored.');
  });
}
```

Offline banner: `fixed top-0 left-0 right-0 z-50 bg-error text-white text-sm text-center py-2`
"You are offline. Some features may not be available."

### Debounced Search

```typescript
// find-jobs.component.ts
searchControl = new FormControl('');

ngOnInit() {
  this.searchControl.valueChanges.pipe(
    debounceTime(400),
    distinctUntilChanged(),
    switchMap(query => this.jobsService.search({ query, ...this.filters() }))
  ).subscribe(results => this.jobs.set(results));
}
```

### Error Handling in Interceptor

```typescript
// Error message extraction from ResponseEnvelope
const message = err.error?.error
  ?? HTTP_ERROR_MESSAGES[err.status]
  ?? 'Something went wrong. Please try again later.';
this.toastService.show('error', message);
```

HTTP error message map:
```typescript
const HTTP_ERROR_MESSAGES: Record<number, string> = {
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  500: 'Something went wrong. Please try again later.',
};
```

---

## Sequence Diagrams

### Login Flow

```mermaid
sequenceDiagram
    participant U as User
    participant C as LoginComponent
    participant A as AuthService
    participant G as API Gateway

    U->>C: Submit email + password
    C->>C: Validate form (client-side)
    C->>A: login(email, password)
    A->>G: POST /gateway/auth/login
    G-->>A: { accessToken, refreshToken }
    A->>A: Store tokens in localStorage
    A->>A: Decode JWT → set currentUser signal
    A-->>C: success
    C->>C: Navigate to /dashboard
```

### Token Refresh Flow

```mermaid
sequenceDiagram
    participant C as Component
    participant I as HttpInterceptor
    participant A as AuthService
    participant G as API Gateway

    C->>I: HTTP request
    I->>G: Request with Bearer token
    G-->>I: 401 Unauthorized
    I->>A: refreshToken()
    A->>G: POST /gateway/auth/refresh-token
    G-->>A: { accessToken, refreshToken }
    A->>A: Update localStorage
    I->>G: Retry original request
    G-->>I: 200 OK
    I-->>C: Response
```

### Job Application Flow

```mermaid
sequenceDiagram
    participant JS as JobSeeker
    participant JD as JobDetailComponent
    participant AS as ApplicationsService
    participant G as API Gateway

    JS->>JD: Click "Apply Now"
    JD->>JD: Open apply modal
    JS->>JD: Enter cover letter + Submit
    JD->>AS: submitApplication(jobId, coverLetter)
    AS->>G: POST /gateway/applications
    G-->>AS: 201 Created
    AS-->>JD: success
    JD->>JD: Close modal
    JD->>JD: Show Toast "Application submitted!"
    JD->>JD: Replace button with "Already Applied" badge
```

### Recruiter Resume View Flow

```mermaid
sequenceDiagram
    participant R as Recruiter
    participant AC as ApplicationsComponent
    participant WS as WalletService
    participant G as API Gateway

    R->>AC: Click "View Resume"
    AC->>WS: getBalance()
    AC->>AC: Show confirmation dialog (balance: X pts, cost: 10 pts)
    R->>AC: Confirm
    AC->>G: GET /gateway/resumes/:resumeId/view
    G-->>AC: Resume data (deducts 10 pts)
    AC->>WS: refreshBalance()
    AC->>AC: Display resume content
```

### Wallet Top-Up Flow

```mermaid
sequenceDiagram
    participant R as Recruiter
    participant WC as WalletComponent
    participant PS as PaymentService
    participant G as API Gateway
    participant RZ as Razorpay

    R->>WC: Select package + Click "Proceed to Payment"
    WC->>PS: purchasePoints(amount)
    PS->>G: POST /gateway/payments/wallet/purchase
    G-->>PS: { orderId, amount }
    PS-->>WC: orderId
    WC->>RZ: Open Razorpay modal
    R->>RZ: Complete payment
    RZ-->>WC: payment success callback
    WC->>WC: Show Toast "Payment successful!"
    WC->>PS: refreshBalance()
```

---

## Correctness Properties

- For all authenticated routes: if `localStorage.access_token` is absent or expired, the user is redirected to `/login` before the component renders.
- For all role-guarded routes: if the JWT `role` claim does not match the required role, the user is redirected to `/unauthorized`.
- For all form submissions: the submit button is disabled while an API call is in progress, preventing duplicate requests.
- For all list pages: if the API returns an empty array, the EmptyState component is rendered instead of an empty table/grid.
- For the resume builder: the live preview re-renders on every form value change with no debounce (synchronous signal update).
- For the wallet: the balance displayed in the topbar badge and the wallet page are always in sync (same signal source).
- For the token refresh: if the refresh call fails, `localStorage` is cleared and the user is redirected to `/login` exactly once (no infinite loop).
- For all toast notifications: toasts auto-dismiss after exactly 5 seconds and can be manually dismissed at any time.
- For the job search: the debounce is exactly 400ms; no API call is made until the user stops typing for 400ms.
- For the application status timeline: the stepper always shows all 5 statuses; the current status is highlighted; completed statuses show a checkmark.

---

## Dependencies

| Package | Purpose |
|---------|---------|
| `@angular/core` 17+ | Framework (standalone components, signals) |
| `tailwindcss` | Utility-first CSS |
| `ng2-charts` + `chart.js` | Revenue/analytics charts |
| `lucide-angular` | Icon set |
| `razorpay` (JS SDK, loaded dynamically) | Payment modal |
| `@angular/forms` | Reactive forms |
| `@angular/router` | Routing with lazy loading |
| `rxjs` | Async operators (debounceTime, switchMap, etc.) |

No third-party UI component library. All components are custom-built using Tailwind CSS.
