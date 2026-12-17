import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuditLog } from '@shared';

interface ModerationJob {
  id: string;
  title: string;
  companyName: string;
  flagReason?: string;
  recruiterId?: string;
  postedBy?: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div>
      <!-- Header -->
      <div class="flex items-start justify-between">
        <div>
          <h1 class="text-3xl font-bold text-content">System Overview</h1>
          <p class="text-sm text-content-secondary mt-1">Live snapshots from the last 24 hours.</p>
        </div>
        <div class="flex items-center gap-3">
          <button
            (click)="refresh()"
            class="flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            Refresh
          </button>
          <button (click)="downloadReport()" class="text-xs font-semibold text-primary hover:underline uppercase tracking-wide">
            DOWNLOAD REPORT ↓
          </button>
        </div>
      </div>

      <!-- Stat Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8 items-stretch">
        <!-- Total Users -->
        <div class="bg-white border border-border rounded-lg p-6 shadow-sm flex flex-col">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">TOTAL USERS</p>
          <p class="text-4xl font-bold text-content">{{ totalUsers() }}</p>
          <p class="text-xs text-content-muted mt-2">Registered accounts on platform</p>
        </div>

        <!-- Pending Jobs -->
        <div class="bg-white border border-border rounded-lg p-6 shadow-sm flex flex-col">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">PENDING JOBS</p>
          <p class="text-4xl font-bold text-red-600">{{ pendingJobs().length }}</p>
          @if (pendingJobs().length > 0) {
            <span class="inline-block w-fit bg-red-100 text-red-600 text-[10px] font-bold px-2 py-0.5 rounded uppercase mt-2">NEEDS REVIEW</span>
          } @else {
            <span class="inline-block w-fit bg-green-100 text-green-600 text-[10px] font-bold px-2 py-0.5 rounded uppercase mt-2">ALL CLEAR</span>
          }
          <p class="text-xs text-content-muted mt-2">Jobs awaiting moderation</p>
        </div>

        <!-- Total Revenue -->
        <div class="bg-white border border-border rounded-lg p-6 shadow-sm flex flex-col">
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">TOTAL REVENUE</p>
          <p class="text-4xl font-bold text-content">{{ revenueDisplay() }}</p>
          <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mt-3">LAST 30 DAYS</p>
          <div class="mt-1">
            <div class="h-1.5 bg-border rounded-full">
              <div class="h-1.5 bg-primary rounded-full transition-all" [style.width]="revenueProgressWidth()"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Two-column layout -->
      <div class="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 mt-8">
        <!-- Job Moderation Queue -->
        <div>
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold text-content">Job Moderation Queue</h2>
            <span
              class="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase"
              [class]="pendingJobs().length > 0 ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'"
            >
              {{ pendingJobs().length }} PENDING
            </span>
          </div>

          <div class="w-full border border-border rounded-lg overflow-hidden">
            <!-- Table header -->
            <div class="grid grid-cols-[1fr_auto_auto] bg-surface text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 gap-4">
              <span>COMPANY &amp; ROLE</span>
              <span>POSTED BY</span>
              <span>ACTIONS</span>
            </div>

            @if (loading()) {
              <div class="px-4 py-8 text-center text-sm text-content-muted">Loading...</div>
            } @else if (pendingJobs().length === 0) {
              <div class="px-4 py-8 text-center text-sm text-content-muted">No pending jobs in the queue.</div>
            } @else {
              @for (job of pendingJobs(); track job.id) {
                <div class="flex items-center px-4 py-3.5 border-b border-border last:border-0 hover:bg-surface gap-3">
                  <div
                    class="w-9 h-9 rounded-lg flex items-center justify-center text-white text-sm font-bold mr-1 flex-shrink-0"
                    [style.background-color]="getCompanyColor(job.companyName)"
                  >
                    {{ (job.companyName || '?')[0].toUpperCase() }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-content truncate">{{ job.companyName || 'Unknown Company' }}</p>
                    <p class="text-xs text-content-secondary truncate">{{ job.title }}</p>
                  </div>
                  <span class="text-xs text-content-muted whitespace-nowrap">
                    {{ job.postedBy || '—' }}
                  </span>
                  <div class="flex items-center gap-2 flex-shrink-0">
                    <button
                      (click)="rejectJob(job.id)"
                      class="border border-border rounded px-3 py-1.5 text-xs font-medium text-content hover:bg-surface transition-colors"
                    >Flag</button>
                    <button
                      (click)="approveJob(job.id)"
                      class="bg-primary text-white rounded px-3 py-1.5 text-xs font-medium hover:bg-primary-hover transition-colors"
                    >Approve</button>
                  </div>
                </div>
              }
            }

            <div class="text-center py-3 border-t border-border">
              <a routerLink="/jobs" class="text-xs font-semibold text-primary hover:underline uppercase tracking-wide">
                VIEW ALL JOB LISTINGS →
              </a>
            </div>
          </div>
        </div>

        <!-- Right column -->
        <div class="flex flex-col gap-6">
          <!-- Revenue Chart Card -->
          <div class="bg-blue-50 rounded-xl p-6 border border-blue-100">
            <p class="text-[10px] tracking-widest uppercase text-blue-600 mb-4 font-semibold">REVENUE (LAST 30 DAYS)</p>
            <div class="flex items-end gap-1 h-[80px] mb-4">
              @if (revenueBars().length > 0) {
                @for (bar of revenueBars(); track $index) {
                  <div
                    class="flex-1 rounded-t transition-all"
                    [style.height.%]="bar"
                    [class]="$index === revenueBars().length - 1 ? 'bg-primary' : 'bg-primary/30'"
                  ></div>
                }
              } @else {
                <div class="flex-1 flex items-center justify-center text-content-muted text-xs">No data</div>
              }
            </div>
            <div class="flex items-end justify-between">
              <div>
                <p class="text-xs text-content-secondary">Total Revenue</p>
                <p class="text-2xl font-bold text-content">{{ revenueDisplay() }}</p>
              </div>
              @if (revenueCount() > 0) {
                <span class="text-xs text-green-600 font-medium">{{ revenueCount() }} transactions</span>
              }
            </div>
          </div>

          <!-- Recent Audit Logs -->
          <div>
            <h3 class="text-base font-semibold text-content mb-3">Recent Audit Logs</h3>
            @if (recentLogs().length === 0) {
              <p class="text-sm text-content-muted">No recent audit logs.</p>
            } @else {
              @for (log of recentLogs(); track log.id) {
                <div class="flex items-start gap-3 py-3 border-b border-border last:border-0">
                  <div class="w-8 h-8 rounded-full bg-surface flex items-center justify-center flex-shrink-0">
                    <svg class="w-4 h-4 text-content-secondary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    </svg>
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-content">{{ log.action }}</p>
                    <p class="text-xs text-content-muted truncate">{{ log.adminName || 'Admin' }} · {{ formatTime(log.createdAt) }}</p>
                  </div>
                </div>
              }
            }
            <a routerLink="/audit-logs" class="text-xs font-semibold text-primary hover:underline uppercase tracking-wide mt-2 block">
              VIEW ALL LOGS →
            </a>
          </div>
        </div>
      </div>
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private http = inject(HttpClient);

  loading = signal(true);
  totalUsers = signal(0);
  pendingJobs = signal<ModerationJob[]>([]);
  recentLogs = signal<AuditLog[]>([]);
  revenueDisplay = signal('₹0');
  revenueProgressWidth = signal('0%');
  revenueCount = signal(0);
  revenueBars = signal<number[]>([]);

  activeUsersTrend = signal('');

  ngOnInit(): void {
    this.loadData();
  }

  refresh(): void {
    this.loading.set(true);
    this.loadData();
  }

  private loadData(): void {
    // Load users count
    this.http.get<{ data: unknown[]; meta?: { total?: number } }>('/gateway/admin/users?limit=1&page=1').subscribe({
      next: (res) => {
        const total = (res as any).meta?.total ?? (Array.isArray(res.data) ? res.data.length : 0);
        this.totalUsers.set(total);
      },
      error: () => {}
    });

    // Load pending jobs
    this.http.get<{ data: ModerationJob[] }>('/gateway/admin/jobs/moderation-queue').subscribe({
      next: (res) => {
        this.pendingJobs.set(Array.isArray(res.data) ? res.data : []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });

    // Load recent audit logs
    this.http.get<{ data: AuditLog[] }>('/gateway/admin/audit-logs?limit=5&page=1').subscribe({
      next: (res) => this.recentLogs.set(Array.isArray(res.data) ? res.data.slice(0, 5) : []),
      error: () => {}
    });

    // Load revenue data (last 30 days)
    this.http.get<{ data: { date: string; totalAmount: number; count: number }[] }>(
      '/gateway/admin/reports/revenue?days=30'
    ).subscribe({
      next: (res) => {
        const items = Array.isArray(res.data) ? res.data : [];
        const total = items.reduce((sum, d) => sum + (d.totalAmount ?? 0), 0);
        const txCount = items.reduce((sum, d) => sum + (d.count ?? 0), 0);

        this.revenueDisplay.set(this.formatCurrency(total));
        this.revenueCount.set(txCount);

        // Build bar chart data (last 30 days, fill missing days with 0)
        if (items.length > 0) {
          const maxAmount = Math.max(...items.map(d => d.totalAmount ?? 0));
          const bars = items.slice(-30).map(d =>
            maxAmount > 0 ? Math.max(5, Math.round(((d.totalAmount ?? 0) / maxAmount) * 100)) : 5
          );
          this.revenueBars.set(bars);
        }

        // Progress bar: assume monthly target is 2x current revenue or at least 50k
        const target = Math.max(total * 2, 50000);
        const pct = Math.min(100, Math.round((total / target) * 100));
        this.revenueProgressWidth.set(pct + '%');
      },
      error: () => {}
    });
  }

  approveJob(id: string): void {
    this.http.post(`/gateway/admin/jobs/${id}/approve`, {}).subscribe({
      next: () => this.pendingJobs.update(jobs => jobs.filter(j => j.id !== id)),
      error: () => {}
    });
  }

  rejectJob(id: string): void {
    this.http.post(`/gateway/admin/jobs/${id}/flag`, {}).subscribe({
      next: () => this.pendingJobs.update(jobs => jobs.filter(j => j.id !== id)),
      error: () => {}
    });
  }

  downloadReport(): void {
    // Build a simple CSV from revenue data
    this.http.get<{ data: { date: string; totalAmount: number; count: number }[] }>(
      '/gateway/admin/reports/revenue'
    ).subscribe({
      next: (res) => {
        const items = Array.isArray(res.data) ? res.data : [];
        const rows = [['Date', 'Total Amount (INR)', 'Transactions']];
        items.forEach(d => rows.push([
          new Date(d.date).toLocaleDateString('en-US'),
          d.totalAmount.toFixed(2),
          d.count.toString()
        ]));
        const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `revenue-report-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => {}
    });
  }

  getCompanyColor(name: string): string {
    const colors = ['#3B82F6', '#8B5CF6', '#F97316', '#10B981', '#EF4444', '#EC4899'];
    let hash = 0;
    for (let i = 0; i < (name || '').length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  }

  formatCurrency(amount: number): string {
    if (amount >= 100000) return '₹' + (amount / 100000).toFixed(1) + 'L';
    if (amount >= 1000) return '₹' + (amount / 1000).toFixed(1) + 'k';
    return '₹' + amount.toFixed(0);
  }

  formatTime(dateStr: string): string {
    const date = new Date(dateStr);
    const diff = Date.now() - date.getTime();
    const hours = Math.floor(diff / 3600000);
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(diff / 86400000);
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

