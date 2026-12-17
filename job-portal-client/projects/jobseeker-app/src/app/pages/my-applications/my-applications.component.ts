import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { StatusBadgeComponent } from '@shared';
import { Application } from '@shared';

const REFRESH_ICON = `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>`;

type FilterTab = 'All' | 'Submitted' | 'Reviewed' | 'Shortlisted' | 'Rejected' | 'Withdrawn';

@Component({
  selector: 'app-my-applications',
  standalone: true,
  imports: [RouterLink, StatusBadgeComponent],
  template: `
    <div>
      <h1 class="text-3xl font-bold text-content mb-6">My Applications</h1>

      <!-- Filter tabs -->
      <div class="flex items-center gap-1 flex-wrap mb-6 border-b border-border">
        @for (tab of tabs; track tab) {
          <button
            (click)="activeTab.set(tab)"
            [class.border-b-2]="activeTab() === tab"
            [class.border-primary]="activeTab() === tab"
            [class.text-content]="activeTab() === tab"
            [class.font-semibold]="activeTab() === tab"
            class="px-4 py-2.5 text-sm text-content-secondary hover:text-content transition-colors flex items-center gap-1.5 -mb-px"
          >
            {{ tab }}
            <span class="text-[10px] bg-surface text-content-secondary px-1.5 py-0.5 rounded-full font-medium">
              {{ getCount(tab) }}
            </span>
          </button>
        }
        <button
          (click)="refresh()"
          class="ml-auto flex items-center gap-1.5 px-3 py-2 text-xs text-content-secondary hover:text-content border border-border rounded-lg hover:bg-surface transition-colors mb-1"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Refresh
        </button>
      </div>

      @if (loading()) {
        <div class="space-y-3">
          @for (i of [1,2,3,4]; track i) {
            <div class="bg-white border border-border rounded-xl p-4 animate-pulse">
              <div class="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
              <div class="h-3 bg-gray-200 rounded w-1/3"></div>
            </div>
          }
        </div>
      } @else {
        <!-- Active Pipelines -->
        @if (activePipeline().length > 0) {
          <div class="mb-8">
            <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted mb-3">Active Pipelines</h2>
            <div class="space-y-2">
              @for (app of activePipeline(); track app.id) {
                <a [routerLink]="['/applications', app.id]" class="flex items-center gap-4 bg-white border border-border rounded-xl p-4 hover:shadow-md transition-shadow">
                  <div class="w-10 h-10 rounded-lg bg-surface flex items-center justify-center text-content-secondary text-xs font-bold flex-shrink-0">
                    @if (app.companyName) {
                      {{ getInitials(app.companyName) }}
                    } @else {
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
                    }
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-content truncate">{{ app.jobTitle || 'Job #' + app.jobId.slice(0, 6) }}</p>
                    <p class="text-xs text-content-secondary truncate">{{ app.companyName || 'Company' }}</p>
                  </div>
                  <div class="flex items-center gap-3 flex-shrink-0">
                    <p class="text-xs text-content-muted">{{ formatDate(app.appliedAt) }}</p>
                    <lib-status-badge [status]="app.status" />
                    <svg class="w-4 h-4 text-content-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="m9 18 6-6-6-6"/>
                    </svg>
                  </div>
                </a>
              }
            </div>
          </div>
        }

        <!-- Completed Cycles -->
        @if (completedCycles().length > 0) {
          <div>
            <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted mb-3">Completed Cycles</h2>
            <div class="space-y-2">
              @for (app of completedCycles(); track app.id) {
                <a [routerLink]="['/applications', app.id]" class="flex items-center gap-4 bg-white border border-border rounded-xl p-4 hover:shadow-md transition-shadow opacity-60">
                  <div class="w-10 h-10 rounded-lg bg-surface flex items-center justify-center text-content-secondary text-xs font-bold flex-shrink-0">
                    @if (app.companyName) {
                      {{ getInitials(app.companyName) }}
                    } @else {
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
                    }
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-content truncate">{{ app.jobTitle || 'Job #' + app.jobId.slice(0, 6) }}</p>
                    <p class="text-xs text-content-secondary truncate">{{ app.companyName || 'Company' }}</p>
                  </div>
                  <div class="flex items-center gap-3 flex-shrink-0">
                    <p class="text-xs text-content-muted">{{ formatDate(app.appliedAt) }}</p>
                    <lib-status-badge [status]="app.status" />
                    <svg class="w-4 h-4 text-content-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="m9 18 6-6-6-6"/>
                    </svg>
                  </div>
                </a>
              }
            </div>
          </div>
        }

        @if (filteredApplications().length === 0) {
          <div class="flex flex-col items-center justify-center py-16 text-center">
            <svg class="w-16 h-16 text-content-muted mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
              <rect x="9" y="3" width="6" height="4" rx="1"/>
            </svg>
            <h2 class="text-lg font-semibold text-content mb-2">No applications</h2>
            <p class="text-sm text-content-secondary mb-6 max-w-sm">You haven't applied to any jobs yet.</p>
            <a routerLink="/jobs" class="bg-primary text-white rounded px-5 py-2.5 text-sm hover:bg-primary-hover">Browse Jobs</a>
          </div>
        }
      }
    </div>
  `
})
export class MyApplicationsComponent implements OnInit {
  private http = inject(HttpClient);

  loading = signal(true);
  allApplications = signal<Application[]>([]);
  activeTab = signal<FilterTab>('All');

  tabs: FilterTab[] = ['All', 'Submitted', 'Reviewed', 'Shortlisted', 'Rejected', 'Withdrawn'];

  filteredApplications = computed(() => {
    const tab = this.activeTab();
    const apps = this.allApplications();
    if (tab === 'All') return apps;
    return apps.filter(a => a.status === tab);
  });

  activePipeline = computed(() =>
    this.filteredApplications().filter(a => a.status !== 'Rejected' && a.status !== 'Withdrawn')
  );

  completedCycles = computed(() =>
    this.filteredApplications().filter(a => a.status === 'Rejected' || a.status === 'Withdrawn')
  );

  ngOnInit(): void {
    this.loadApplications();
  }

  refresh(): void {
    this.loading.set(true);
    this.loadApplications();
  }

  private loadApplications(): void {
    this.http.get<{ data: Application[] }>('/gateway/applications/my').subscribe({
      next: (res) => {
        this.allApplications.set(Array.isArray(res.data) ? res.data : []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  getCount(tab: FilterTab): number {
    const apps = this.allApplications();
    if (tab === 'All') return apps.length;
    return apps.filter(a => a.status === tab).length;
  }

  getInitials(name?: string): string {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
}

