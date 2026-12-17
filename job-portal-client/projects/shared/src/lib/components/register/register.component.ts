import { Component, Input, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { trigger, transition, style, animate } from '@angular/animations';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const pw = control.get('password')?.value;
  const cpw = control.get('confirmPassword')?.value;
  return pw && cpw && pw !== cpw ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'lib-register',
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
    :host { display:block; }
    .hero-img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center; }
    .input-field {
      width:100%; padding:14px 17px; font-size:14px; border:1px solid transparent;
      border-radius:4px; outline:none; transition:border-color .2s, box-shadow .2s;
      background:#fff0ef; color:#281716; box-sizing:border-box;
    }
    .input-field::placeholder { color:#6b7280; }
    .input-field:focus { border-color:#bb0020; box-shadow: 0 0 0 3px rgba(187,0,32,0.1); }
    .input-field.error { border-color:#DC2626; }
    .input-field.success { border-color:#16A34A; }
    .label { font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:1.2px; color:#5c3f3e; display:block; margin-bottom:8px; }
    .btn-primary {
      width:100%; padding:16px; border-radius:4px; color:#fff; font-weight:700; font-size:16px;
      background:linear-gradient(135deg,#bb0020 0%,#4a0033 100%);
      box-shadow:0 20px 25px -5px rgba(187,0,32,.2),0 8px 10px -6px rgba(187,0,32,.2);
      border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;
      transition:opacity .15s, transform .15s, box-shadow .15s;
    }
    .btn-primary:not(:disabled):hover { transform: translateY(-2px); box-shadow:0 24px 30px -5px rgba(187,0,32,.3); }
    .btn-primary:disabled { opacity:.6; cursor:not-allowed; }
  `],
  template: `
    <div class="flex h-screen overflow-hidden" style="background:#fff8f7">

      <!-- ═══ LEFT PANEL (704px) ═══ -->
      <div class="hidden lg:block relative overflow-hidden flex-shrink-0"
           @panelSlide
           style="width:704px; background:#281716">
        @if (heroImageUrl) {
          <img [src]="heroImageUrl" alt="" aria-hidden="true" class="hero-img" />
        }
        <!-- Dark multiply overlay -->
        <div class="absolute inset-0" style="background:rgba(40,23,22,.4);mix-blend-mode:multiply"></div>
        <!-- Red gradient overlay -->
        <div class="absolute inset-0" style="background:linear-gradient(136deg,#bb0020 0%,#4a0033 100%);opacity:.2"></div>
        <!-- Bottom gradient for text legibility -->
        <div class="absolute inset-0"
             style="background:linear-gradient(to top,rgba(40,23,22,.8) 0%,transparent 55%)"></div>

        <!-- Hero text -->
        <div class="absolute bottom-0 left-0 right-0 p-16 z-10">
          <h1 style="font-size:72px;font-weight:800;color:#fff;line-height:1;letter-spacing:-1.8px;margin-bottom:24px"
              [innerHTML]="heroHeadline"></h1>
          <p style="font-size:20px;font-weight:500;line-height:1.4;color:rgba(255,248,247,.9)">{{ heroSubtext }}</p>
        </div>
      </div>

      <!-- ═══ RIGHT PANEL (576px) ═══ -->
      <div class="flex-1 flex items-center justify-center overflow-y-auto"
           @formSlide
           style="background:#ffffff; padding:80px">
        <div style="width:100%;max-width:416px">

          <!-- Header -->
          <div style="margin-bottom:40px">
            <h2 style="font-size:30px;font-weight:700;color:#281716;letter-spacing:-.75px;margin-bottom:8px">
              {{ heading }}
            </h2>
            <p style="font-size:14px;color:#5c3f3e;line-height:1.5">{{ subheading }}</p>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>

            <!-- Full Name -->
            <div style="margin-bottom:20px">
              <label for="reg-name" class="label">FULL NAME</label>
              <input id="reg-name" type="text" formControlName="fullName" autocomplete="name"
                     [placeholder]="role === 'Recruiter' ? 'E.g. Alexandra Chen' : 'Jane Doe'"
                     class="input-field" [class.error]="isInvalid('fullName')" [class.success]="isValid('fullName')"
                     aria-describedby="reg-name-error" />
              @if (isInvalid('fullName')) {
                <p id="reg-name-error" style="font-size:12px;color:#DC2626;margin-top:4px" role="alert">Full name is required.</p>
              }
            </div>

            <!-- Email -->
            <div style="margin-bottom:20px">
              <label for="reg-email" class="label">EMAIL ADDRESS</label>
              <input id="reg-email" type="email" formControlName="email" autocomplete="email"
                     [placeholder]="role === 'Recruiter' ? 'e.g. alexandra@company.com' : 'jane@example.com'"
                     class="input-field" [class.error]="isInvalid('email')" [class.success]="isValid('email')"
                     aria-describedby="reg-email-error" />
              @if (isInvalid('email')) {
                <p id="reg-email-error" style="font-size:12px;color:#DC2626;margin-top:4px" role="alert">{{ emailError }}</p>
              }
            </div>

            <!-- Password -->
            <div style="margin-bottom:20px">
              <label for="reg-password" class="label">PASSWORD</label>
              <div style="position:relative">
                <input id="reg-password" [type]="showPassword() ? 'text' : 'password'"
                       formControlName="password" autocomplete="new-password"
                       placeholder="Min. 8 characters"
                       class="input-field" [class.error]="isInvalid('password')" [class.success]="isValid('password')"
                       style="padding-right:48px" aria-describedby="reg-password-error" />
                <button type="button" (click)="showPassword.set(!showPassword())"
                        style="position:absolute;right:14px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:#5c3f3e;padding:0;display:flex"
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
                <p id="reg-password-error" style="font-size:12px;color:#DC2626;margin-top:4px" role="alert">
                  Password must be at least 8 characters.
                </p>
              }
              <!-- Strength bar -->
              <div style="display:flex;gap:4px;margin-top:8px" aria-label="Password strength" role="img">
                @for (seg of [0,1,2,3]; track seg) {
                  <div style="height:3px;flex:1;border-radius:9999px;transition:background .2s"
                       [style.background]="getStrengthSegmentColor(seg)"></div>
                }
              </div>
              @if (passwordValue) {
                <p style="font-size:11px;margin-top:4px" [style.color]="strengthLabelColor">{{ strengthLabel }}</p>
              }
            </div>

            <!-- Confirm Password -->
            <div style="margin-bottom:28px">
              <label for="reg-confirm" class="label">CONFIRM PASSWORD</label>
              <input id="reg-confirm" [type]="showPassword() ? 'text' : 'password'"
                     formControlName="confirmPassword" autocomplete="new-password"
                     placeholder="Repeat your password"
                     class="input-field" [class.error]="confirmInvalid" [class.success]="confirmValid"
                     aria-describedby="reg-confirm-error" />
              @if (confirmInvalid) {
                <p id="reg-confirm-error" style="font-size:12px;color:#DC2626;margin-top:4px" role="alert">{{ confirmError }}</p>
              }
            </div>

            <!-- Submit -->
            <button type="submit" [disabled]="loading()" class="btn-primary">
              @if (loading()) {
                <svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" opacity=".25"/>
                  <path fill="currentColor" opacity=".75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Creating account...
              } @else {
                Create Account
              }
            </button>

          </form>

          <!-- Terms -->
          <p style="font-size:12px;text-align:center;margin-top:16px;color:#5c3f3e">
            By signing up, you agree to our
            <span style="font-weight:600;color:#bb0020">Terms of Service</span>
            and
            <span style="font-weight:600;color:#bb0020">Privacy Policy</span>.
          </p>

          <!-- Sign in link -->
          <div style="border-top:1px solid rgba(230,189,186,.2);margin-top:32px;padding-top:32px">
            <p style="font-size:14px;text-align:center;color:#5c3f3e">
              Already have an account?
              <a routerLink="/login"
                 style="font-weight:700;color:#bb0020;text-decoration:none;margin-left:4px"
                 onmouseover="this.style.textDecoration='underline'"
                 onmouseout="this.style.textDecoration='none'">Sign in</a>
            </p>
          </div>

        </div>
      </div>
    </div>
  `
})
export class RegisterComponent {
  @Input() role: 'JobSeeker' | 'Recruiter' = 'JobSeeker';
  @Input() heroImageUrl: string | null = null;
  @Input() leftPanelBg = '#281716';
  @Input() heroHeadline = 'Create your<br>account.';
  @Input() heroSubtext = 'Join the network of world-class talent.';
  @Input() heading = 'Create your account';
  @Input() subheading = 'Join the network of world-class engineers and product innovators.';

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private router = inject(Router);

  loading = signal(false);
  showPassword = signal(false);

  form = this.fb.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
  }, { validators: passwordMatchValidator });

  get passwordValue(): string { return this.form.get('password')?.value ?? ''; }

  get strengthScore(): number {
    const p = this.passwordValue;
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  }

  get strengthLabel(): string { return ['','Weak','Fair','Good','Strong'][this.strengthScore] ?? ''; }
  get strengthLabelColor(): string { return ['','#DC2626','#D97706','#ca8a04','#16A34A'][this.strengthScore] ?? ''; }

  getStrengthSegmentColor(i: number): string {
    const s = this.strengthScore;
    if (i >= s) return '#e6bdba';
    return ['#DC2626','#D97706','#ca8a04','#16A34A'][s - 1] ?? '#e6bdba';
  }

  isInvalid(f: string) { const c = this.form.get(f); return !!(c?.invalid && c?.touched); }
  isValid(f: string) { const c = this.form.get(f); return !!(c?.valid && c?.touched); }

  get emailError(): string {
    const c = this.form.get('email');
    if (c?.hasError('required')) return 'Email is required.';
    if (c?.hasError('email')) return 'Please enter a valid email address.';
    return '';
  }

  get confirmInvalid() { const c = this.form.get('confirmPassword'); return !!(c?.touched && (c?.invalid || this.form.hasError('passwordMismatch'))); }
  get confirmValid() { const c = this.form.get('confirmPassword'); return !!(c?.touched && c?.valid && !this.form.hasError('passwordMismatch')); }

  get confirmError(): string {
    const c = this.form.get('confirmPassword');
    if (c?.hasError('required')) return 'Please confirm your password.';
    if (this.form.hasError('passwordMismatch')) return 'Passwords do not match.';
    return '';
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    const { fullName, email, password } = this.form.value;
    this.authService.register({ displayName: fullName!, email: email!, password: password!, role: this.role }).subscribe({
      next: () => { this.loading.set(false); this.router.navigate(['/verify-email-sent']); },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.toastService.show('error', err.status === 409 ? 'An account with this email already exists.' : 'Registration failed. Please try again.');
      }
    });
  }
}
