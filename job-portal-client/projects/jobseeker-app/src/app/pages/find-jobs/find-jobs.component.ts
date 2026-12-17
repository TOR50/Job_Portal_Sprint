import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';
import { Subject, combineLatest, of } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Job } from '@shared';

@Component({
  selector: 'app-find-jobs',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  template: `
    <!-- Hero search section -->
    <div class="bg-surface -mx-6 -mt-8 px-6 py-10 mb-8">
      <div class="max-w-2xl mx-auto">
        <h1 class="text-3xl font-bold text-content mb-6">Discover your next opportunity.</h1>
        <div class="flex gap-3">
          <input
            type="text"
            [formControl]="keywordsCtrl"
            placeholder="Job title, skills, or keywords"
            class="flex-1 border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
          />
          <input
            type="text"
            [formControl]="locationCtrl"
            placeholder="Location"
            class="w-48 border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
          />
          <button
            (click)="doSearch()"
            class="bg-primary text-white rounded-lg px-5 py-2.5 text-sm font-semibold hover:bg-primary-hover transition-colors"
          >
            Search
          </button>
          <button
            (click)="fetchJobs()"
            title="Refresh results"
            class="border border-border rounded-lg px-3 py-2.5 text-sm hover:bg-surface transition-colors"
          >
            ↻
          </button>
        </div>
      </div>
    </div>

    <div class="flex gap-6">
      <!-- Left filter panel -->
      <aside class="w-[220px] flex-shrink-0">
        <div class="bg-white border border-border rounded-xl p-5">
          <div class="flex items-center justify-between mb-4">
            <p class="text-xs font-bold uppercase tracking-widest text-content">Filters</p>
            <button (click)="clearFilters()" class="text-xs text-primary hover:underline">Clear Filters</button>
          </div>

          <!-- Commitment -->
          <div class="mb-5">
            <p class="text-[10px] font-bold uppercase tracking-widest text-content-muted mb-2">COMMITMENT</p>
            @for (type of jobTypes; track type.value) {
              <label class="flex items-center gap-2 py-1 cursor-pointer">
                <input
                  type="checkbox"
                  [checked]="selectedTypes().includes(type.value)"
                  (change)="toggleType(type.value)"
                  class="rounded border-border text-primary focus:ring-primary/20"
                />
                <span class="text-sm text-content">{{ type.label }}</span>
              </label>
            }
          </div>

          <!-- Annual Salary -->
          <div>
            <p class="text-[10px] font-bold uppercase tracking-widest text-content-muted mb-2">ANNUAL SALARY</p>
            <select
              [formControl]="salaryCtrl"
              class="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
            >
              <option value="">Any</option>
              <option value="0-50000">Up to ₹50,000</option>
              <option value="50000-100000">₹50,000 – ₹1,00,000</option>
              <option value="100000-200000">₹1,00,000 – ₹2,00,000</option>
              <option value="200000+">₹2,00,000+</option>
            </select>
          </div>
        </div>
      </aside>

      <!-- Results area -->
      <div class="flex-1 min-w-0">
        <!-- Count + sort -->
        <div class="flex items-center justify-between mb-4">
          <p class="text-sm text-content-secondary">
            @if (loading()) {
              <span class="text-content-muted">Searching...</span>
            } @else if (!hasError()) {
              <span class="font-semibold text-content">{{ totalCount() }}</span> jobs found
            }
          </p>
          <select
            [formControl]="sortCtrl"
            class="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>

        <!-- Skeleton loading -->
        @if (loading()) {
          <div class="space-y-3">
            @for (i of [1,2,3,4,5]; track i) {
              <div class="bg-white border border-border rounded-xl p-5 animate-pulse">
                <div class="flex gap-4">
                  <div class="w-12 h-12 bg-gray-200 rounded-lg flex-shrink-0"></div>
                  <div class="flex-1">
                    <div class="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                    <div class="h-3 bg-gray-200 rounded w-1/3 mb-3"></div>
                    <div class="h-3 bg-gray-200 rounded w-full"></div>
                  </div>
                </div>
              </div>
            }
          </div>
        } @else if (hasError()) {
          <!-- Error state -->
          <div class="flex flex-col items-center justify-center py-16 text-center">
            <svg class="w-16 h-16 text-red-300 mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/>
            </svg>
            <h2 class="text-lg font-semibold text-content mb-2">Something went wrong</h2>
            <p class="text-sm text-content-secondary mb-6 max-w-sm">Failed to load jobs. Please try again.</p>
            <button (click)="fetchJobs()" class="bg-primary text-white rounded px-5 py-2.5 text-sm hover:bg-primary-hover">Retry</button>
          </div>
        } @else if (jobs().length === 0) {
          <!-- Empty state -->
          <div class="flex flex-col items-center justify-center py-16 text-center">
            <svg class="w-16 h-16 text-content-muted mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <h2 class="text-lg font-semibold text-content mb-2">No jobs found</h2>
            <p class="text-sm text-content-secondary mb-6 max-w-sm">Try adjusting your search terms or filters.</p>
            <button (click)="clearFilters()" class="bg-primary text-white rounded px-5 py-2.5 text-sm hover:bg-primary-hover">Clear Filters</button>
          </div>
        } @else {
          <!-- Job cards -->
          <div class="space-y-3">
            @for (job of jobs(); track job.id) {
              <div class="bg-white border border-border rounded-xl p-5 hover:shadow-md transition-shadow">
                <div class="flex gap-4">
                  <div class="w-12 h-12 rounded-lg bg-surface flex items-center justify-center text-content-secondary flex-shrink-0 text-sm font-bold">
                    {{ getInitials(job.companyName || job.company?.name) }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <a [routerLink]="['/jobs', job.id]" class="text-base font-semibold text-content hover:text-primary hover:underline">{{ job.title }}</a>
                        <p class="text-sm text-content-secondary mt-0.5">{{ job.companyName || job.company?.name || 'Company' }}{{ job.location ? ' · ' + job.location : '' }}</p>
                      </div>
                      <span class="text-[10px] bg-surface text-content-secondary px-2.5 py-1 rounded-full flex-shrink-0">{{ formatJobType(job.jobType) }}</span>
                    </div>
                    @if (job.description) {
                      <p class="text-sm text-content-secondary mt-2 line-clamp-2">{{ job.description }}</p>
                    }
                    <div class="flex items-center justify-between mt-3">
                      <div class="flex items-center gap-3 text-xs text-content-muted">
                        @if (job.salaryMin || job.salaryMax) {
                          <span>₹{{ job.salaryMin?.toLocaleString('en-IN') }}{{ job.salaryMax ? ' – ₹' + job.salaryMax!.toLocaleString('en-IN') : '' }}</span>
                        }
                        <span>{{ daysAgo(job.createdAt) }}</span>
                      </div>
                      <a [routerLink]="['/jobs', job.id]" class="bg-primary text-white rounded-lg px-4 py-1.5 text-xs font-semibold hover:bg-primary-hover transition-colors">
                        Apply Now
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Pagination -->
          @if (totalPages() > 1) {
            <div class="flex items-center justify-center gap-2 mt-6">
              <button
                (click)="goToPage(currentPage() - 1)"
                [disabled]="currentPage() === 1"
                class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Prev
              </button>
              @for (p of pageNumbers(); track p) {
                <button
                  (click)="goToPage(p)"
                  [class.bg-primary]="p === currentPage()"
                  [class.text-white]="p === currentPage()"
                  [class.border-primary]="p === currentPage()"
                  class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface min-w-[36px]"
                >
                  {{ p }}
                </button>
              }
              <button
                (click)="goToPage(currentPage() + 1)"
                [disabled]="currentPage() === totalPages()"
                class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next →
              </button>
            </div>
            <!-- Page info -->
            <p class="text-center text-xs text-content-muted mt-2">
              Page {{ currentPage() }} of {{ totalPages() }}
            </p>
          }
        }
      </div>
    </div>
  `
})
export class FindJobsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private destroy$ = new Subject<void>();
  private search$ = new Subject<void>();

  keywordsCtrl = new FormControl('');
  locationCtrl = new FormControl('');
  salaryCtrl = new FormControl('');
  sortCtrl = new FormControl('newest');

  loading = signal(true);
  hasError = signal(false);
  jobs = signal<Job[]>([]);
  totalCount = signal(0);
  currentPage = signal(1);
  readonly pageSize = 10;

  selectedTypes = signal<string[]>([]);

  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(total, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  });

  jobTypes = [
    { label: 'Full-time', value: 'FullTime' },
    { label: 'Part-time', value: 'PartTime' },
    { label: 'Contract', value: 'Contract' },
    { label: 'Remote', value: 'Remote' },
  ];

  ngOnInit(): void {
    // Debounce text inputs and reset to page 1
    this.keywordsCtrl.valueChanges.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(() => { this.currentPage.set(1); this.search$.next(); });

    this.locationCtrl.valueChanges.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(() => { this.currentPage.set(1); this.search$.next(); });

    this.salaryCtrl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.currentPage.set(1); this.search$.next();
    });

    this.sortCtrl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.currentPage.set(1); this.search$.next();
    });

    // switchMap cancels in-flight requests when a new search fires
    // catchError inside switchMap keeps the stream alive on HTTP errors
    this.search$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.hasError.set(false);
        return this.http.get<{ data: any; meta?: { total?: number } }>(
          `/gateway/jobs/search?${this.buildParams()}`
        ).pipe(
          catchError(() => {
            this.loading.set(false);
            this.hasError.set(true);
            this.jobs.set([]);
            this.totalCount.set(0);
            return of(null);
          })
        );
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res) => {
        if (res === null) return; // error already handled in catchError
        const items = Array.isArray(res.data) ? res.data : [];
        this.jobs.set(items);
        const total = (res as any).meta?.total ?? items.length;
        this.totalCount.set(total);
        this.loading.set(false);
        this.hasError.set(false);
      }
    });

    // Initial load
    this.search$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Build query string from current filter state */
  buildParams(): string {
    const params = new URLSearchParams();
    const kw = this.keywordsCtrl.value?.trim();
    const loc = this.locationCtrl.value?.trim();
    const salary = this.salaryCtrl.value?.trim();

    if (kw) params.set('q', kw);
    if (loc) params.set('location', loc);

    // Send all selected types as comma-separated (backend supports multi-type)
    if (this.selectedTypes().length > 0)
      params.set('jobType', this.selectedTypes().join(','));

    if (salary && salary !== '') {
      if (salary === '200000+') {
        params.set('salaryMin', '200000');
      } else if (salary === '0-50000') {
        params.set('salaryMax', '50000');
      } else {
        const [min, max] = salary.split('-');
        if (min && min !== '0') params.set('salaryMin', min);
        if (max) params.set('salaryMax', max);
      }
    }

    params.set('sort', this.sortCtrl.value ?? 'newest');
    params.set('page', String(this.currentPage()));
    params.set('limit', String(this.pageSize));
    return params.toString();
  }

  /** Public method so the retry button and search button can call it */
  fetchJobs(): void {
    this.search$.next();
  }

  doSearch(): void {
    this.currentPage.set(1);
    this.search$.next();
  }

  toggleType(value: string): void {
    this.selectedTypes.update(types =>
      types.includes(value) ? types.filter(t => t !== value) : [...types, value]
    );
    this.currentPage.set(1);
    this.search$.next();
  }

  clearFilters(): void {
    this.keywordsCtrl.setValue('', { emitEvent: false });
    this.locationCtrl.setValue('', { emitEvent: false });
    this.salaryCtrl.setValue('', { emitEvent: false });
    this.sortCtrl.setValue('newest', { emitEvent: false });
    this.selectedTypes.set([]);
    this.currentPage.set(1);
    this.search$.next();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.currentPage.set(page);
    this.search$.next();
    // Scroll to top of results
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  getInitials(name?: string): string {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  formatJobType(type: string): string {
    const map: Record<string, string> = {
      FullTime: 'Full-time',
      PartTime: 'Part-time',
      Contract: 'Contract',
      Remote: 'Remote',
    };
    return map[type] ?? type;
  }

  daysAgo(dateStr: string): string {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days < 0) return 'Just posted';
    if (days === 0) return 'Today';
    if (days === 1) return '1 day ago';
    if (days < 30) return `${days} days ago`;
    const months = Math.floor(days / 30);
    if (months === 1) return '1 month ago';
    if (months < 12) return `${months} months ago`;
    return `${Math.floor(months / 12)} year${Math.floor(months / 12) > 1 ? 's' : ''} ago`;
  }
}
