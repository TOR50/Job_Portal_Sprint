import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { StatusBadgeComponent, AuthService } from '@shared';
import { WalletService } from '../../services/wallet.service';

interface RecruiterJob {
  id: string;
  title: string;
  companyName: string;
  location?: string;
  jobType?: string;
  createdAt: string;
  moderationStatus: 'Pending' | 'Approved' | 'Flagged';
  applicationCount?: number;
}

interface RecentApplication {
  id: string;
  jobTitle: string;
  applicantName?: string;
  status: string;
  appliedAt: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, StatusBadgeComponent],
  template: `
    <div>
      <!-- Header -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-3xl font-bold text-content">Dashboard</h1>
          <p class="text-sm text-content-secondary mt-1">Welcome back, {{ userName() }}. Here's your overview.</p>
        </div>
        <button
          (click)="refresh()"
          class="flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Refresh
        </button>
      </div>

      <!-- Low balance warning -->
      @if (walletService.balance() < 50) {
        <div class="bg-amber-50 border border-amber-400 rounded-lg p-4 flex items-center justify-between mt-6">
          <div class="flex items-center gap-3">
            <svg class="w-5 h-5 text-amber-600 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
            <p class="text-sm text-amber-700 font-medium">
              Your wallet balance is low ({{ walletService.balance() }} pts). Top up to continue viewing resumes.
            </p>
          </div>
          <a routerLink="/wallet" class="bg-amber-500 text-white rounded px-4 py-2 text-sm font-medium hover:bg-amber-600 transition-colors whitespace-nowrap ml-4">
            Purchase Points
          </a>
        </div>
      }

      <!-- Stat Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
        <!-- Active Jobs -->
        <div class="bg-white border border-border rounded-lg p-6 shadow-sm">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">ACTIVE JOBS</p>
          <p class="text-4xl font-bold text-content">{{ activeJobsCount() }}</p>
          <p class="text-xs text-green-600 mt-2">+2 this month</p>
        </div>

        <!-- Total Applicants -->
        <div class="bg-white border border-border rounded-lg p-6 shadow-sm">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">TOTAL APPLICANTS</p>
          <p class="text-4xl font-bold text-content">{{ totalApplicants() }}</p>
          <p class="text-xs text-green-600 mt-2">+{{ recentApplications().length }} since last week</p>
        </div>

        <!-- Wallet Balance -->
        <div class="bg-white border border-border rounded-lg p-6 shadow-sm">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">WALLET BALANCE</p>
          <p class="text-4xl font-bold text-content">{{ walletService.balance() }} pts</p>
          <a routerLink="/wallet" class="text-xs text-primary hover:underline mt-1 inline-block">Top Up →</a>
        </div>
      </div>

      <!-- Two-column layout -->
      <div class="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 mt-8">
        <!-- Recent Job Postings -->
        <div>
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold text-content">Recent Job Postings</h2>
            <a routerLink="/jobs" class="text-xs text-primary font-semibold uppercase tracking-wide hover:underline">VIEW ALL JOBS →</a>
          </div>

          @if (loading()) {
            <div class="space-y-3">
              @for (i of [1,2,3]; track i) {
                <div class="bg-white border border-border rounded-xl p-5 animate-pulse">
                  <div class="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                  <div class="h-3 bg-gray-200 rounded w-1/3"></div>
                </div>
              }
            </div>
          } @else if (recentJobs().length === 0) {
            <div class="bg-white border border-border rounded-xl p-8 text-center">
              <p class="text-sm text-content-muted">No job postings yet.</p>
              <a routerLink="/jobs/new" class="mt-3 inline-block bg-primary text-white rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary-hover">Post Your First Job</a>
            </div>
          } @else {
            @for (job of recentJobs(); track job.id) {
              <div class="bg-white border border-border rounded-xl p-5 mb-3 relative hover:shadow-md transition-shadow">
                <div class="absolute top-4 right-4">
                  <lib-status-badge [status]="job.moderationStatus" />
                </div>
                <div class="flex items-start gap-3">
                  <div class="w-10 h-10 rounded-lg bg-surface flex items-center justify-center text-content-secondary flex-shrink-0">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>
                    </svg>
                  </div>
                  <div class="flex-1 min-w-0 pr-20">
                    <p class="text-base font-semibold text-content truncate">{{ job.title }}</p>
                    <div class="flex items-center gap-3 text-xs text-content-secondary mt-1 flex-wrap">
                      @if (job.location) {
                        <span>📍 {{ job.location }}</span>
                      }
                      @if (job.jobType) {
                        <span>💼 {{ job.jobType }}</span>
                      }
                      <span>📅 {{ daysAgo(job.createdAt) }}</span>
                    </div>
                  </div>
                </div>
                <div class="mt-3 pt-3 border-t border-border flex items-center gap-4">
                  <div>
                    <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted">APPLICANTS</p>
                    <p class="text-sm font-bold text-content">{{ job.applicationCount ?? 0 }}</p>
                  </div>
                  <a [routerLink]="['/applications']" [queryParams]="{ jobId: job.id }" class="text-xs text-primary font-semibold ml-auto hover:underline">Manage →</a>
                </div>
              </div>
            }
          }
        </div>

        <!-- Recent Applications -->
        <div>
          <h2 class="text-base font-semibold text-content mb-3">Recent Applications</h2>
          @if (recentApplications().length === 0) {
            <p class="text-sm text-content-muted">No applications yet.</p>
          } @else {
            @for (app of recentApplications(); track app.id) {
              <div class="flex items-center gap-3 py-3 border-b border-border last:border-0">
                <div class="w-8 h-8 rounded-full bg-surface text-content-secondary text-xs font-bold flex items-center justify-center flex-shrink-0">
                  {{ getInitials(app.applicantName) }}
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-medium text-content truncate">{{ app.applicantName || 'Applicant' }}</p>
                  <p class="text-xs text-content-secondary truncate">{{ app.jobTitle || 'Job Application' }}</p>
                </div>
                <div class="flex flex-col items-end gap-1">
                  <p class="text-xs text-content-muted">{{ formatDate(app.appliedAt) }}</p>
                  <lib-status-badge [status]="$any(app.status)" />
                </div>
              </div>
            }
          }
        </div>
      </div>
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private http = inject(HttpClient);
  walletService = inject(WalletService);
  private authService = inject(AuthService);

  loading = signal(true);
  recentJobs = signal<RecruiterJob[]>([]);
  recentApplications = signal<RecentApplication[]>([]);

  activeJobsCount = computed(() => this.recentJobs().filter(j => j.moderationStatus === 'Approved').length);
  totalApplicants = computed(() => this.recentJobs().reduce((sum, j) => sum + (j.applicationCount ?? 0), 0));
  userName = computed(() => this.authService.currentUser()?.displayName ?? this.authService.currentUser()?.email ?? '');

  ngOnInit(): void {
    this.loadData();
    this.walletService.refreshBalance();
  }

  refresh(): void {
    this.loading.set(true);
    this.loadData();
    this.walletService.refreshBalance();
  }

  private loadData(): void {
    // Load jobs and all applications in parallel, then merge counts into jobs
    this.http.get<{ data: RecruiterJob[] }>('/gateway/jobs/my').subscribe({
      next: (jobsRes) => {
        const jobs = Array.isArray(jobsRes.data) ? jobsRes.data : [];

        this.http.get<{ data: RecentApplication[] }>('/gateway/applications/recruiter').subscribe({
          next: (appsRes) => {
            const apps = Array.isArray(appsRes.data) ? appsRes.data : [];
            // Build count map and merge into jobs
            const countMap = apps.reduce<Record<string, number>>((acc, a) => {
              const jid = (a as any).jobId;
              if (jid) acc[jid] = (acc[jid] ?? 0) + 1;
              return acc;
            }, {});
            const jobsWithCounts = jobs.map(j => ({ ...j, applicationCount: countMap[j.id] ?? 0 }));
            this.recentJobs.set(jobsWithCounts.slice(0, 5));
            this.recentApplications.set(apps.slice(0, 5));
            this.loading.set(false);
          },
          error: () => {
            this.recentJobs.set(jobs.slice(0, 5));
            this.loading.set(false);
          }
        });
      },
      error: () => this.loading.set(false)
    });
  }

  getInitials(name?: string): string {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  daysAgo(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const diff = Date.now() - d.getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return '1 day ago';
    return `${days} days ago`;
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
