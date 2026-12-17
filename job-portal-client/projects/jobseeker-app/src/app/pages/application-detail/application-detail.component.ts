import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { StatusBadgeComponent, ToastService } from '@shared';
import { Application } from '@shared';

interface TimelineStep {
  label: string;
  status: 'completed' | 'current' | 'pending';
}

@Component({
  selector: 'app-application-detail',
  standalone: true,
  imports: [RouterLink, StatusBadgeComponent],
  template: `
    <!-- Breadcrumb -->
    <nav aria-label="breadcrumb" class="flex items-center gap-1.5 text-sm text-content-secondary mb-6">
      <a routerLink="/applications" class="hover:text-primary hover:underline">My Applications</a>
      <span class="text-content-muted">/</span>
      <span class="text-content font-medium">Application Detail</span>
    </nav>

    @if (loading()) {
      <div class="space-y-4">
        @for (i of [1,2,3]; track i) {
          <div class="h-24 bg-gray-200 rounded-xl animate-pulse"></div>
        }
      </div>
    } @else if (!application()) {
      <div class="text-center py-16">
        <p class="text-content-muted">Application not found.</p>
        <a routerLink="/applications" class="mt-4 inline-block text-primary hover:underline">← Back</a>
      </div>
    } @else {
      <!-- Header card -->
      <div class="bg-white border border-border rounded-xl p-6 mb-6">
        <div class="flex items-start justify-between gap-4">
          <div>
            <a [routerLink]="['/jobs', application()!.jobId]" class="text-xl font-bold text-content hover:text-primary hover:underline">
              {{ application()!.jobTitle || 'Job #' + application()!.jobId.slice(0, 6) }}
            </a>
            <p class="text-sm text-content-secondary mt-1">{{ application()!.companyName || 'Company' }}</p>
            <p class="text-xs text-content-muted mt-1">Applied {{ formatDate(application()!.appliedAt) }}</p>
          </div>
          <lib-status-badge [status]="application()!.status" />
        </div>
      </div>

      <!-- Status timeline stepper -->
      <div class="bg-white border border-border rounded-xl p-6 mb-6">
        <h2 class="text-base font-semibold text-content mb-6">Application Progress</h2>
        <div class="flex items-center">
          @for (step of timelineSteps(); track step.label; let last = $last) {
            <div class="flex items-center flex-1">
              <div class="flex flex-col items-center">
                <!-- Step dot -->
                @if (step.status === 'completed') {
                  <div class="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                    <svg class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">
                      <path d="M20 6 9 17l-5-5"/>
                    </svg>
                  </div>
                } @else if (step.status === 'current') {
                  <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                    <div class="w-3 h-3 rounded-full bg-white"></div>
                  </div>
                } @else {
                  <div class="w-8 h-8 rounded-full border-2 border-border bg-white flex-shrink-0"></div>
                }
                <p class="text-[10px] font-medium mt-2 text-center w-16"
                   [class.text-green-600]="step.status === 'completed'"
                   [class.text-primary]="step.status === 'current'"
                   [class.text-content-muted]="step.status === 'pending'"
                >{{ step.label }}</p>
              </div>
              <!-- Connector line -->
              @if (!last) {
                <div class="flex-1 h-0.5 mx-1 mb-5"
                     [class.bg-green-500]="step.status === 'completed'"
                     [class.bg-border]="step.status !== 'completed'"
                ></div>
              }
            </div>
          }
        </div>
      </div>

      <!-- Cover letter -->
      @if (application()!.coverLetter) {
        <div class="bg-white border border-border rounded-xl p-6 mb-6">
          <h2 class="text-base font-semibold text-content mb-3">Cover Letter</h2>
          <p class="text-sm text-content leading-relaxed whitespace-pre-wrap">{{ application()!.coverLetter }}</p>
        </div>
      }

      <!-- Action buttons -->
      <div class="flex gap-3">
        @if (application()!.status === 'Submitted') {
          <button
            (click)="withdrawDialogOpen.set(true)"
            class="border border-red-400 text-red-600 rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-red-50 transition-colors"
          >
            Withdraw Application
          </button>
        }
        @if (application()!.status === 'Rejected' || application()!.status === 'Withdrawn') {
          <a routerLink="/jobs" class="bg-primary text-white rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-primary-hover transition-colors">
            Find Similar Jobs
          </a>
        }
      </div>
    }

    <!-- Withdraw Confirm Dialog -->
    @if (withdrawDialogOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="withdrawDialogOpen.set(false)">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-2">Withdraw Application</h2>
          <p class="text-sm text-content-secondary mb-6">Are you sure you want to withdraw this application? This action cannot be undone.</p>
          <div class="flex justify-end gap-3">
            <button (click)="withdrawDialogOpen.set(false)" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface">Cancel</button>
            <button
              (click)="doWithdraw()"
              [disabled]="withdrawing()"
              class="bg-red-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50"
            >
              {{ withdrawing() ? 'Withdrawing...' : 'Withdraw' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ApplicationDetailComponent implements OnInit {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  loading = signal(true);
  application = signal<Application | null>(null);
  withdrawDialogOpen = signal(false);
  withdrawing = signal(false);

  private readonly stepOrder = ['Submitted', 'Reviewed', 'Shortlisted'];

  timelineSteps = computed((): TimelineStep[] => {
    const app = this.application();
    if (!app) return [];
    const status = app.status;

    if (status === 'Rejected') {
      return [
        { label: 'Submitted', status: 'completed' },
        { label: 'Reviewed', status: 'completed' },
        { label: 'Shortlisted', status: 'pending' },
        { label: 'Rejected', status: 'current' },
        { label: 'Withdrawn', status: 'pending' },
      ];
    }
    if (status === 'Withdrawn') {
      return [
        { label: 'Submitted', status: 'completed' },
        { label: 'Reviewed', status: 'pending' },
        { label: 'Shortlisted', status: 'pending' },
        { label: 'Rejected', status: 'pending' },
        { label: 'Withdrawn', status: 'current' },
      ];
    }

    const steps: TimelineStep[] = ['Submitted', 'Reviewed', 'Shortlisted'].map(s => {
      const idx = this.stepOrder.indexOf(s);
      const currentIdx = this.stepOrder.indexOf(status);
      if (idx < currentIdx) return { label: s, status: 'completed' };
      if (idx === currentIdx) return { label: s, status: 'current' };
      return { label: s, status: 'pending' };
    });
    steps.push({ label: 'Rejected', status: 'pending' });
    steps.push({ label: 'Withdrawn', status: 'pending' });
    return steps;
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.http.get<{ data: Application }>(`/gateway/applications/${id}`).subscribe({
      next: (res) => {
        this.application.set(res.data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  doWithdraw(): void {
    const app = this.application();
    if (!app) return;
    this.withdrawing.set(true);
    this.http.delete(`/gateway/applications/${app.id}`).subscribe({
      next: () => {
        this.application.update(a => a ? { ...a, status: 'Withdrawn' } : a);
        this.withdrawDialogOpen.set(false);
        this.withdrawing.set(false);
        this.toastService.show('success', 'Application withdrawn.');
      },
      error: () => {
        this.withdrawing.set(false);
        this.withdrawDialogOpen.set(false);
        this.toastService.show('error', 'Failed to withdraw application.');
      }
    });
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }
}
