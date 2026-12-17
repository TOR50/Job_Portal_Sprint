import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { StatusBadgeComponent, ToastService, NotificationService } from '@shared';
import { Resume } from '@shared';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

interface KanbanApplication {
  id: string;
  jobId: string;
  jobTitle?: string;
  applicantName?: string;
  jobSeekerEmail?: string;
  status: 'Submitted' | 'Reviewed' | 'Shortlisted' | 'Rejected' | 'Withdrawn';
  appliedAt: string;
  resumeId?: string;
}

interface RecruiterJob {
  id: string;
  title: string;
}

@Component({
  selector: 'app-recruiter-applications',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, StatusBadgeComponent],
  template: `
    <div>
      <!-- Header -->
      <div class="flex items-center justify-between mb-6">
        <h1 class="text-3xl font-bold text-content">Applications</h1>
        <button
          (click)="refresh()"
          class="flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
          </svg>
          Refresh
        </button>
      </div>

      <!-- Job selector -->
      <div class="mb-6">
        <label class="block text-sm font-medium text-content mb-1" for="jobSelect">Filter by Job</label>
        <select
          id="jobSelect"
          [(ngModel)]="selectedJobId"
          (ngModelChange)="onJobChange($event)"
          class="border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white min-w-[280px]"
        >
          <option value="">All Jobs</option>
          @for (job of jobs(); track job.id) {
            <option [value]="job.id">{{ job.title }}</option>
          }
        </select>
      </div>

      <!-- Kanban Board -->
      @if (loading()) {
        <div class="grid grid-cols-4 gap-6">
          @for (col of ['NEW', 'SCREENING', 'SHORTLISTED', 'REJECTED']; track col) {
            <div class="bg-surface rounded-xl p-4">
              <div class="h-5 bg-gray-200 rounded w-24 mb-4 animate-pulse"></div>
              @for (i of [1,2,3]; track i) {
                <div class="bg-white rounded-lg p-4 mb-3 animate-pulse">
                  <div class="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div class="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
              }
            </div>
          }
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          <!-- NEW column (Submitted) -->
          <div class="bg-surface rounded-xl p-4">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold text-content uppercase tracking-wide">NEW</h2>
              <span class="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">{{ submittedApps().length }}</span>
            </div>
            @if (submittedApps().length === 0) {
              <p class="text-xs text-content-muted text-center py-4">No new applications</p>
            } @else {
              @for (app of submittedApps(); track app.id) {
                <ng-container *ngTemplateOutlet="appCard; context: { app: app }"></ng-container>
              }
            }
          </div>

          <!-- SCREENING column (Reviewed) -->
          <div class="bg-surface rounded-xl p-4">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold text-content uppercase tracking-wide">SCREENING</h2>
              <span class="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full">{{ reviewedApps().length }}</span>
            </div>
            @if (reviewedApps().length === 0) {
              <p class="text-xs text-content-muted text-center py-4">No applications in screening</p>
            } @else {
              @for (app of reviewedApps(); track app.id) {
                <ng-container *ngTemplateOutlet="appCard; context: { app: app }"></ng-container>
              }
            }
          </div>

          <!-- SHORTLISTED column -->
          <div class="bg-surface rounded-xl p-4">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold text-content uppercase tracking-wide">SHORTLISTED</h2>
              <span class="bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded-full">{{ shortlistedApps().length }}</span>
            </div>
            @if (shortlistedApps().length === 0) {
              <p class="text-xs text-content-muted text-center py-4">No shortlisted candidates</p>
            } @else {
              @for (app of shortlistedApps(); track app.id) {
                <ng-container *ngTemplateOutlet="appCard; context: { app: app }"></ng-container>
              }
            }
          </div>

          <!-- REJECTED column -->
          <div class="bg-surface rounded-xl p-4">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold text-content uppercase tracking-wide">REJECTED</h2>
              <span class="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full">{{ rejectedApps().length }}</span>
            </div>
            @if (rejectedApps().length === 0) {
              <p class="text-xs text-content-muted text-center py-4">No rejected applications</p>
            } @else {
              @for (app of rejectedApps(); track app.id) {
                <ng-container *ngTemplateOutlet="appCard; context: { app: app }"></ng-container>
              }
            }
          </div>
        </div>
      }
    </div>

    <!-- Application Card Template -->
    <ng-template #appCard let-app="app">
      <div class="bg-white rounded-lg p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
        <!-- Avatar + Name -->
        <div class="flex items-center gap-3 mb-3">
          <div class="w-9 h-9 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">
            {{ getInitials(app.applicantName || app.jobSeekerEmail) }}
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-semibold text-content truncate">
              {{ app.applicantName || (app.jobSeekerEmail ? app.jobSeekerEmail.split('@')[0] : 'Applicant #' + app.id.slice(0, 6)) }}
            </p>
            <p class="text-xs text-content-muted">{{ formatDate(app.appliedAt) }}</p>
          </div>
          <lib-status-badge [status]="app.status" />
        </div>

        <!-- Job title -->
        <p class="text-xs text-content-secondary mb-3 truncate">{{ app.jobTitle || 'Job #' + app.jobId.slice(0, 6) }}</p>

        <!-- Action buttons -->
        <div class="flex flex-wrap gap-1.5">
          @if (app.resumeId) {
            <button
              (click)="viewResume(app)"
              class="text-xs border border-border rounded px-2.5 py-1 hover:bg-surface transition-colors"
            >
              📄 View Resume
            </button>
          }
          @if (app.status === 'Submitted') {
            <button
              (click)="updateStatus(app, 'Reviewed')"
              class="text-xs border border-amber-300 text-amber-700 rounded px-2.5 py-1 hover:bg-amber-50 transition-colors"
            >
              Mark Reviewed
            </button>
          }
          @if (app.status !== 'Shortlisted' && app.status !== 'Rejected') {
            <button
              (click)="updateStatus(app, 'Shortlisted')"
              class="text-xs border border-green-400 text-green-700 rounded px-2.5 py-1 hover:bg-green-50 transition-colors"
            >
              Shortlist
            </button>
          }
          @if (app.status !== 'Rejected') {
            <button
              (click)="confirmReject(app)"
              class="text-xs border border-red-300 text-red-600 rounded px-2.5 py-1 hover:bg-red-50 transition-colors"
            >
              Reject
            </button>
          }
          <a
            [routerLink]="['/applications', app.id]"
            class="text-xs text-primary hover:underline px-1 py-1"
          >View →</a>
        </div>
      </div>
    </ng-template>

    <!-- Reject Confirm Dialog -->
    @if (rejectDialogOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="rejectDialogOpen.set(false)">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-2">Reject Application</h2>
          <p class="text-sm text-content-secondary mb-6">
            Are you sure you want to reject {{ rejectTarget()?.applicantName || (rejectTarget()?.jobSeekerEmail ?? '').split('@')[0] || 'this applicant' }}'s application?
          </p>
          <div class="flex justify-end gap-3">
            <button (click)="rejectDialogOpen.set(false)" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface">Cancel</button>
            <button (click)="doReject()" class="bg-red-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-red-700">Reject</button>
          </div>
        </div>
      </div>
    }

    <!-- Resume Data Modal -->
    @if (viewedResumeData()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 lg:p-10" (click)="viewedResumeData.set(null)">
        <div class="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" (click)="$event.stopPropagation()">
          <div class="sticky top-0 bg-white border-b border-border px-6 py-4 flex items-center justify-between z-10">
            <h2 class="text-xl font-bold text-content">Resume Details</h2>
            <button (click)="viewedResumeData.set(null)" class="text-content-secondary hover:text-content">
              <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>
          <div class="p-6">
            @if (viewedResumeData()!.summary) {
              <div class="mb-6">
                <p class="text-sm font-bold text-content mb-2 uppercase tracking-wide">Summary</p>
                <p class="text-sm text-content-secondary">{{ viewedResumeData()!.summary }}</p>
              </div>
            }
            @if (viewedResumeData()!.experiences.length) {
              <div class="mb-6">
                <p class="text-sm font-bold text-content mb-4 uppercase tracking-wide">Experience</p>
                <div class="space-y-4">
                  @for (exp of viewedResumeData()!.experiences; track exp.company) {
                    <div class="border-l-2 border-border pl-4">
                      <p class="text-sm font-bold text-content">{{ exp.jobTitle }}</p>
                      <p class="text-xs text-content-secondary">{{ exp.company }} | {{ formatResumeDate(exp.startDate) }} - {{ exp.current ? 'Present' : formatResumeDate(exp.endDate) }}</p>
                      <p class="text-sm text-[#333333] mt-2">{{ exp.description }}</p>
                    </div>
                  }
                </div>
              </div>
            }
            @if (viewedResumeData()!.educations.length) {
              <div class="mb-6">
                <p class="text-sm font-bold text-content mb-4 uppercase tracking-wide">Education</p>
                <div class="space-y-4">
                  @for (edu of viewedResumeData()!.educations; track edu.institution) {
                    <div>
                      <p class="text-sm font-bold text-content">{{ edu.degree }} in {{ edu.fieldOfStudy }}</p>
                      <p class="text-xs text-content-secondary">{{ edu.institution }} | {{ formatResumeDate(edu.startDate) }} - {{ edu.current ? 'Present' : formatResumeDate(edu.endDate) }}</p>
                    </div>
                  }
                </div>
              </div>
            }
            @if (viewedResumeData()!.skills.length) {
              <div class="mb-6">
                <p class="text-sm font-bold text-content mb-3 uppercase tracking-wide">Skills</p>
                <div class="flex flex-wrap gap-2">
                  @for (skill of viewedResumeData()!.skills; track skill.name) {
                    <span class="bg-surface text-content px-3 py-1 rounded-full text-xs">{{ skill.name }}</span>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class RecruiterApplicationsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  private notificationService = inject(NotificationService);
  private route = inject(ActivatedRoute);
  private destroy$ = new Subject<void>();

  loading = signal(true);
  applications = signal<KanbanApplication[]>([]);
  jobs = signal<RecruiterJob[]>([]);
  selectedJobId = '';

  rejectDialogOpen = signal(false);
  rejectTarget = signal<KanbanApplication | null>(null);

  resumeLoading = signal(false);
  viewedResumeData = signal<Resume | null>(null);

  submittedApps = computed(() => this.applications().filter(a => a.status === 'Submitted'));
  reviewedApps = computed(() => this.applications().filter(a => a.status === 'Reviewed'));
  shortlistedApps = computed(() => this.applications().filter(a => a.status === 'Shortlisted'));
  // Rejected column shows both Rejected and Withdrawn applications
  rejectedApps = computed(() => this.applications().filter(a => a.status === 'Rejected' || a.status === 'Withdrawn'));

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnInit(): void {
    const jobId = this.route.snapshot.queryParamMap.get('jobId');
    if (jobId) this.selectedJobId = jobId;
    this.loadJobs();
    this.loadApplications();
  }

  refresh(): void {
    this.loading.set(true);
    this.loadJobs();
    this.loadApplications();
  }

  private loadJobs(): void {
    this.http.get<{ data: RecruiterJob[] }>('/gateway/jobs/my').subscribe({
      next: (res) => this.jobs.set(Array.isArray(res.data) ? res.data : []),
      error: () => {}
    });
  }

  private loadApplications(): void {
    const url = this.selectedJobId
      ? `/gateway/applications/recruiter?jobId=${this.selectedJobId}`
      : '/gateway/applications/recruiter';

    this.http.get<{ data: KanbanApplication[] }>(url).subscribe({
      next: (res) => {
        this.applications.set(Array.isArray(res.data) ? res.data : []);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load applications', err);
        this.loading.set(false);
      }
    });
  }

  onJobChange(jobId: string): void {
    this.selectedJobId = jobId;
    this.loading.set(true);
    this.loadApplications();
  }

  updateStatus(app: KanbanApplication, newStatus: 'Reviewed' | 'Shortlisted'): void {
    this.http.patch(`/gateway/applications/${app.id}/status`, { newStatus }).subscribe({
      next: () => {
        this.applications.update(apps =>
          apps.map(a => a.id === app.id ? { ...a, status: newStatus } : a)
        );
        this.toastService.show('success', `Application marked as ${newStatus}.`);
        this.notificationService.push(`Application marked as ${newStatus}.`, 'success');
      },
      error: () => this.toastService.show('error', 'Failed to update status.')
    });
  }

  confirmReject(app: KanbanApplication): void {
    this.rejectTarget.set(app);
    this.rejectDialogOpen.set(true);
  }

  doReject(): void {
    const app = this.rejectTarget();
    if (!app) return;
    this.http.patch(`/gateway/applications/${app.id}/status`, { newStatus: 'Rejected' }).subscribe({
      next: () => {
        this.applications.update(apps =>
          apps.map(a => a.id === app.id ? { ...a, status: 'Rejected' } : a)
        );
        this.rejectDialogOpen.set(false);
        this.toastService.show('success', 'Application rejected.');
      },
      error: () => {
        this.rejectDialogOpen.set(false);
        this.toastService.show('error', 'Failed to reject application.');
      }
    });
  }

  viewResume(app: KanbanApplication): void {
    if (!app.resumeId) return;
    this.resumeLoading.set(true);
    this.http.get<{ data: Resume }>(`/gateway/resumes/${app.resumeId}/view`).subscribe({
      next: (res) => {
        this.resumeLoading.set(false);
        this.viewedResumeData.set(res.data);
      },
      error: () => {
        this.resumeLoading.set(false);
        this.toastService.show('error', 'Failed to load resume.');
      }
    });
  }

  getInitials(name?: string): string {
    if (!name) return '?';
    // If it looks like an email, use the part before @
    const display = name.includes('@') ? name.split('@')[0] : name;
    return display.split(/[\s._-]+/).map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  /** Format raw ISO or "YYYY-MM" dates to "Month YYYY" */
  formatResumeDate(value?: string | null): string {
    if (!value) return '';
    // Handle "YYYY-MM" format from resume builder
    if (/^\d{4}-\d{2}$/.test(value)) {
      const [year, month] = value.split('-');
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const idx = parseInt(month, 10) - 1;
      if (idx < 0 || idx > 11) return value;
      return `${months[idx]} ${year}`;
    }
    // Handle full ISO datetime (e.g. "2017-07-01T00:00:00" or "2017-07-01 00:00:00.0000000")
    try {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      }
    } catch { /* fall through */ }
    return value;
  }
}
