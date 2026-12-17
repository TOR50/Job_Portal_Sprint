import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { trigger, transition, style, animate } from '@angular/animations';
import { AuthService } from '../../services/auth.service';

/**
 * Figma node 2:5 — "High-end architectural office"
 * Bright white office with arched windows, desk, monitor, chair.
 * File: public/images/forgot-password-office.jpg
 */
const FORGOT_IMAGE = 'images/forgot-password-office.jpg';

@Component({
  selector: 'lib-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  animations: [
    trigger('panelSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(-40px)' }),
        animate('700ms cubic-bezier(0.35, 0, 0.25, 1)', style({ opacity: 1, transform: 'translateX(0)' }))
      ])
    ]),
    trigger('formSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(40px)' }),
        animate('700ms 150ms cubic-bezier(0.35, 0, 0.25, 1)', style({ opacity: 1, transform: 'translateX(0)' }))
      ])
    ])
  ],
  styles: [`
    :host { display: block; }

    .page { display:flex; height:100vh; overflow:hidden; }

    /* ── Left panel ── */
    .panel-left {
      display:none; position:relative; overflow:hidden; flex-shrink:0; width:50%;
      background:#281716;
    }
    @media (min-width:1024px) { .panel-left { display:block; } }

    .hero-img {
      position:absolute; inset:0; width:100%; height:100%;
      object-fit:cover; object-position:center;
    }
    /* Red colour overlay matching Figma — warm crimson tint over the bright white office */
    .overlay-red {
      position:absolute; inset:0;
      background:rgba(187,0,32,0.5);
      mix-blend-mode:multiply;
    }
    /* Subtle bottom gradient for text legibility */
    .overlay-gradient {
      position:absolute; inset:0;
      background:linear-gradient(to top, rgba(100,0,15,.6) 0%, transparent 55%);
    }
    .panel-left-text {
      position:absolute; bottom:0; left:0; right:0;
      padding:64px; z-index:10;
    }
    .panel-left-text h2 {
      font-size:48px; font-weight:900; color:#fff;
      line-height:1.1; letter-spacing:-2px; margin:0 0 16px;
    }
    .panel-left-text p {
      font-size:18px; font-weight:400; line-height:1.5;
      color:rgba(255,248,247,.75); margin:0;
    }

    /* ── Right panel ── */
    .panel-right {
      flex:1; display:flex; align-items:center; justify-content:center;
      overflow-y:auto; padding:40px 48px;
      background:#ffffff;
    }
    .form-wrap { width:100%; max-width:420px; }

    /* Heading */
    .form-heading {
      font-size:30px; font-weight:700; color:#281716;
      letter-spacing:-.75px; margin:0 0 8px;
    }
    /* ADMIN PORTAL badge */
    .badge {
      display:inline-block; padding:3px 10px; border-radius:4px;
      font-size:11px; font-weight:700; letter-spacing:.8px;
      text-transform:uppercase; color:#bb0020;
      background:rgba(187,0,32,.1); margin-bottom:24px;
    }
    /* Description */
    .description {
      font-size:14px; line-height:1.65; color:#5c3f3e; margin:0 0 28px;
    }

    /* Field */
    .field { margin-bottom:28px; }
    .field-label {
      display:block; font-size:10px; font-weight:700;
      text-transform:uppercase; letter-spacing:1px;
      color:#5c3f3e; margin-bottom:8px;
    }
    .input {
      width:100%; padding:18px 16px; font-size:16px;
      border:1px solid transparent; border-radius:6px;
      outline:none; transition:border-color .15s;
      background:#fff0ef; color:#281716; box-sizing:border-box;
    }
    .input::placeholder { color:rgba(92,63,62,.4); }
    .input:focus { border-color:#bb0020; }
    .input.error { border-color:#DC2626; }
    .input.success { border-color:#16A34A; }
    .field-error { font-size:12px; color:#DC2626; margin-top:4px; }

    /* Button */
    .btn {
      width:100%; padding:18px; border-radius:6px;
      color:#fff; font-weight:700; font-size:16px;
      background:linear-gradient(135deg,#bb0020 0%,#4a0033 100%);
      box-shadow:0 20px 25px -5px rgba(187,0,32,.1),0 8px 10px -6px rgba(187,0,32,.1);
      border:none; cursor:pointer;
      display:flex; align-items:center; justify-content:center; gap:8px;
      transition:opacity .15s;
    }
    .btn:disabled { opacity:.6; cursor:not-allowed; }

    /* Success box */
    .success-box {
      background:rgba(22,163,74,.08); border:1px solid rgba(22,163,74,.25);
      border-radius:8px; padding:20px; font-size:14px; color:#15803d;
    }
    .success-box-inner { display:flex; align-items:flex-start; gap:12px; }
    .success-box p { margin:0; }

    /* Back link */
    .back-link {
      display:inline-flex; align-items:center; gap:6px;
      font-size:14px; font-weight:700; color:#bb0020;
      text-decoration:none; margin-top:32px;
    }
    .back-link:hover { text-decoration:underline; }
  `],
  template: `
    <div class="page">

      <!-- ═══ LEFT PANEL ═══ -->
      <div class="panel-left" @panelSlide>
        <img [src]="forgotImage" alt="" aria-hidden="true" class="hero-img" />
        <div class="overlay-red"></div>
        <div class="overlay-gradient"></div>
        <div class="panel-left-text">
          <h2>Forgot<br>Password?</h2>
          <p>We'll send a secure reset link to your registered email address.</p>
        </div>
      </div>

      <!-- ═══ RIGHT PANEL ═══ -->
      <div class="panel-right" @formSlide>
        <div class="form-wrap">

          <h1 class="form-heading">Forgot Password?</h1>
          <span class="badge">Admin Portal</span>

          @if (!submitted()) {
            <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>

              <p class="description">
                Enter your email to receive a reset link. We will send security
                instructions to your registered administrator address.
              </p>

              <div class="field">
                <label for="fp-email" class="field-label">EMAIL ADDRESS</label>
                <input
                  id="fp-email" type="email" formControlName="email"
                  autocomplete="email" placeholder="name@editorial.com"
                  class="input"
                  [class.error]="emailInvalid"
                  [class.success]="emailValid"
                  aria-describedby="fp-email-error"
                />
                @if (emailInvalid) {
                  <p id="fp-email-error" class="field-error" role="alert">{{ emailError }}</p>
                }
              </div>

              <button type="submit" [disabled]="loading()" class="btn">
                @if (loading()) {
                  <svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" opacity=".25"/>
                    <path fill="currentColor" opacity=".75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Sending...
                } @else {
                  Send Reset Link
                }
              </button>

            </form>
          } @else {
            <div class="success-box" role="status" aria-live="polite">
              <div class="success-box-inner">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                     style="flex-shrink:0;margin-top:2px" aria-hidden="true">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                  <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <p>If an account exists for this email, a reset link has been sent. Please check your inbox.</p>
              </div>
            </div>
          }

          <a routerLink="/login" class="back-link">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
            Back to Sign In
          </a>

        </div>
      </div>
    </div>
  `
})
export class ForgotPasswordComponent {
  readonly forgotImage = FORGOT_IMAGE;

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

  loading = signal(false);
  submitted = signal(false);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  get emailControl() { return this.form.get('email')!; }
  get emailInvalid() { return this.emailControl.invalid && this.emailControl.touched; }
  get emailValid() { return this.emailControl.valid && this.emailControl.touched; }

  get emailError(): string {
    if (this.emailControl.hasError('required')) return 'Email is required.';
    if (this.emailControl.hasError('email')) return 'Please enter a valid email address.';
    return '';
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.authService.forgotPassword(this.form.value.email!).subscribe({
      next: () => { this.loading.set(false); this.submitted.set(true); },
      error: () => { this.loading.set(false); this.submitted.set(true); }
    });
  }
}
