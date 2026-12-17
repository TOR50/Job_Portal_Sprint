import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'lib-verify-email-sent',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="min-h-screen bg-surface flex items-center justify-center px-4">
      <div class="bg-white rounded-xl shadow-md p-8 w-full max-w-[440px] text-center">

        <!-- Envelope icon -->
        <div class="text-6xl mb-4" role="img" aria-label="Envelope">✉️</div>

        <h1 class="text-2xl font-bold text-content mb-2">Check your inbox</h1>
        <p class="text-sm text-content-secondary mb-8">
          We've sent a verification link to your email address. Please check your inbox and click the link to verify your account.
        </p>

        <button
          type="button"
          (click)="resendEmail()"
          [disabled]="resending()"
          class="w-full border border-primary text-primary rounded-lg py-2.5 font-semibold hover:bg-primary/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
        >
          @if (resending()) {
            <svg class="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
            Sending...
          } @else {
            Resend Email
          }
        </button>

        <p class="text-sm text-content-secondary mt-6">
          <a routerLink="/login" class="text-primary font-medium hover:underline">← Back to Sign In</a>
        </p>

      </div>
    </div>
  `
})
export class VerifyEmailSentComponent {
  private authService = inject(AuthService);
  private toastService = inject(ToastService);

  resending = signal(false);

  resendEmail(): void {
    const email = this.authService.currentUser()?.email
               ?? this.authService.pendingVerificationEmail();
    if (!email || this.resending()) return;

    this.resending.set(true);
    this.authService.resendVerification(email).subscribe({
      next: () => {
        this.resending.set(false);
        this.toastService.show('success', 'Verification email resent. Please check your inbox.');
      },
      error: () => {
        this.resending.set(false);
        this.toastService.show('info', 'If an account exists and is unverified, a new link has been sent.');
      }
    });
  }
}
