import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService, ToastService } from '@shared';

@Component({
  selector: 'app-jobseeker-profile',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="max-w-lg mx-auto mt-8">
      <div class="bg-white border border-border rounded-xl p-8">
        <!-- Avatar -->
        <div class="w-20 h-20 rounded-full bg-primary text-white text-2xl font-bold flex items-center justify-center mx-auto mb-6">
          {{ userInitials() }}
        </div>

        <!-- Display Name -->
        <div class="mb-4">
          <label class="block text-sm font-medium text-content mb-1" for="displayName">Display Name</label>
          <input
            id="displayName"
            type="text"
            [(ngModel)]="displayName"
            class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            placeholder="Your display name"
          />
        </div>

        <!-- Email (read-only) -->
        <div class="mb-4">
          <label class="block text-sm font-medium text-content mb-1" for="email">Email</label>
          <div class="flex items-center gap-2">
            <input
              id="email"
              type="email"
              [value]="currentUser()?.email || ''"
              readonly
              class="flex-1 border border-border rounded-lg px-3 py-2.5 text-sm bg-surface cursor-not-allowed text-content-secondary"
            />
            @if (currentUser()?.emailVerified) {
              <span class="text-xs text-green-600 font-medium flex items-center gap-1 flex-shrink-0">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                  <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                Verified
              </span>
            } @else {
              <span class="text-xs text-amber-600 font-medium flex-shrink-0">Not verified</span>
            }
          </div>
        </div>

        <!-- Role badge -->
        <div class="mb-4">
          <label class="block text-sm font-medium text-content mb-1">Role</label>
          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
            JobSeeker
          </span>
        </div>

        <!-- Created date -->
        @if (currentUser()?.createdAt) {
          <p class="text-sm text-content-muted mb-6">
            Member since {{ formatDate(currentUser()!.createdAt) }}
          </p>
        }

        <!-- Save button -->
        <button
          (click)="saveChanges()"
          [disabled]="saving()"
          class="w-full bg-primary text-white rounded-lg py-2.5 font-semibold mt-2 hover:bg-primary-hover disabled:opacity-50 transition-colors"
        >
          {{ saving() ? 'Saving...' : 'Save Changes' }}
        </button>
      </div>

      <!-- Change Password section -->
      <div class="bg-white border border-border rounded-xl p-8 mt-6">
        <h2 class="text-base font-semibold text-content mb-3">Change Password</h2>
        <p class="text-sm text-content-secondary mb-4">
          We'll send a password reset link to your registered email address.
        </p>
        <button
          (click)="sendPasswordReset()"
          [disabled]="resetSent()"
          class="border border-border rounded-lg px-4 py-2.5 text-sm hover:bg-surface disabled:opacity-50 transition-colors"
        >
          {{ resetSent() ? 'Reset Email Sent' : 'Send Password Reset Email' }}
        </button>
      </div>
    </div>
  `
})
export class JobSeekerProfileComponent implements OnInit {
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private http = inject(HttpClient);

  currentUser = this.authService.currentUser;
  displayName = '';
  saving = signal(false);
  resetSent = signal(false);

  userInitials = computed(() => {
    const name = this.currentUser()?.displayName || this.currentUser()?.email || 'J';
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  });

  ngOnInit(): void {
    this.displayName = this.currentUser()?.displayName || '';
    this.authService.getMe().subscribe({
      next: (user: { displayName?: string }) => { this.displayName = user.displayName || ''; },
      error: (_err: unknown) => {}
    });
  }

  saveChanges(): void {
    if (!this.displayName.trim()) return;
    this.saving.set(true);
    this.authService.updateMe(this.displayName.trim()).subscribe({
      next: (_res: unknown) => {
        this.saving.set(false);
        this.toastService.show('success', 'Profile updated successfully.');
      },
      error: (_err: unknown) => {
        this.saving.set(false);
        this.toastService.show('error', 'Failed to update profile.');
      }
    });
  }

  sendPasswordReset(): void {
    const email = this.currentUser()?.email;
    if (!email) return;
    this.http.post<unknown>('/gateway/auth/forgot-password', { email }).subscribe({
      next: (_res: unknown) => {
        this.resetSent.set(true);
        this.toastService.show('success', 'Password reset email sent.');
      },
      error: (_err: unknown) => {
        this.toastService.show('error', 'Failed to send reset email.');
      }
    });
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }
}
