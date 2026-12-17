import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, LowerCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { StatusBadgeComponent, ToastService } from '@shared';

type JobFilter = 'All' | 'Pending' | 'Approved' | 'Flagged';

interface RecruiterJob {
  id: string;
  title: string;
  location?: string;
  jobType?: string;
  salaryMin?: number;
  salaryMax?: number;
  moderationStatus: 'Pending' | 'Approved' | 'Flagged';
  applicationCount?: number;
  createdAt: string;
}

/** Format a salary number as a compact Indian locale string (e.g. 5,00,000) */
function formatSalary(value: number): string {
  return value.toLocaleString('en-IN');
}

@Component({
  selector: 'app-recruiter-jobs',
  standalone: true,
  imports: [CommonModule, RouterLink, StatusBadgeComponent, LowerCasePipe],
  template: `
    <div>
      <!-- Header -->
      <div class="flex items-center justify-between">
        <h1 class="text-3xl font-bold text-content">My Job Postings</h1>
        <div class="flex items-center gap-2">
          <button
            (click)="refresh()"
            class="flex items-center gap-2 border border-border rounded-lg px-4 py-2.5 text-sm hover:bg-surface transition-colors"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            Refresh
          </button>
          <a routerLink="/jobs/new" class="bg-primary text-white rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-primary-hover transition-colors">
            + Post New Job
          </a>
        </div>
      </div>

      <!-- Filter tabs -->
      <div class="flex gap-1 bg-surface rounded-lg p-1 w-fit mt-6 mb-4" role="tablist" aria-label="Filter by status">
        @for (tab of filterTabs; track tab) {
          <button
            (click)="activeFilter.set(tab)"
            [class]="activeFilter() === tab
              ? 'px-3 py-1.5 text-sm rounded-md bg-white shadow-sm font-semibold text-content'
              : 'px-3 py-1.5 text-sm rounded-md text-content-secondary hover:text-content'"
            role="tab"
            [attr.aria-selected]="activeFilter() === tab"
          >{{ tab }}</button>
        }
      </div>

      <!-- Table -->
      <div class="w-full border border-border rounded-xl overflow-hidden">
        <table class="w-full">
          <thead class="bg-surface">
            <tr>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Job Title</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Location</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Type</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Salary Range</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Status</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Applications</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Posted Date</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              @for (i of [1,2,3,4,5]; track i) {
                <tr class="border-b border-border">
                  @for (j of [1,2,3,4,5,6,7,8]; track j) {
                    <td class="px-4 py-3">
                      <div class="h-4 bg-gray-200 rounded animate-pulse"></div>
                    </td>
                  }
                </tr>
              }
            } @else if (filteredJobs().length === 0) {
              <tr>
                <td colspan="8" class="px-4 py-8 text-center text-sm text-content-muted">
                  @if (activeFilter() === 'All') {
                    No jobs found.
                    <a routerLink="/jobs/new" class="text-primary hover:underline ml-1">Post your first job →</a>
                  } @else {
                    No {{ activeFilter() | lowercase }} jobs found.
                    <button (click)="activeFilter.set('All')" class="text-primary hover:underline ml-1">Show all jobs →</button>
                  }
                </td>
              </tr>
            } @else {
              @for (job of filteredJobs(); track job.id) {
                <tr class="border-b border-border hover:bg-surface/50 transition-colors">
                  <td class="px-4 py-3 text-sm font-medium text-content">{{ job.title }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ job.location || '—' }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ job.jobType || '—' }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">
                    @if (job.salaryMin != null && job.salaryMax != null) {
                      ₹{{ formatSalary(job.salaryMin) }} – ₹{{ formatSalary(job.salaryMax) }}
                    } @else if (job.salaryMin != null) {
                      ₹{{ formatSalary(job.salaryMin) }}+
                    } @else {
                      <span class="text-content-muted">Not specified</span>
                    }
                  </td>
                  <td class="px-4 py-3">
                    <div class="relative group inline-block">
                      <lib-status-badge [status]="job.moderationStatus" />
                      <div class="absolute bottom-full left-0 mb-1 hidden group-hover:block bg-content text-white text-xs rounded px-2 py-1 whitespace-nowrap z-10">
                        {{ getStatusTooltip(job.moderationStatus) }}
                      </div>
                    </div>
                  </td>
                  <td class="px-4 py-3 text-sm text-content font-medium">{{ job.applicationCount ?? 0 }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ formatDate(job.createdAt) }}</td>
                  <td class="px-4 py-3">
                    <div class="flex items-center gap-2">
                      <a
                        [routerLink]="['/jobs', job.id, 'edit']"
                        class="border border-border rounded px-3 py-1.5 text-xs font-medium text-content hover:bg-surface transition-colors"
                      >Edit</a>
                      <button
                        (click)="confirmDelete(job)"
                        class="border border-red-200 text-red-600 rounded px-3 py-1.5 text-xs font-medium hover:bg-red-50 transition-colors"
                      >Delete</button>
                      <a
                        routerLink="/applications"
                        [queryParams]="{ jobId: job.id }"
                        class="bg-primary/10 text-primary rounded px-3 py-1.5 text-xs font-medium hover:bg-primary/20 transition-colors"
                      >View Applications</a>
                    </div>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Delete Confirm Dialog -->
    @if (deleteDialogOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="cancelDelete()">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-2">Delete Job Posting</h2>
          <p class="text-sm text-content-secondary mb-6">Are you sure you want to delete "{{ deleteTarget()?.title }}"? This cannot be undone.</p>
          <div class="flex justify-end gap-3">
            <button (click)="cancelDelete()" [disabled]="deleting()" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface disabled:opacity-50">Cancel</button>
            <button
              (click)="doDelete()"
              [disabled]="deleting()"
              class="bg-red-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50"
            >
              {{ deleting() ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class RecruiterJobsComponent implements OnInit {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);

  loading = signal(true);
  jobs = signal<RecruiterJob[]>([]);
  activeFilter = signal<JobFilter>('All');
  filterTabs: JobFilter[] = ['All', 'Pending', 'Approved', 'Flagged'];

  deleteDialogOpen = signal(false);
  deleteTarget = signal<RecruiterJob | null>(null);
  deleting = signal(false);

  filteredJobs = computed(() => {
    const filter = this.activeFilter();
    if (filter === 'All') return this.jobs();
    return this.jobs().filter(j => j.moderationStatus === filter);
  });

  ngOnInit(): void {
    this.loadJobs();
  }

  refresh(): void {
    this.loading.set(true);
    this.loadJobs();
  }

  private loadJobs(): void {
    // Load jobs and application counts in parallel
    const jobs$ = this.http.get<{ data: RecruiterJob[] }>('/gateway/jobs/my');
    const counts$ = this.http.get<{ data: Record<string, number> }>('/gateway/applications/recruiter/counts');

    jobs$.subscribe({
      next: (jobsRes) => {
        const jobs = Array.isArray(jobsRes.data) ? jobsRes.data : [];
        // Fetch server-aggregated counts (one lightweight query instead of all application records)
        counts$.subscribe({
          next: (countsRes) => {
            const countMap = countsRes.data ?? {};
            this.jobs.set(jobs.map(j => ({ ...j, applicationCount: countMap[j.id] ?? 0 })));
            this.loading.set(false);
          },
          error: () => {
            // If counts fetch fails, still show jobs with 0
            this.jobs.set(jobs);
            this.loading.set(false);
          }
        });
      },
      error: () => this.loading.set(false)
    });
  }

  getStatusTooltip(status: string): string {
    switch (status) {
      case 'Pending': return 'Your job is awaiting admin review.';
      case 'Flagged': return 'Your job has been flagged and is not visible to job seekers.';
      case 'Approved': return 'Your job is live and visible to job seekers.';
      default: return '';
    }
  }

  confirmDelete(job: RecruiterJob): void {
    this.deleteTarget.set(job);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    if (this.deleting()) return; // don't allow cancel while delete is in progress
    this.deleteDialogOpen.set(false);
    this.deleteTarget.set(null);
  }

  doDelete(): void {
    const job = this.deleteTarget();
    if (!job) return;
    this.deleting.set(true);
    this.http.delete(`/gateway/jobs/${job.id}`).subscribe({
      next: () => {
        this.jobs.update(js => js.filter(j => j.id !== job.id));
        this.deleteDialogOpen.set(false);
        this.deleteTarget.set(null);
        this.deleting.set(false);
        this.toastService.show('success', 'Job posting deleted.');
      },
      error: () => {
        this.deleting.set(false);
        this.deleteDialogOpen.set(false);
        this.deleteTarget.set(null);
        this.toastService.show('error', 'Failed to delete job posting.');
      }
    });
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  formatSalary = formatSalary;
}

