import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

type JobFilter = 'Pending' | 'Approved' | 'Flagged';

interface AdminJob {
  id: string;
  title: string;
  companyName: string;
  postedBy?: string;
  location?: string;
  jobType?: string;
  createdAt: string;
  moderationStatus: 'Pending' | 'Approved' | 'Flagged';
  description?: string;
  salaryMin?: number;
  salaryMax?: number;
  recruiterId?: string;
}

@Component({
  selector: 'app-jobs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div>
      <h1 class="text-3xl font-bold text-content">Job Moderation</h1>

      <!-- Filter tabs -->
      <div class="flex items-center gap-2 mt-6 mb-4">
        <div class="flex gap-1 bg-surface rounded-lg p-1 w-fit" role="tablist" aria-label="Filter by status">
          @for (tab of filterTabs; track tab) {
            <button
              (click)="activeFilter.set(tab)"
              [class]="activeFilter() === tab
                ? 'px-3 py-1.5 text-sm rounded-md bg-white shadow-sm font-semibold text-content'
                : 'px-3 py-1.5 text-sm rounded-md text-content-secondary hover:text-content'"
              role="tab"
              [attr.aria-selected]="activeFilter() === tab"
            >
              {{ tab }}
              @if (tab === 'Pending' && pendingCount() > 0) {
                <span class="ml-1 bg-red-100 text-red-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{{ pendingCount() }}</span>
              }
            </button>
          }
        </div>
        <button
          (click)="refresh()"
          class="ml-auto flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Refresh
        </button>
      </div>

      <!-- Table -->
      <div class="w-full border border-border rounded-xl overflow-hidden">
        <table class="w-full">
          <thead class="bg-surface">
            <tr>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Job Title</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Company</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Posted By</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Location</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Type</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Date</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr>
                <td colspan="7" class="px-4 py-8 text-center text-sm text-content-muted">Loading jobs...</td>
              </tr>
            } @else if (filteredJobs().length === 0) {
              <tr>
                <td colspan="7" class="px-4 py-8 text-center text-sm text-content-muted">No jobs found.</td>
              </tr>
            } @else {
              @for (job of filteredJobs(); track job.id) {
                <tr class="border-b border-border hover:bg-surface/50 transition-colors">
                  <td class="px-4 py-3 text-sm font-medium text-content">{{ job.title }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ getCompanyDisplay(job.companyName) }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ job.postedBy || '—' }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ job.location || '—' }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ job.jobType || '—' }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ formatDate(job.createdAt) }}</td>
                  <td class="px-4 py-3">
                    <div class="flex items-center gap-2">
                      <button
                        (click)="openDrawer(job)"
                        class="border border-border rounded px-3 py-1.5 text-xs font-medium text-content hover:bg-surface transition-colors"
                      >View Details</button>
                      @if (job.moderationStatus !== 'Approved') {
                        <button
                          (click)="approveJob(job.id)"
                          class="border border-green-500 text-green-600 rounded px-3 py-1.5 text-xs hover:bg-green-50 transition-colors"
                        >Approve</button>
                      }
                      @if (job.moderationStatus !== 'Flagged') {
                        <button
                          (click)="openFlagDialog(job)"
                          class="border border-red-500 text-red-600 rounded px-3 py-1.5 text-xs hover:bg-red-50 transition-colors"
                        >Flag</button>
                      }
                    </div>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Side Drawer -->
    @if (drawerOpen()) {
      <div class="fixed inset-0 bg-black/20 z-40" (click)="drawerOpen.set(false)"></div>
      <aside class="fixed right-0 top-0 h-full w-[480px] bg-white shadow-2xl z-50 flex flex-col" role="dialog" aria-label="Job Details">
        <div class="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 class="text-lg font-semibold text-content">Job Details</h2>
          <button (click)="drawerOpen.set(false)" class="text-content-muted hover:text-content" aria-label="Close drawer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        @if (selectedJob()) {
          <div class="px-6 py-3 border-b border-border flex gap-3">
            @if (selectedJob()!.moderationStatus !== 'Approved') {
              <button
                (click)="approveJob(selectedJob()!.id); drawerOpen.set(false)"
                class="bg-primary text-white rounded px-4 py-2 text-sm font-medium hover:bg-primary-hover transition-colors"
              >Approve</button>
            }
            @if (selectedJob()!.moderationStatus !== 'Flagged') {
              <button
                (click)="openFlagDialog(selectedJob()!); drawerOpen.set(false)"
                class="border border-red-500 text-red-600 rounded px-4 py-2 text-sm hover:bg-red-50 transition-colors"
              >Flag</button>
            }
          </div>
          <div class="flex-1 overflow-y-auto px-6 py-4">
            <h3 class="text-xl font-bold text-content mb-1">{{ selectedJob()!.title }}</h3>
            <p class="text-sm text-content-secondary mb-4">{{ getCompanyDisplay(selectedJob()!.companyName) }} · {{ selectedJob()!.postedBy || 'Unknown' }}</p>
            <p class="text-[10px] uppercase tracking-widest text-content-muted mb-1">Description</p>
            <p class="text-sm text-content leading-relaxed mb-4">{{ selectedJob()!.description || 'No description provided.' }}</p>
            <div class="flex gap-4 text-sm text-content-secondary mt-4">
              @if (selectedJob()!.location) {
                <span>📍 {{ selectedJob()!.location }}</span>
              }
              @if (selectedJob()!.jobType) {
                <span>💼 {{ selectedJob()!.jobType }}</span>
              }
              @if (selectedJob()!.salaryMin) {
                <span>💰 {{ selectedJob()!.salaryMin }}–{{ selectedJob()!.salaryMax }}</span>
              }
            </div>
          </div>
        }
      </aside>
    }

    <!-- Flag Dialog -->
    @if (flagDialogOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="flagDialogOpen.set(false)">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-4">Flag this job listing</h2>
          <textarea
            [(ngModel)]="flagReason"
            placeholder="Reason for flagging"
            rows="4"
            class="border border-border rounded-lg p-3 text-sm w-full focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            aria-label="Flag reason"
          ></textarea>
          <div class="flex justify-end gap-3 mt-4">
            <button
              (click)="flagDialogOpen.set(false)"
              class="border border-border rounded px-4 py-2 text-sm hover:bg-surface transition-colors"
            >Cancel</button>
            <button
              (click)="confirmFlag()"
              class="bg-red-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-red-700 transition-colors"
            >Confirm Flag</button>
          </div>
        </div>
      </div>
    }
  `
})
export class JobsComponent implements OnInit {
  private http = inject(HttpClient);

  loading = signal(true);
  jobs = signal<AdminJob[]>([]);
  activeFilter = signal<JobFilter>('Pending');
  filterTabs: JobFilter[] = ['Pending', 'Approved', 'Flagged'];

  drawerOpen = signal(false);
  selectedJob = signal<AdminJob | null>(null);

  flagDialogOpen = signal(false);
  flagTargetJob = signal<AdminJob | null>(null);
  flagReason = '';

  pendingCount = computed(() => this.jobs().filter(j => j.moderationStatus === 'Pending').length);

  filteredJobs = computed(() =>
    this.jobs().filter(j => j.moderationStatus === this.activeFilter())
  );

  ngOnInit(): void {
    this.loadJobs();
  }

  refresh(): void {
    this.loading.set(true);
    this.loadJobs();
  }

  private loadJobs(): void {
    // Load all jobs — backend returns all statuses, we filter client-side
    this.http.get<{ data: AdminJob[] }>('/gateway/admin/jobs').subscribe({
      next: (res) => {
        this.jobs.set(Array.isArray(res.data) ? res.data : []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  openDrawer(job: AdminJob): void {
    this.selectedJob.set(job);
    this.drawerOpen.set(true);
  }

  approveJob(id: string): void {
    this.http.post(`/gateway/admin/jobs/${id}/approve`, {}).subscribe({
      next: () => this.jobs.update(jobs => jobs.map(j => j.id === id ? { ...j, moderationStatus: 'Approved' } : j)),
      error: () => {}
    });
  }

  openFlagDialog(job: AdminJob): void {
    this.flagTargetJob.set(job);
    this.flagReason = '';
    this.flagDialogOpen.set(true);
  }

  confirmFlag(): void {
    const job = this.flagTargetJob();
    if (!job) return;
    this.http.post(`/gateway/admin/jobs/${job.id}/flag`, { reason: this.flagReason }).subscribe({
      next: () => {
        this.jobs.update(jobs => jobs.map(j => j.id === job.id ? { ...j, moderationStatus: 'Flagged' } : j));
        this.flagDialogOpen.set(false);
      },
      error: () => this.flagDialogOpen.set(false)
    });
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  getCompanyDisplay(name: string): string {
    return name || 'Unknown Company';
  }
}


