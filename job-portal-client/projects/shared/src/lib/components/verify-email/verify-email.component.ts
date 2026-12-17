import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'lib-verify-email',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="min-h-screen bg-surface flex items-center justify-center px-4">
      <div class="bg-white rounded-xl shadow-md p-8 w-full max-w-[440px] text-center">

        @if (loading()) {
          <!-- Loading state -->
          <div class="flex flex-col items-center gap-4">
            <svg class="animate-spin h-12 w-12 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-label="Verifying email">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
            <p class="text-sm text-content-secondary">Verifying your email...</p>
          </div>
        } @else if (success()) {
          <!-- Success state -->
          <div class="flex flex-col items-center">
            <div class="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-green-600" aria-hidden="true">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-content mb-2">Email verified!</h1>
            <p class="text-sm text-content-secondary mb-8">Your email has been verified successfully. You can now sign in to your account.</p>
            <a
              routerLink="/login"
              class="w-full bg-primary text-white rounded-lg py-2.5 font-semibold hover:bg-primary-hover transition-colors inline-block"
            >
              Go to Login
            </a>
          </div>
        } @else {
          <!-- Failure state -->
          <div class="flex flex-col items-center">
            <div class="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-red-600" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/>
                <line x1="15" y1="9" x2="9" y2="15"/>
                <line x1="9" y1="9" x2="15" y2="15"/>
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-content mb-2">Verification failed</h1>
            <p class="text-sm text-content-secondary mb-8">This verification link is invalid or has expired. Please request a new one.</p>
            <a
              routerLink="/verify-email-sent"
              class="w-full border border-primary text-primary rounded-lg py-2.5 font-semibold hover:bg-primary/5 transition-colors inline-block"
            >
              Resend Verification Email
            </a>
          </div>
        }

      </div>
    </div>
  `
})
export class VerifyEmailComponent implements OnInit {
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);

  loading = signal(true);
  success = signal(false);

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const token = params['token'];
      if (!token) {
        this.loading.set(false);
        this.success.set(false);
        return;
      }

      this.authService.verifyEmail(token).subscribe({
        next: () => {
          this.loading.set(false);
          this.success.set(true);
        },
        error: () => {
          this.loading.set(false);
          this.success.set(false);
        }
      });
    });
  }
}
