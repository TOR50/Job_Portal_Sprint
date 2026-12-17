import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ToastService } from '@shared';
import { CanDeactivateComponent } from '@shared';

interface JobForm {
  title: string;
  description: string;
  jobType: string;
  minSalary: number | null;
  maxSalary: number | null;
  companyName: string;
}

@Component({
  selector: 'app-post-job',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="max-w-[720px] mx-auto mt-8">
      <h1 class="text-3xl font-bold text-content mb-8">Post a New Job</h1>

      <form (ngSubmit)="submit()" #jobForm="ngForm" novalidate>
        <div class="space-y-6">
          <!-- Job Title -->
          <div>
            <label class="block text-sm font-medium text-content mb-1" for="title">
              Job Title <span class="text-red-500">*</span>
            </label>
            <input
              id="title" name="title" type="text"
              [(ngModel)]="form.title" required #titleField="ngModel"
              placeholder="e.g. Senior Frontend Engineer"
              class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              [class.border-red-500]="titleField.invalid && titleField.touched"
            />
            @if (titleField.invalid && titleField.touched) {
              <p class="text-xs text-red-500 mt-1">Job title is required.</p>
            }
          </div>

          <!-- Description -->
          <div>
            <label class="block text-sm font-medium text-content mb-1" for="description">
              Job Description <span class="text-red-500">*</span>
            </label>
            <textarea
              id="description" name="description"
              [(ngModel)]="form.description" required #descField="ngModel"
              rows="6" placeholder="Describe the role, responsibilities, and requirements..."
              class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
              [class.border-red-500]="descField.invalid && descField.touched"
            ></textarea>
            @if (descField.invalid && descField.touched) {
              <p class="text-xs text-red-500 mt-1">Description is required.</p>
            }
          </div>

          <!-- Locations (multi-tag) -->
          <div>
            <label class="block text-sm font-medium text-content mb-1">
              Locations <span class="text-red-500">*</span>
              <span class="text-content-muted font-normal text-xs ml-1">(add multiple)</span>
            </label>
            <!-- Tag list -->
            <div class="flex flex-wrap gap-2 mb-2">
              @for (loc of locations(); track loc; let i = $index) {
                <span class="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-medium px-2.5 py-1 rounded-full">
                  📍 {{ loc }}
                  <button type="button" (click)="removeLocation(i)" class="hover:text-red-500 ml-0.5 leading-none" aria-label="Remove location">×</button>
                </span>
              }
            </div>
            <!-- Input row -->
            <div class="flex gap-2">
              <input
                type="text"
                [(ngModel)]="locationInput"
                name="locationInput"
                placeholder="e.g. Bangalore, India"
                (keydown.enter)="$event.preventDefault(); addLocation()"
                class="flex-1 border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
              <button
                type="button"
                (click)="addLocation()"
                class="border border-primary text-primary rounded-lg px-4 py-2.5 text-sm hover:bg-primary/5 transition-colors"
              >Add</button>
            </div>
            @if (locationsTouched && locations().length === 0) {
              <p class="text-xs text-red-500 mt-1">At least one location is required.</p>
            }
            <p class="text-xs text-content-muted mt-1">Press Enter or click Add. You can add "Remote" as a location too.</p>
          </div>

          <!-- Job Type -->
          <div>
            <label class="block text-sm font-medium text-content mb-1" for="jobType">
              Job Type <span class="text-red-500">*</span>
            </label>
            <select
              id="jobType" name="jobType"
              [(ngModel)]="form.jobType" required #jobTypeField="ngModel"
              class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
              [class.border-red-500]="jobTypeField.invalid && jobTypeField.touched"
            >
              <option value="">Select job type</option>
              <option value="FullTime">Full Time</option>
              <option value="PartTime">Part Time</option>
              <option value="Contract">Contract</option>
              <option value="Remote">Remote</option>
            </select>
            @if (jobTypeField.invalid && jobTypeField.touched) {
              <p class="text-xs text-red-500 mt-1">Job type is required.</p>
            }
          </div>

          <!-- Salary Range -->
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-content mb-1" for="minSalary">Min Salary (₹)</label>
              <input id="minSalary" name="minSalary" type="number"
                [(ngModel)]="form.minSalary" placeholder="e.g. 500000" min="0"
                class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <div>
              <label class="block text-sm font-medium text-content mb-1" for="maxSalary">Max Salary (₹)</label>
              <input id="maxSalary" name="maxSalary" type="number"
                [(ngModel)]="form.maxSalary" placeholder="e.g. 1200000" min="0"
                class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
          </div>

          <!-- Company Name -->
          <div>
            <label class="block text-sm font-medium text-content mb-1" for="companyName">
              Company Name <span class="text-red-500">*</span>
            </label>
            <input
              id="companyName" name="companyName" type="text"
              [(ngModel)]="form.companyName" required #companyField="ngModel"
              placeholder="e.g. Acme Corp"
              class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              [class.border-red-500]="companyField.invalid && companyField.touched"
            />
            @if (companyField.invalid && companyField.touched) {
              <p class="text-xs text-red-500 mt-1">Company name is required.</p>
            }
          </div>

          <!-- Actions -->
          <div class="flex items-center gap-4 pt-4">
            <button
              type="submit"
              [disabled]="submitting() || jobForm.invalid"
              class="bg-primary text-white rounded-lg px-6 py-2.5 font-semibold hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {{ submitting() ? 'Posting...' : 'Post Job' }}
            </button>
            <button type="button" (click)="cancel()"
              class="border border-border rounded-lg px-6 py-2.5 text-sm hover:bg-surface transition-colors">
              Cancel
            </button>
          </div>
        </div>
      </form>
    </div>
  `
})
export class PostJobComponent implements CanDeactivateComponent {
  private http = inject(HttpClient);
  private router = inject(Router);
  private toastService = inject(ToastService);

  submitting = signal(false);
  submitted = signal(false);
  locations = signal<string[]>([]);
  locationInput = '';
  locationsTouched = false;

  form: JobForm = {
    title: '',
    description: '',
    jobType: '',
    minSalary: null,
    maxSalary: null,
    companyName: '',
  };

  addLocation(): void {
    const val = this.locationInput.trim();
    if (!val) return;
    if (!this.locations().includes(val)) {
      this.locations.update(locs => [...locs, val]);
    }
    this.locationInput = '';
  }

  removeLocation(index: number): void {
    this.locations.update(locs => locs.filter((_, i) => i !== index));
  }

  hasUnsavedChanges(): boolean {
    if (this.submitted()) return false;
    return !!(this.form.title || this.form.description || this.locations().length || this.form.jobType || this.form.companyName);
  }

  submit(): void {
    this.locationsTouched = true;
    if (this.submitting()) return;
    if (this.locations().length === 0) {
      this.toastService.show('error', 'Please add at least one location.');
      return;
    }

    const min = this.form.minSalary;
    const max = this.form.maxSalary;
    if (min != null && max != null && max < min) {
      this.toastService.show('error', 'Max salary must be greater than or equal to min salary.');
      return;
    }

    this.submitting.set(true);

    const locs = this.locations();
    const payload = {
      title: this.form.title,
      description: this.form.description,
      location: locs.join(', '),
      locations: locs,
      jobType: this.form.jobType,
      salaryMin: this.form.minSalary || undefined,
      salaryMax: this.form.maxSalary || undefined,
      companyName: this.form.companyName,
    };

    this.http.post('/gateway/jobs', payload).subscribe({
      next: () => {
        this.submitted.set(true);
        this.submitting.set(false);
        this.toastService.show('success', 'Job posted successfully! It will be reviewed by an admin.');
        this.router.navigate(['/jobs']);
      },
      error: () => {
        this.submitting.set(false);
        this.toastService.show('error', 'Failed to post job. Please try again.');
      }
    });
  }

  cancel(): void {
    this.router.navigate(['/jobs']);
  }
}
