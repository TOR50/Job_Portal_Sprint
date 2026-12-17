import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ToastService, AuthService } from '@shared';
import { Job } from '@shared';

interface CompanyReview {
  id: string;
  rating: number;
  comment: string;
  reviewerName?: string;
  createdAt: string;
}

@Component({
  selector: 'app-job-detail',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <!-- Breadcrumb -->
    <nav aria-label="breadcrumb" class="flex items-center gap-1.5 text-sm text-content-secondary mb-6">
      <a routerLink="/jobs" class="hover:text-primary hover:underline">Jobs</a>
      <span class="text-content-muted">/</span>
      <span class="text-content font-medium">{{ job()?.title || 'Job Detail' }}</span>
    </nav>

    @if (loading()) {
      <div class="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
        <div class="space-y-4">
          @for (i of [1,2,3]; track i) {
            <div class="h-20 bg-gray-200 rounded-lg animate-pulse"></div>
          }
        </div>
        <div class="h-64 bg-gray-200 rounded-lg animate-pulse"></div>
      </div>
    } @else if (!job()) {
      <div class="text-center py-16">
        <p class="text-content-muted">Job not found.</p>
        <a routerLink="/jobs" class="mt-4 inline-block text-primary hover:underline">← Back to Jobs</a>
      </div>
    } @else {
      <div class="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
        <!-- Left column -->
        <div>
          <!-- Title + meta -->
          <div class="bg-white border border-border rounded-xl p-6 mb-6">
            <h1 class="text-2xl font-bold text-content mb-2">{{ job()!.title }}</h1>
            <div class="flex flex-wrap items-center gap-3 text-sm text-content-secondary mb-4">
              <span>{{ job()!.companyName || job()!.company?.name || 'Company' }}</span>
              @if (job()!.location) { <span>📍 {{ job()!.location }}</span> }
              <span class="bg-surface text-content-secondary px-2.5 py-0.5 rounded-full text-xs">{{ job()!.jobType }}</span>
              @if (job()!.salaryMin || job()!.salaryMax) {
                <span>₹{{ job()!.salaryMin?.toLocaleString() }}{{ job()!.salaryMax ? ' – ₹' + job()!.salaryMax!.toLocaleString() : '' }}</span>
              }
            </div>
            <p class="text-xs text-content-muted">Posted {{ daysAgo(job()!.createdAt) }}</p>
          </div>

          <!-- Description -->
          <div class="bg-white border border-border rounded-xl p-6 mb-6">
            <h2 class="text-base font-semibold text-content mb-3">Job Description</h2>
            <p class="text-sm text-content leading-relaxed whitespace-pre-wrap">{{ job()!.description }}</p>
          </div>

          <!-- Company Info -->
          <div class="bg-white border border-border rounded-xl p-6 mb-6">
            <h2 class="text-base font-semibold text-content mb-3">About {{ job()!.companyName || job()!.company?.name || 'Company' }}</h2>
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-lg bg-surface flex items-center justify-center text-content-secondary font-bold">
                {{ getInitials(job()!.companyName || job()!.company?.name) }}
              </div>
              <div>
                <p class="text-sm font-semibold text-content">{{ job()!.companyName || job()!.company?.name || 'Company' }}</p>
                @if (job()!.location) { <p class="text-xs text-content-secondary">{{ job()!.location }}</p> }
              </div>
            </div>
          </div>

          <!-- Company Reviews -->
          <div class="bg-white border border-border rounded-xl p-6">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-base font-semibold text-content">Company Reviews</h2>
              <button
                (click)="reviewModalOpen.set(true)"
                class="text-xs text-primary border border-primary rounded px-3 py-1.5 hover:bg-primary/5 transition-colors"
              >
                Write a Review
              </button>
            </div>
            @if (reviews().length === 0) {
              <p class="text-sm text-content-muted">No reviews yet. Be the first to review!</p>
            } @else {
              <div class="space-y-4">
                @for (review of reviews(); track review.id) {
                  <div class="border-b border-border pb-4 last:border-0">
                    <div class="flex items-center gap-2 mb-1">
                      <div class="flex gap-0.5">
                        @for (star of [1,2,3,4,5]; track star) {
                          <svg class="w-4 h-4" [class.text-amber-400]="star <= review.rating" [class.text-gray-200]="star > review.rating" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                          </svg>
                        }
                      </div>
                      <span class="text-xs text-content-muted">{{ review.reviewerName || 'Anonymous' }}</span>
                    </div>
                    @if (review.comment) {
                      <p class="text-sm text-content">{{ review.comment }}</p>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- Right sticky sidebar -->
        <div class="lg:sticky lg:top-24 h-fit">
          <div class="bg-white border border-border rounded-xl p-6">
            @if (alreadyApplied()) {
              <div class="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-center mb-4">
                <p class="text-sm font-semibold text-green-700">✓ Already Applied</p>
              </div>
            } @else {
              <button
                (click)="applyModalOpen.set(true)"
                class="w-full bg-primary text-white rounded-lg py-2.5 font-semibold hover:bg-primary-hover transition-colors mb-4"
              >
                Apply Now
              </button>
            }

            <div class="space-y-3 text-sm">
              <div class="flex justify-between">
                <span class="text-content-muted">Job Type</span>
                <span class="font-medium text-content">{{ job()!.jobType }}</span>
              </div>
              @if (job()!.location) {
                <div class="flex justify-between">
                  <span class="text-content-muted">Location</span>
                  <span class="font-medium text-content">{{ job()!.location }}</span>
                </div>
              }
              @if (job()!.salaryMin || job()!.salaryMax) {
                <div class="flex justify-between">
                  <span class="text-content-muted">Salary</span>
                  <span class="font-medium text-content">₹{{ job()!.salaryMin?.toLocaleString() }}{{ job()!.salaryMax ? ' – ₹' + job()!.salaryMax!.toLocaleString() : '' }}</span>
                </div>
              }
              <div class="flex justify-between">
                <span class="text-content-muted">Posted</span>
                <span class="font-medium text-content">{{ daysAgo(job()!.createdAt) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Apply Modal -->
    @if (applyModalOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="closeApplyModal()">
        <div class="bg-white rounded-xl shadow-xl p-6 max-w-[500px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-4">Apply for {{ job()?.title }}</h2>

          <!-- Cover Letter -->
          <div class="mb-4">
            <label class="block text-sm font-medium text-content mb-1" for="coverLetter">Cover Letter <span class="text-content-muted text-xs font-normal">(optional)</span></label>
            <textarea
              id="coverLetter"
              [(ngModel)]="coverLetter"
              maxlength="2000"
              rows="4"
              placeholder="Tell the employer why you're a great fit..."
              class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            ></textarea>
            <p class="text-xs text-content-muted text-right mt-1">{{ coverLetter.length }}/2000</p>
          </div>

          <!-- Phone -->
          <div class="mb-4">
            <label class="block text-sm font-medium text-content mb-1" for="phoneNumber">Phone Number <span class="text-red-500">*</span></label>
            <input
              id="phoneNumber" type="tel" [(ngModel)]="phoneNumber"
              placeholder="e.g. +91 98765 43210"
              class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <!-- Resume tabs -->
          <div class="mb-5">
            <div class="flex gap-1 bg-surface rounded-lg p-1 w-fit mb-3">
              <button type="button"
                (click)="applyTab = 'select'"
                [class]="applyTab === 'select' ? 'px-3 py-1.5 text-xs rounded-md bg-white shadow-sm font-semibold text-content' : 'px-3 py-1.5 text-xs rounded-md text-content-secondary hover:text-content'"
              >Select Resume</button>
              <button type="button"
                (click)="applyTab = 'upload'"
                [class]="applyTab === 'upload' ? 'px-3 py-1.5 text-xs rounded-md bg-white shadow-sm font-semibold text-content' : 'px-3 py-1.5 text-xs rounded-md text-content-secondary hover:text-content'"
              >Upload PDF</button>
            </div>

            @if (applyTab === 'select') {
              @if (resumes().length === 0) {
                <div class="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  No resumes yet. <a routerLink="/resumes/new" class="font-bold underline">Create one first</a> or switch to Upload PDF.
                </div>
              } @else {
                <select
                  [(ngModel)]="selectedResumeId"
                  class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                >
                  <option value="" disabled selected>Select a resume...</option>
                  @for (resume of resumes(); track resume.id) {
                    <option [value]="resume.id">{{ resume.title }}</option>
                  }
                </select>
              }
            }

            @if (applyTab === 'upload') {
              <div>
                <label class="block text-sm font-medium text-content mb-1">Resume Title <span class="text-content-muted text-xs font-normal">(optional)</span></label>
                <input type="text" [(ngModel)]="uploadTitle" placeholder="e.g. My Software Engineer Resume"
                  class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 mb-3"
                />
                <label class="block text-sm font-medium text-content mb-1">PDF File <span class="text-red-500">*</span></label>
                <div
                  class="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
                  (click)="pdfInput.click()"
                  (dragover)="$event.preventDefault()"
                  (drop)="onFileDrop($event)"
                >
                  @if (uploadFile) {
                    <div class="flex items-center justify-center gap-2 text-sm text-content">
                      <svg class="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM6 20V4h5v7h7v9H6z"/></svg>
                      <span class="font-medium">{{ uploadFile.name }}</span>
                      <span class="text-content-muted">({{ (uploadFile.size / 1024).toFixed(0) }} KB)</span>
                      <button type="button" (click)="$event.stopPropagation(); uploadFile = null" class="text-red-400 hover:text-red-600 ml-1">×</button>
                    </div>
                  } @else {
                    <div class="text-content-muted">
                      <svg class="w-8 h-8 mx-auto mb-2 text-content-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>
                      <p class="text-sm">Drag & drop or <span class="text-primary font-medium">browse</span></p>
                      <p class="text-xs mt-1">PDF only · max 10 MB</p>
                    </div>
                  }
                </div>
                <input #pdfInput type="file" accept=".pdf" class="hidden" (change)="onFileChange($event)" />
              </div>
            }
          </div>

          <div class="flex justify-end gap-3">
            <button (click)="closeApplyModal()" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface">Cancel</button>
            <button
              (click)="submitApplication()"
              [disabled]="applying() || uploading() || !canSubmitApplication()"
              class="bg-primary text-white rounded px-4 py-2 text-sm font-semibold hover:bg-primary-hover disabled:opacity-50"
            >
              {{ uploading() ? 'Uploading...' : applying() ? 'Submitting...' : 'Submit Application' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Review Modal -->
    @if (reviewModalOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="reviewModalOpen.set(false)">
        <div class="bg-white rounded-xl shadow-xl p-6 max-w-[440px] w-full" (click)="$event.stopPropagation()">
          <h2 class="text-lg font-bold text-content mb-4">Write a Review</h2>
          <div class="mb-4">
            <p class="text-sm font-medium text-content mb-2">Rating</p>
            <div class="flex gap-1">
              @for (star of [1,2,3,4,5]; track star) {
                <button (click)="reviewRating.set(star)" class="focus:outline-none">
                  <svg class="w-7 h-7" [class.text-amber-400]="star <= reviewRating()" [class.text-gray-200]="star > reviewRating()" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                  </svg>
                </button>
              }
            </div>
          </div>
          <div class="mb-4">
            <label class="block text-sm font-medium text-content mb-1" for="reviewComment">Comment</label>
            <textarea
              id="reviewComment"
              [(ngModel)]="reviewComment"
              rows="4"
              placeholder="Share your experience..."
              class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            ></textarea>
          </div>
          <div class="flex justify-end gap-3">
            <button (click)="reviewModalOpen.set(false)" class="border border-border rounded px-4 py-2 text-sm hover:bg-surface">Cancel</button>
            <button
              (click)="submitReview()"
              [disabled]="submittingReview() || reviewRating() === 0"
              class="bg-primary text-white rounded px-4 py-2 text-sm font-semibold hover:bg-primary-hover disabled:opacity-50"
            >
              {{ submittingReview() ? 'Submitting...' : 'Submit Review' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class JobDetailComponent implements OnInit {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  private route = inject(ActivatedRoute);
  private authService = inject(AuthService);

  loading = signal(true);
  job = signal<Job | null>(null);
  reviews = signal<CompanyReview[]>([]);
  alreadyApplied = signal(false);
  applying = signal(false);
  applyModalOpen = signal(false);
  reviewModalOpen = signal(false);
  submittingReview = signal(false);

  resumes = signal<{ id: string; title: string }[]>([]);
  selectedResumeId = '';

  coverLetter = '';
  phoneNumber = '';
  reviewRating = signal(0);
  reviewComment = '';

  // Upload tab state
  applyTab: 'select' | 'upload' = 'select';
  uploadFile: File | null = null;
  uploadTitle = '';
  uploading = signal(false);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.loadJob(id);
    this.loadResumes();
  }

  private loadResumes(): void {
    this.http.get<{ data: { id: string; title: string }[] }>('/gateway/resumes/my').subscribe({
      next: (res) => this.resumes.set(Array.isArray(res.data) ? res.data : []),
      error: () => {}
    });
  }

  private loadJob(id: string): void {
    this.http.get<{ data: Job }>(`/gateway/jobs/${id}`).subscribe({
      next: (res) => {
        this.job.set(res.data);
        this.loading.set(false);
        this.loadReviews(res.data);
        this.checkAlreadyApplied(id);
      },
      error: () => this.loading.set(false)
    });
  }

  private loadReviews(job: Job): void {
    const companyId = (job as any).companyId;
    if (!companyId) return;
    this.http.get<{ data: CompanyReview[] }>(`/gateway/companies/${companyId}/reviews`).subscribe({
      next: (res) => this.reviews.set(Array.isArray(res.data) ? res.data : []),
      error: () => {}
    });
  }

  private checkAlreadyApplied(jobId: string): void {
    // Check by fetching user's applications and looking for this jobId
    this.http.get<{ data: { jobId: string }[] }>('/gateway/applications/my').subscribe({
      next: (res) => {
        const apps = Array.isArray(res.data) ? res.data : [];
        this.alreadyApplied.set(apps.some(a => a.jobId === jobId));
      },
      error: () => {}
    });
  }

  closeApplyModal(): void {
    this.applyModalOpen.set(false);
    this.phoneNumber = '';
    this.coverLetter = '';
    this.selectedResumeId = '';
    this.uploadFile = null;
    this.uploadTitle = '';
    this.applyTab = 'select';
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.setUploadFile(file);
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) this.setUploadFile(file);
  }

  private setUploadFile(file: File): void {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.toastService.show('error', 'Only PDF files are accepted.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.toastService.show('error', 'File size must not exceed 10 MB.');
      return;
    }
    this.uploadFile = file;
  }

  canSubmitApplication(): boolean {
    if (!this.phoneNumber.trim()) return false;
    if (this.applyTab === 'select') return !!this.selectedResumeId;
    if (this.applyTab === 'upload') return !!this.uploadFile;
    return false;
  }

  submitApplication(): void {
    const job = this.job();
    if (!job) return;
    if (!this.phoneNumber.trim()) {
      this.toastService.show('error', 'Phone number is required.');
      return;
    }

    if (this.applyTab === 'upload') {
      this.uploadAndApply(job);
    } else {
      this.applyWithResumeId(job, this.selectedResumeId);
    }
  }

  private uploadAndApply(job: Job): void {
    if (!this.uploadFile) return;
    this.uploading.set(true);

    const formData = new FormData();
    formData.append('file', this.uploadFile);
    if (this.uploadTitle.trim()) formData.append('title', this.uploadTitle.trim());

    this.http.post<{ data: { resumeId: string } }>('/gateway/resumes/upload', formData).subscribe({
      next: (res) => {
        this.uploading.set(false);
        const resumeId = res.data?.resumeId;
        if (!resumeId) {
          this.toastService.show('error', 'Upload failed. Please try again.');
          return;
        }
        // Refresh resume list so the uploaded one appears in future
        this.loadResumes();
        this.applyWithResumeId(job, resumeId);
      },
      error: (err) => {
        this.uploading.set(false);
        const msg = err.error?.error ?? 'Failed to upload resume.';
        this.toastService.show('error', msg);
      }
    });
  }

  private applyWithResumeId(job: Job, resumeId: string): void {
    if (!resumeId) return;
    this.applying.set(true);
    const userEmail = this.authService.currentUser()?.email ?? '';

    this.http.post('/gateway/applications', {
      jobId: job.id,
      recruiterId: job.postedByRecruiterId ?? job.recruiterId ?? '',
      resumeId,
      coverLetter: this.coverLetter,
      email: userEmail,
      phoneNumber: this.phoneNumber.trim(),
      jobTitle: job.title
    }).subscribe({
      next: () => {
        this.applying.set(false);
        this.applyModalOpen.set(false);
        this.alreadyApplied.set(true);
        this.phoneNumber = '';
        this.coverLetter = '';
        this.selectedResumeId = '';
        this.uploadFile = null;
        this.uploadTitle = '';
        this.toastService.show('success', 'Application submitted successfully!');
      },
      error: (err: HttpErrorResponse) => {
        this.applying.set(false);
        if (err.status === 409) {
          this.applyModalOpen.set(false);
          this.alreadyApplied.set(true);
          this.toastService.show('info', 'You have already applied for this job.');
        } else if (err.status === 400) {
          const msg = err.error?.error ?? err.error?.message ?? 'Please fill in all required fields.';
          this.toastService.show('error', msg);
        } else {
          this.toastService.show('error', 'Failed to submit application.');
        }
      }
    });
  }

  submitReview(): void {
    const job = this.job();
    const companyId = (job as any)?.companyId;
    if (!companyId || this.reviewRating() === 0) return;
    this.submittingReview.set(true);
    this.http.post(`/gateway/companies/${companyId}/reviews`, {
      rating: this.reviewRating(),
      comment: this.reviewComment
    }).subscribe({
      next: () => {
        this.submittingReview.set(false);
        this.reviewModalOpen.set(false);
        this.reviewRating.set(0);
        this.reviewComment = '';
        this.toastService.show('success', 'Review submitted!');
      },
      error: () => {
        this.submittingReview.set(false);
        this.toastService.show('error', 'Failed to submit review.');
      }
    });
  }

  getInitials(name?: string): string {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  daysAgo(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return '1 day ago';
    return `${days} days ago`;
  }
}


