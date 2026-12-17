import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { StatusBadgeComponent, ToastService, NotificationService } from '@shared';
import { Application } from '@shared';
import { Resume } from '@shared';
import { WalletService } from '../../services/wallet.service';

interface ContactInfo {
  email?: string;
  phone?: string;
}

@Component({
  selector: 'app-application-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, StatusBadgeComponent],
  template: `
    <div>
      <!-- Breadcrumb -->
      <nav aria-label="breadcrumb" class="flex items-center gap-1.5 text-sm text-content-secondary mb-6">
        <a routerLink="/applications" class="hover:text-primary hover:underline">Applications</a>
        <span class="text-content-muted">/</span>
        <span class="text-content font-medium">Application Detail</span>
      </nav>

      @if (loading()) {
        <div class="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-8">
          <div class="space-y-4">
            @for (i of [1,2,3]; track i) {
              <div class="h-16 bg-gray-200 rounded-lg animate-pulse"></div>
            }
          </div>
          <div class="h-64 bg-gray-200 rounded-lg animate-pulse"></div>
        </div>
      } @else if (!application()) {
        <div class="text-center py-16">
          <p class="text-content-muted">Application not found.</p>
          <a routerLink="/applications" class="mt-4 inline-block text-primary hover:underline">← Back to Applications</a>
        </div>
      } @else {
        <div class="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-8">
          <!-- Left panel -->
          <div>
            <div class="bg-white border border-border rounded-xl p-6 mb-6">
              <!-- Applicant info -->
              <div class="flex items-center gap-4 mb-4">
                <div class="w-14 h-14 rounded-full bg-primary/10 text-primary text-lg font-bold flex items-center justify-center flex-shrink-0">
                  @if (application()!.applicantName || application()!.jobSeekerEmail) {
                    {{ getInitials(application()!.applicantName || application()!.jobSeekerEmail) }}
                  } @else {
                    <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  }
                </div>
                <div>
                  <h1 class="text-xl font-bold text-content">
                    {{ application()!.applicantName || (application()!.jobSeekerEmail ? application()!.jobSeekerEmail!.split('@')[0] : 'Applicant #' + application()!.id.slice(0, 6)) }}
                  </h1>
                  <p class="text-sm text-content-secondary">Applied {{ formatDate(application()!.appliedAt) }}</p>
                </div>
                <div class="ml-auto">
                  <lib-status-badge [status]="application()!.status" />
                </div>
              </div>

              <p class="text-sm text-content-secondary mb-4">
                <span class="font-medium text-content">Job:</span> {{ application()!.jobTitle || 'Job #' + application()!.jobId.slice(0, 6) }}
              </p>

              <!-- Action buttons -->
              <div class="flex flex-wrap gap-2 mb-4">
                @if (application()!.status !== 'Shortlisted' && application()!.status !== 'Rejected') {
                  <button
                    (click)="updateStatus('Shortlisted')"
                    [disabled]="actionLoading()"
                    class="bg-green-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                  >
                    Shortlist
                  </button>
                }
                @if (application()!.status !== 'Rejected') {
                  <button
                    (click)="confirmReject()"
                    [disabled]="actionLoading()"
                    class="border border-red-400 text-red-600 rounded-lg px-4 py-2 text-sm font-medium hover:bg-red-50 disabled:opacity-50 transition-colors"
                  >
                    Reject
                  </button>
                }
                @if (!contactUnlocked()) {
                  <button
                    (click)="confirmUnlockContact()"
                    [disabled]="actionLoading()"
                    class="border border-primary text-primary rounded-lg px-4 py-2 text-sm font-medium hover:bg-primary/5 disabled:opacity-50 transition-colors"
                  >
                    🔓 Unlock Contact (20 pts)
                  </button>
                }
              </div>

              <!-- Unlocked contact info -->
              @if (contactUnlocked() && contactInfo()) {
                <div class="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                  <p class="text-xs font-semibold text-green-700 uppercase tracking-wide mb-2">Contact Information</p>
                  @if (contactInfo()!.email) {
                    <p class="text-sm text-content">📧 {{ contactInfo()!.email }}</p>
                  }
                  @if (contactInfo()!.phone) {
                    <p class="text-sm text-content mt-1">📞 {{ contactInfo()!.phone }}</p>
                  }
                </div>
              }

              <!-- Cover Letter -->
              @if (application()!.coverLetter) {
                <div>
                  <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-2">Cover Letter</p>
                  <p class="text-sm text-content leading-relaxed whitespace-pre-wrap">{{ application()!.coverLetter }}</p>
                </div>
              }
            </div>
          </div>

          <!-- Right panel: Resume -->
          <div>
            @if (resume()) {
              <div class="bg-white border border-border rounded-xl p-6">
                <h2 class="text-base font-semibold text-content mb-4">Resume</h2>

                <!-- Summary -->
                @if (resume()!.summary) {
                  <div class="mb-4">
                    <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-1">Summary</p>
                    <p class="text-sm text-content leading-relaxed">{{ resume()!.summary }}</p>
                  </div>
                }

                <!-- Experience -->
                @if (resume()!.experiences.length) {
                  <div class="mb-4">
                    <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-2">Experience</p>
                    @for (exp of resume()!.experiences; track $index) {
                      <div class="mb-3 pb-3 border-b border-border last:border-0">
                        <p class="text-sm font-semibold text-content">{{ exp.jobTitle }}</p>
                        <p class="text-xs text-content-secondary">{{ exp.company }} · {{ formatResumeDate(exp.startDate) }} – {{ exp.current ? 'Present' : formatResumeDate(exp.endDate) }}</p>
                        @if (exp.description) {
                          <p class="text-xs text-content-secondary mt-1">{{ exp.description }}</p>
                        }
                      </div>
                    }
                  </div>
                }

                <!-- Education -->
                @if (resume()!.educations.length) {
                  <div class="mb-4">
                    <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-2">Education</p>
                    @for (edu of resume()!.educations; track $index) {
                      <div class="mb-2">
                        <p class="text-sm font-semibold text-content">{{ edu.degree }} in {{ edu.fieldOfStudy }}</p>
                        <p class="text-xs text-content-secondary">{{ edu.institution }} · {{ formatResumeDate(edu.startDate) }} – {{ edu.current ? 'Present' : formatResumeDate(edu.endDate) }}</p>
                      </div>
                    }
                  </div>
                }

                <!-- Skills -->
                @if (resume()!.skills.length) {
                  <div class="mb-4">
                    <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-2">Skills</p>
                    <div class="flex flex-wrap gap-2">
                      @for (skill of resume()!.skills; track $index) {
                        <span class="bg-surface text-content text-xs px-2.5 py-1 rounded-full">{{ skill.name }}</span>
                      }
                    </div>
                  </div>
                }

                <!-- Projects -->
                @if (resume()!.projects.length) {
                  <div class="mb-4">
                    <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-2">Projects</p>
                    @for (proj of resume()!.projects; track $index) {
                      <div class="mb-2">
                        <p class="text-sm font-semibold text-content">{{ proj.name }}</p>
                        <p class="text-xs text-content-secondary">{{ proj.description }}</p>
                      </div>
                    }
                  </div>
                }

                <!-- Certifications -->
                @if (resume()!.certifications?.length) {
                  <div>
                    <p class="text-[10px] font-semibold uppercase tracking-widest text-content-muted mb-2">Certifications</p>
                    <ul class="list-disc list-inside space-y-1">
                      @for (cert of resume()!.certifications!; track $index) {
                        <li class="text-sm text-content">{{ cert }}</li>
                      }
                    </ul>
                  </div>
                }
              </div>
            } @else {
              <div class="bg-white border border-border rounded-xl p-6 text-center">
                <p class="text-sm text-content-muted">No resume attached to this application.</p>
              </div>
            }
          </div>
        </div>
      }
    </div>

    <!-- Reject Confirm Dialog -->
    @if (rejectDialogOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="rejectDialogOpen.set(false)">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-2">Reject Application</h2>
          <p class="text-sm text-content-secondary mb-6">Are you sure you want to reject this application? This action cannot be undone.</p>
          <div class="flex justify-end gap-3">
            <button (click)="rejectDialogOpen.set(false)" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface">Cancel</button>
            <button (click)="doReject()" class="bg-red-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-red-700">Reject</button>
          </div>
        </div>
      </div>
    }

    <!-- Unlock Contact Confirm Dialog -->
    @if (unlockDialogOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="unlockDialogOpen.set(false)">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-2">Unlock Contact Information</h2>
          <p class="text-sm text-content-secondary mb-6">
            This will deduct <strong>20 points</strong> from your wallet to reveal the applicant's contact details.
          </p>
          <div class="flex justify-end gap-3">
            <button (click)="unlockDialogOpen.set(false)" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface">Cancel</button>
            <button (click)="doUnlockContact()" class="bg-primary text-white rounded px-4 py-2 text-sm font-medium hover:bg-primary-hover">Confirm (20 pts)</button>
          </div>
        </div>
      </div>
    }
  `
})
export class RecruiterApplicationDetailComponent implements OnInit {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  private notificationService = inject(NotificationService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private walletService = inject(WalletService);

  loading = signal(true);
  actionLoading = signal(false);
  application = signal<Application | null>(null);
  resume = signal<Resume | null>(null);
  contactUnlocked = signal(false);
  contactInfo = signal<ContactInfo | null>(null);

  rejectDialogOpen = signal(false);
  unlockDialogOpen = signal(false);

  private storageKey(appId: string): string {
    return `unlocked_contact_${appId}`;
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.loadApplication(id);
  }

  private loadApplication(id: string): void {
    this.http.get<{ data: Application }>(`/gateway/applications/${id}`).subscribe({
      next: (res) => {
        this.application.set(res.data);
        this.loading.set(false);
        if (res.data?.resumeId) {
          this.loadResume(res.data.resumeId);
        }
        // Restore unlock state from localStorage
        const stored = localStorage.getItem(this.storageKey(id));
        if (stored === 'true' && res.data) {
          this.contactUnlocked.set(true);
          this.contactInfo.set({
            email: res.data.jobSeekerEmail || undefined,
            phone: res.data.phoneNumber || undefined
          });
        }
      },
      error: () => this.loading.set(false)
    });
  }

  private loadResume(resumeId: string): void {
    this.http.get<{ data: Resume }>(`/gateway/resumes/${resumeId}/view`).subscribe({
      next: (res) => this.resume.set(res.data),
      error: () => {}
    });
  }

  updateStatus(newStatus: 'Shortlisted' | 'Reviewed'): void {
    const app = this.application();
    if (!app) return;
    this.actionLoading.set(true);
    this.http.patch(`/gateway/applications/${app.id}/status`, { newStatus }).subscribe({
      next: () => {
        this.application.update(a => a ? { ...a, status: newStatus } : a);
        this.actionLoading.set(false);
        this.toastService.show('success', `Application ${newStatus.toLowerCase()}.`);
        if (newStatus === 'Shortlisted') {
          this.notificationService.push(`Candidate shortlisted for ${app.jobTitle || 'the job'}.`, 'success');
        }
      },
      error: () => {
        this.actionLoading.set(false);
        this.toastService.show('error', 'Failed to update status.');
      }
    });
  }

  confirmReject(): void {
    this.rejectDialogOpen.set(true);
  }

  doReject(): void {
    const app = this.application();
    if (!app) return;
    this.actionLoading.set(true);
    this.http.patch(`/gateway/applications/${app.id}/status`, { newStatus: 'Rejected' }).subscribe({
      next: () => {
        this.application.update(a => a ? { ...a, status: 'Rejected' } : a);
        this.rejectDialogOpen.set(false);
        this.actionLoading.set(false);
        this.toastService.show('success', 'Application rejected.');
        this.notificationService.push('Application rejected.', 'info');
      },
      error: () => {
        this.rejectDialogOpen.set(false);
        this.actionLoading.set(false);
        this.toastService.show('error', 'Failed to reject application.');
      }
    });
  }

  confirmUnlockContact(): void {
    this.unlockDialogOpen.set(true);
  }

  doUnlockContact(): void {
    const app = this.application();
    if (!app) return;
    this.unlockDialogOpen.set(false);
    this.actionLoading.set(true);

    // Backend expects { jobSeekerId }
    this.http.post<{ data: { jobSeekerId: string; message: string } }>(
      '/gateway/payments/wallet/unlock-contact',
      { jobSeekerId: app.jobSeekerId }
    ).subscribe({
      next: () => {
        this.contactUnlocked.set(true);
        // Show contact info already stored on the application entity
        this.contactInfo.set({
          email: app.jobSeekerEmail || undefined,
          phone: app.phoneNumber || undefined
        });
        // Persist unlock state so it survives page refresh
        localStorage.setItem(this.storageKey(app.id), 'true');
        this.actionLoading.set(false);
        // Refresh wallet balance immediately
        this.walletService.refreshBalance();
        this.toastService.show('success', 'Contact information unlocked.');
        this.notificationService.push('Contact info unlocked. 20 points deducted.', 'success');
      },
      error: (err: HttpErrorResponse) => {
        this.actionLoading.set(false);
        if (err.status === 402) {
          this.toastService.show('error', 'Insufficient balance. Top up your wallet to unlock contact info.');
        } else {
          this.toastService.show('error', 'Failed to unlock contact information.');
        }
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
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  /** Format raw ISO or "YYYY-MM" dates to "Month YYYY" */
  formatResumeDate(value?: string | null): string {
    if (!value) return '';
    if (/^\d{4}-\d{2}$/.test(value)) {
      const [year, month] = value.split('-');
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const idx = parseInt(month, 10) - 1;
      if (idx < 0 || idx > 11) return value;
      return `${months[idx]} ${year}`;
    }
    try {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      }
    } catch { /* fall through */ }
    return value;
  }
}
