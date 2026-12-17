import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ToastService } from '@shared';
import { Resume } from '@shared';

interface ResumeTemplate {
  id: string;
  name: string;
  description?: string;
  previewUrl?: string;
}

@Component({
  selector: 'app-my-resumes',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div>
      <!-- Header -->
      <div class="flex items-center justify-between mb-6">
        <h1 class="text-3xl font-bold text-content">My Resumes</h1>
        <div class="flex items-center gap-2">
          <button
            (click)="refresh()"
            class="flex items-center gap-2 border border-border rounded-lg px-4 py-2.5 text-sm hover:bg-surface transition-colors"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            Refresh
          </button>
          <a routerLink="/resumes/new" class="bg-primary text-white rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-primary-hover transition-colors">
            + Create New Resume
          </a>
        </div>
      </div>

      @if (loading()) {
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          @for (i of [1,2,3]; track i) {
            <div class="bg-white border border-border rounded-xl p-5 animate-pulse">
              <div class="h-5 bg-gray-200 rounded w-2/3 mb-3"></div>
              <div class="h-3 bg-gray-200 rounded w-1/2 mb-2"></div>
              <div class="h-3 bg-gray-200 rounded w-1/3"></div>
            </div>
          }
        </div>
      } @else if (resumes().length === 0) {
        <!-- Empty state -->
        <div class="flex flex-col items-center justify-center py-16 text-center mb-8">
          <svg class="w-16 h-16 text-content-muted mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
          <h2 class="text-lg font-semibold text-content mb-2">No resumes yet</h2>
          <p class="text-sm text-content-secondary mb-6 max-w-sm">Create your first resume to start applying for jobs.</p>
          <a routerLink="/resumes/new" class="bg-primary text-white rounded px-5 py-2.5 text-sm hover:bg-primary-hover">Create Resume</a>
        </div>
      } @else {
        <!-- Resume cards grid -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          @for (resume of resumes(); track resume.id) {
            <div class="bg-white border border-border rounded-xl p-5 hover:shadow-md transition-shadow">
              <div class="flex items-start justify-between mb-3">
                <div>
                  <p class="text-base font-semibold text-content">{{ resume.title }}</p>
                  <p class="text-xs text-content-secondary mt-0.5">{{ resume.templateId }}</p>
                </div>
                <div class="w-10 h-10 rounded-lg bg-surface flex items-center justify-center text-content-secondary flex-shrink-0">
                  <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                  </svg>
                </div>
              </div>
              <p class="text-xs text-content-muted mb-4">Updated {{ formatDate(resume.updatedAt) }}</p>
              <div class="flex items-center gap-2 flex-wrap">
                <a [routerLink]="['/resumes', resume.id, 'edit']" class="text-xs border border-border rounded px-3 py-1.5 hover:bg-surface transition-colors">
                  Edit
                </a>
                <button
                  (click)="downloadPdf(resume)"
                  class="text-xs border border-border rounded px-3 py-1.5 hover:bg-surface transition-colors"
                >
                  Download PDF
                </button>
                <button
                  (click)="confirmDelete(resume)"
                  class="text-xs border border-red-200 text-red-600 rounded px-3 py-1.5 hover:bg-red-50 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          }
        </div>
      }

      <!-- Templates section -->
      @if (templates().length > 0) {
        <div>
          <h2 class="text-base font-semibold text-content mb-4">Resume Templates</h2>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            @for (tpl of templates(); track tpl.id) {
              <div class="bg-white border border-border rounded-xl p-4 text-center hover:shadow-md transition-shadow cursor-pointer">
                <div class="w-full h-24 bg-surface rounded-lg mb-3 flex items-center justify-center text-content-muted">
                  <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                  </svg>
                </div>
                <p class="text-sm font-semibold text-content">{{ tpl.name }}</p>
                @if (tpl.description) {
                  <p class="text-xs text-content-secondary mt-0.5">{{ tpl.description }}</p>
                }
                <a routerLink="/resumes/new" class="mt-3 inline-block text-xs text-primary hover:underline">Use Template →</a>
              </div>
            }
          </div>
        </div>
      }
    </div>

    <!-- Delete Confirm Dialog -->
    @if (deleteDialogOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="deleteDialogOpen.set(false)">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-2">Delete Resume</h2>
          <p class="text-sm text-content-secondary mb-6">Are you sure you want to delete "{{ deleteTarget()?.title }}"? This cannot be undone.</p>
          <div class="flex justify-end gap-3">
            <button (click)="deleteDialogOpen.set(false)" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface">Cancel</button>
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
export class MyResumesComponent implements OnInit {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);

  loading = signal(true);
  resumes = signal<Resume[]>([]);
  templates = signal<ResumeTemplate[]>([]);
  deleteDialogOpen = signal(false);
  deleteTarget = signal<Resume | null>(null);
  deleting = signal(false);

  ngOnInit(): void {
    this.loadResumes();
    this.loadTemplates();
  }

  refresh(): void {
    this.loading.set(true);
    this.loadResumes();
  }

  private loadResumes(): void {
    this.http.get<{ data: Resume[] }>('/gateway/resumes/my').subscribe({
      next: (res) => {
        this.resumes.set(Array.isArray(res.data) ? res.data : []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  private loadTemplates(): void {
    this.http.get<{ data: ResumeTemplate[] }>('/gateway/resumes/templates').subscribe({
      next: (res) => this.templates.set(Array.isArray(res.data) ? res.data : []),
      error: () => {}
    });
  }

  downloadPdf(resume: Resume): void {
    this.http.get(`/gateway/resumes/${resume.id}/pdf`, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${resume.title}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.toastService.show('error', 'Failed to download PDF.')
    });
  }

  confirmDelete(resume: Resume): void {
    this.deleteTarget.set(resume);
    this.deleteDialogOpen.set(true);
  }

  doDelete(): void {
    const resume = this.deleteTarget();
    if (!resume) return;
    this.deleting.set(true);
    this.http.delete(`/gateway/resumes/${resume.id}`).subscribe({
      next: () => {
        this.resumes.update(rs => rs.filter(r => r.id !== resume.id));
        this.deleteDialogOpen.set(false);
        this.deleting.set(false);
        this.toastService.show('success', 'Resume deleted.');
      },
      error: () => {
        this.deleting.set(false);
        this.deleteDialogOpen.set(false);
        this.toastService.show('error', 'Failed to delete resume.');
      }
    });
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
}
