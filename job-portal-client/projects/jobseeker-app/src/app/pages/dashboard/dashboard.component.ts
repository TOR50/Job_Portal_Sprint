import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { StatusBadgeComponent } from '@shared';
import { Application } from '@shared';
import { Job } from '@shared';
import { AuthService } from '@shared';

@Component({
  selector: 'app-jobseeker-dashboard',
  standalone: true,
  imports: [RouterLink, StatusBadgeComponent],
  template: `
    <div>
      <!-- Header -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-3xl font-bold text-content">Dashboard</h1>
          <p class="text-sm text-content-secondary mt-1">Welcome back, {{ userName() }}.</p>
        </div>
        <button
          (click)="refresh()"
          class="flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Refresh
        </button>
      </div>

      <!-- Complete Your Profile Banner -->
      @if (resumes().length === 0) {
        <div class="bg-primary text-white rounded-xl p-6 mt-6 flex items-center justify-between">
          <div>
            <p class="font-semibold text-base">Complete Your Profile</p>
            <p class="text-sm text-white/70 mt-1">Create a resume to start applying for jobs.</p>
          </div>
          <a routerLink="/resumes/new" class="bg-white text-primary rounded-lg px-4 py-2 text-sm font-semibold hover:bg-surface transition-colors flex-shrink-0">
            Create Resume
          </a>
        </div>
      }

      <!-- Stat Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
        <div class="bg-white border border-border rounded-lg p-5 shadow-sm">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">Total Applications</p>
          <p class="text-3xl font-bold text-content">{{ totalApplications() }}</p>
        </div>
        <div class="bg-white border border-border rounded-lg p-5 shadow-sm">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">Shortlisted</p>
          <p class="text-3xl font-bold text-content">{{ shortlistedCount() }}</p>
        </div>
        <div class="bg-white border border-border rounded-lg p-5 shadow-sm">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">Under Review</p>
          <p class="text-3xl font-bold text-content">{{ underReviewCount() }}</p>
        </div>
        <div class="bg-white border border-border rounded-lg p-5 shadow-sm">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">Saved Jobs</p>
          <p class="text-3xl font-bold text-content">0</p>
        </div>
      </div>

      <!-- Two-column layout -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
        <!-- Recommended Jobs -->
        <div>
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold text-content">Recommended Jobs</h2>
            <a routerLink="/jobs" class="text-xs text-primary font-semibold uppercase tracking-wide hover:underline">VIEW ALL →</a>
          </div>

          @if (jobsLoading()) {
            <div class="grid grid-cols-2 gap-3">
              @for (i of [1,2,3,4]; track i) {
                <div class="bg-white border border-border rounded-xl p-4 animate-pulse">
                  <div class="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div class="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
              }
            </div>
          } @else {
            <div class="grid grid-cols-2 gap-3">
              @for (job of recommendedJobs(); track job.id) {
                <a [routerLink]="['/jobs', job.id]" class="bg-white border border-border rounded-xl p-4 hover:shadow-md transition-shadow block">
                  <div class="w-9 h-9 rounded-lg bg-surface flex items-center justify-center text-content-secondary mb-3">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>
                    </svg>
                  </div>
                  <p class="text-sm font-semibold text-content line-clamp-1">{{ job.title }}</p>
                  <p class="text-xs text-content-secondary mt-0.5 line-clamp-1">{{ job.companyName || job.company?.name || 'Company' }}</p>
                  @if (job.location) {
                    <p class="text-xs text-content-muted mt-0.5">📍 {{ job.location }}</p>
                  }
                  @if (job.jobType) {
                    <span class="inline-block mt-2 text-[10px] bg-surface text-content-secondary px-2 py-0.5 rounded-full">{{ job.jobType }}</span>
                  }
                </a>
              }
            </div>
          }
        </div>

        <!-- Recent Applications -->
        <div>
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold text-content">Recent Applications</h2>
            <a routerLink="/applications" class="text-xs text-primary font-semibold uppercase tracking-wide hover:underline">VIEW ALL →</a>
          </div>

          @if (appsLoading()) {
            <div class="space-y-3">
              @for (i of [1,2,3]; track i) {
                <div class="bg-white border border-border rounded-xl p-4 animate-pulse">
                  <div class="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                  <div class="h-3 bg-gray-200 rounded w-1/3"></div>
                </div>
              }
            </div>
          } @else if (recentApplications().length === 0) {
            <div class="bg-white border border-border rounded-xl p-8 text-center">
              <p class="text-sm text-content-muted">No applications yet.</p>
              <a routerLink="/jobs" class="mt-3 inline-block text-primary text-sm hover:underline">Browse Jobs →</a>
            </div>
          } @else {
            <div class="space-y-2">
              @for (app of recentApplications(); track app.id) {
                <a [routerLink]="['/applications', app.id]" class="flex items-center gap-3 bg-white border border-border rounded-xl p-4 hover:shadow-md transition-shadow">
                  <div class="w-9 h-9 rounded-lg bg-surface flex items-center justify-center text-content-secondary flex-shrink-0 text-xs font-bold">
                    @if (app.companyName) {
                      {{ getInitials(app.companyName) }}
                    } @else {
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
                    }
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-content truncate">{{ app.jobTitle || ('Job #' + app.jobId.slice(0, 6)) }}</p>
                    <p class="text-xs text-content-secondary truncate">{{ app.companyName || 'Company' }}</p>
                  </div>
                  <lib-status-badge [status]="app.status" />
                </a>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `
})
export class JobSeekerDashboardComponent implements OnInit {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  jobsLoading = signal(true);
  appsLoading = signal(true);
  recommendedJobs = signal<Job[]>([]);
  recentApplications = signal<Application[]>([]);
  resumes = signal<{ id: string }[]>([]);

  allApplications = signal<Application[]>([]);

  userName = computed(() => this.authService.currentUser()?.displayName ?? this.authService.currentUser()?.email ?? '');
  totalApplications = computed(() => this.allApplications().length);
  shortlistedCount = computed(() => this.allApplications().filter(a => a.status === 'Shortlisted').length);
  underReviewCount = computed(() => this.allApplications().filter(a => a.status === 'Reviewed' || a.status === 'Submitted').length);

  ngOnInit(): void {
    this.loadJobs();
    this.loadApplications();
    this.loadResumes();
  }

  refresh(): void {
    this.jobsLoading.set(true);
    this.appsLoading.set(true);
    this.loadJobs();
    this.loadApplications();
    this.loadResumes();
  }

  private loadJobs(): void {
    this.http.get<{ data: Job[] }>('/gateway/jobs/search?limit=4').subscribe({
      next: (res) => {
        const items = Array.isArray(res.data) ? res.data : [];
        this.recommendedJobs.set(items.slice(0, 4));
        this.jobsLoading.set(false);
      },
      error: () => this.jobsLoading.set(false)
    });
  }

  private loadApplications(): void {
    this.http.get<{ data: Application[] }>('/gateway/applications/my?limit=200').subscribe({
      next: (res) => {
        const items = Array.isArray(res.data) ? res.data : [];
        this.allApplications.set(items);
        this.recentApplications.set(items.slice(0, 5));
        this.appsLoading.set(false);
      },
      error: () => this.appsLoading.set(false)
    });
  }

  private loadResumes(): void {
    this.http.get<{ data: { id: string }[] }>('/gateway/resumes/my').subscribe({
      next: (res) => this.resumes.set(Array.isArray(res.data) ? res.data : []),
      error: () => {}
    });
  }

  getInitials(name?: string): string {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}
