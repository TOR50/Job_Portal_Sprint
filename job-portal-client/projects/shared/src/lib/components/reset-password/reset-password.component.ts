import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { trigger, transition, style, animate } from '@angular/animations';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const pw = control.get('password')?.value;
  const cpw = control.get('confirmPassword')?.value;
  return pw && cpw && pw !== cpw ? { passwordMismatch: true } : null;
}

/**
 * Figma node 2:169 — "Modern luxury office interior"
 * Dark B&W industrial office with glass partitions, black ceiling, concrete floor.
 * File: public/images/reset-password-office.jpg
 */
const RESET_IMAGE = 'images/reset-password-office.jpg';

@Component({
  selector: 'lib-reset-password',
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

    /* ── Left panel (768px per Figma) ── */
    .panel-left {
      display:none; position:relative; overflow:hidden;
      flex-shrink:0; width:768px; background:#1a1a1a;
    }
    @media (min-width:1024px) { .panel-left { display:block; } }

    .hero-img {
      position:absolute; inset:0; width:100%; height:100%;
      object-fit:cover; object-position:center;
      /* Image is naturally dark B&W — no filter needed */
    }
    .overlay-dark {
      position:absolute; inset:0;
      background:linear-gradient(to top, rgba(10,10,10,.9) 0%, rgba(10,10,10,.3) 50%, transparent 80%);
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
      color:rgba(255,255,255,.65); margin:0;
    }

    /* ── Right panel (512px per Figma) ── */
    .panel-right {
      flex:1; display:flex; align-items:center; justify-content:center;
      overflow-y:auto; padding:40px 48px;
      background:#ffffff;
    }
    .form-wrap { width:100%; max-width:320px; }

    /* Heading */
    .form-heading {
      font-size:28px; font-weight:700; color:#281716;
      letter-spacing:-.7px; margin:0 0 8px;
    }
    .form-subheading {
      font-size:14px; color:#5c3f3e; margin:0 0 32px;
    }

    /* Field */
    .field { margin-bottom:24px; }
    .field-label {
      display:block; font-size:11px; font-weight:700;
      text-transform:uppercase; letter-spacing:1px;
      color:#5c3f3e; margin-bottom:8px;
    }
    .input-wrap { position:relative; }
    .input {
      width:100%; padding:18px 48px 18px 16px; font-size:16px;
      border:1px solid transparent; border-radius:6px;
      outline:none; transition:border-color .15s;
      background:#fff0ef; color:#281716; box-sizing:border-box;
    }
    .input::placeholder { color:rgba(92,63,62,.4); }
    .input:focus { border-color:#bb0020; }
    .input.error { border-color:#DC2626; }
    .input.success { border-color:#16A34A; }
    .eye-btn {
      position:absolute; right:14px; top:50%; transform:translateY(-50%);
      background:none; border:none; cursor:pointer; color:#5c3f3e;
      padding:0; display:flex; align-items:center;
    }
    .field-hint { font-size:11px; color:#5c3f3e; margin-top:4px; }
    .field-error { font-size:12px; color:#DC2626; margin-top:4px; }

    /* Button */
    .btn {
      width:100%; padding:14px; border-radius:6px;
      color:#fff; font-weight:700; font-size:14px;
      letter-spacing:.35px; text-transform:uppercase;
      background:linear-gradient(135deg,#bb0020 0%,#4a0033 100%);
      box-shadow:0 20px 25px -5px rgba(187,0,32,.1),0 8px 10px -6px rgba(187,0,32,.1);
      border:none; cursor:pointer;
      display:flex; align-items:center; justify-content:center; gap:8px;
      transition:opacity .15s; margin-bottom:0;
    }
    .btn:disabled { opacity:.6; cursor:not-allowed; }

    /* Invalid token */
    .error-box {
      background:rgba(220,38,38,.08); border:1px solid rgba(220,38,38,.2);
      border-radius:8px; padding:20px; font-size:14px; color:#b91c1c;
    }

    /* Back link */
    .back-link {
      display:inline-flex; align-items:center; gap:6px;
      font-size:13px; font-weight:700; color:#5c3f3e;
      text-decoration:none; margin-top:24px; letter-spacing:.2px;
      text-transform:uppercase;
    }
    .back-link:hover { color:#bb0020; }
  `],
  template: `
    <div class="page">

      <!-- ═══ LEFT PANEL (768px) ═══ -->
      <div class="panel-left" @panelSlide>
        <img [src]="resetImage" alt="" aria-hidden="true" class="hero-img" />
        <div class="overlay-dark"></div>
        <div class="panel-left-text">
          <h2>Reset<br>Password</h2>
          <p>Enter your new password below to regain access to your account.</p>
        </div>
      </div>

      <!-- ═══ RIGHT PANEL ═══ -->
      <div class="panel-right" @formSlide>
        <div class="form-wrap">

          <h1 class="form-heading">Reset Password</h1>
          <p class="form-subheading">Enter your new password below.</p>

          @if (!token()) {
            <div class="error-box" role="alert">
              This reset link is invalid or has expired.
            </div>
            <a routerLink="/forgot-password" class="back-link">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
              Request a new reset link
            </a>
          } @else {
            <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>

              <!-- New Password -->
              <div class="field">
                <label for="rp-password" class="field-label">NEW PASSWORD</label>
                <div class="input-wrap">
                  <input
                    id="rp-password"
                    [type]="showPassword() ? 'text' : 'password'"
                    formControlName="password"
                    autocomplete="new-password"
                    placeholder="••••••••"
                    class="input"
                    [class.error]="isInvalid('password')"
                    [class.success]="isValid('password')"
                    aria-describedby="rp-password-hint rp-password-error"
                  />
                  <button type="button" class="eye-btn"
                          (click)="showPassword.set(!showPassword())"
                          [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'">
                    @if (showPassword()) {
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    } @else {
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    }
                  </button>
                </div>
                @if (isInvalid('password')) {
                  <p id="rp-password-error" class="field-error" role="alert">
                    Password must be at least 8 characters.
                  </p>
                } @else {
                  <p id="rp-password-hint" class="field-hint">
                    Password must be at least 8 characters.
                  </p>
                }
              </div>

              <!-- Confirm Password -->
              <div class="field" style="margin-bottom:28px">
                <label for="rp-confirm" class="field-label">CONFIRM NEW PASSWORD</label>
                <div class="input-wrap">
                  <input
                    id="rp-confirm"
                    [type]="showPassword() ? 'text' : 'password'"
                    formControlName="confirmPassword"
                    autocomplete="new-password"
                    placeholder="••••••••"
                    class="input"
                    [class.error]="confirmInvalid"
                    [class.success]="confirmValid"
                    aria-describedby="rp-confirm-error"
                  />
                  <button type="button" class="eye-btn"
                          (click)="showPassword.set(!showPassword())"
                          aria-label="Toggle password visibility">
                    @if (showPassword()) {
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    } @else {
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    }
                  </button>
                </div>
                @if (confirmInvalid) {
                  <p id="rp-confirm-error" class="field-error" role="alert">{{ confirmError }}</p>
                }
              </div>

              <!-- Submit -->
              <button type="submit" [disabled]="loading()" class="btn">
                @if (loading()) {
                  <svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" opacity=".25"/>
                    <path fill="currentColor" opacity=".75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Resetting...
                } @else {
                  Reset Password
                  <svg width="9" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                       stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6"/>
                  </svg>
                }
              </button>

            </form>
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
export class ResetPasswordComponent implements OnInit {
  readonly resetImage = RESET_IMAGE;

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  loading = signal(false);
  showPassword = signal(false);
  token = signal<string | null>(null);

  form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
  }, { validators: passwordMatchValidator });

  ngOnInit(): void {
    this.route.queryParams.subscribe(p => this.token.set(p['token'] ?? null));
  }

  isInvalid(f: string) { const c = this.form.get(f); return !!(c?.invalid && c?.touched); }
  isValid(f: string) { const c = this.form.get(f); return !!(c?.valid && c?.touched); }

  get confirmInvalid() {
    const c = this.form.get('confirmPassword');
    return !!(c?.touched && (c?.invalid || this.form.hasError('passwordMismatch')));
  }
  get confirmValid() {
    const c = this.form.get('confirmPassword');
    return !!(c?.touched && c?.valid && !this.form.hasError('passwordMismatch'));
  }
  get confirmError(): string {
    const c = this.form.get('confirmPassword');
    if (c?.hasError('required')) return 'Please confirm your password.';
    if (this.form.hasError('passwordMismatch')) return 'Passwords do not match.';
    return '';
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading() || !this.token()) return;
    this.loading.set(true);
    this.authService.resetPassword(this.token()!, this.form.value.password!).subscribe({
      next: () => {
        this.loading.set(false);
        this.toastService.show('success', 'Password reset successfully.');
        this.router.navigate(['/login']);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.toastService.show('error',
          err.status === 400 ? 'This reset link is invalid or has expired.'
                             : 'An unexpected error occurred. Please try again.');
      }
    });
  }
}
