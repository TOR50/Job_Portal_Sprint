import { Component, Input, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'lib-login',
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
    ]),
    trigger('staggerFields', [
      transition(':enter', [
        query('.form-field', [
          style({ opacity: 0, transform: 'translateY(20px)' }),
          stagger(80, [
            animate('400ms cubic-bezier(0.35, 0, 0.25, 1)', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  styles: [`
    :host { display: block; }
    .hero-img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center; }
    .input-field {
      width:100%; padding:18px 16px; font-size:16px; border:1px solid transparent;
      border-radius:6px; outline:none; transition:border-color .2s, box-shadow .2s;
      background:#fff0ef; color:#281716;
    }
    .input-field::placeholder { color:rgba(92,63,62,0.4); }
    .input-field:focus { border-color:#bb0020; box-shadow: 0 0 0 3px rgba(187,0,32,0.1); }
    .input-field.error { border-color:#DC2626; }
    .input-field.success { border-color:#16A34A; }
    .input-field-white { background:#ffffff; }
    .btn-primary {
      width:100%; padding:16px; border-radius:6px; color:#fff; font-weight:700;
      font-size:14px; letter-spacing:.35px; text-transform:uppercase;
      background:linear-gradient(135deg,#bb0020 0%,#4a0033 100%);
      box-shadow:0 20px 25px -5px rgba(187,0,32,.1),0 8px 10px -6px rgba(187,0,32,.1);
      border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;
      transition:opacity .15s, transform .15s, box-shadow .15s;
    }
    .btn-primary:not(:disabled):hover { transform: translateY(-2px); box-shadow:0 24px 30px -5px rgba(187,0,32,.2); }
    .btn-primary:disabled { opacity:.6; cursor:not-allowed; }
    .btn-primary-lg { padding:16px; font-size:16px; border-radius:8px; }
    .label { font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:1px; color:#5c3f3e; }
    .label-lg { font-size:12px; letter-spacing:.6px; }
  `],
  template: `
    <div class="flex h-screen overflow-hidden" [style.background]="adminVariant ? '#fff0ef' : '#fff8f7'">

      <!-- ═══ LEFT PANEL ═══ -->
      <div class="hidden lg:block relative overflow-hidden flex-shrink-0"
           @panelSlide
           [style.width]="'50%'"
           [style.background]="leftPanelBg">

        <!-- Background image — covers the entire panel -->
        @if (heroImageUrl) {
          <img [src]="heroImageUrl" alt="" aria-hidden="true" class="hero-img" />
        }

        <!-- Colour overlay -->
        <div class="absolute inset-0" [style]="overlayStyle"></div>

        <!-- Bottom-to-top dark gradient (only for non-admin) -->
        @if (!adminVariant) {
          <div class="absolute inset-0"
               style="background:linear-gradient(to top,#281716 0%,rgba(40,23,22,.4) 40%,transparent 70%)"></div>
        }

        <!-- Decorative large letters (recruiter only) -->
        @if (decorativeText) {
          <div class="absolute right-[-96px] inset-y-0 flex items-center opacity-10 pointer-events-none select-none overflow-hidden">
            <span style="font-size:320px;font-weight:900;color:#fff;line-height:1">{{ decorativeText }}</span>
          </div>
        }

        <!-- Hero text (bottom-left, non-admin only) -->
        @if (!adminVariant && heroHeadline) {
          <div class="absolute bottom-0 left-0 right-0 p-16 z-10">
            <h1 class="text-white font-black text-[60px] leading-[1] tracking-[-3px] mb-4"
                [innerHTML]="heroHeadline"></h1>
            @if (heroSubtext) {
              <p class="font-light text-[20px] leading-[1.4]"
                 style="color:rgba(251,219,217,.8)">{{ heroSubtext }}</p>
            }
          </div>
        }
      </div>

      <!-- ═══ RIGHT PANEL ═══ -->
      <div class="flex-1 flex items-center justify-center overflow-y-auto px-6 py-10 relative"
           @formSlide
           [style.background]="adminVariant ? '#fff0ef' : '#fff8f7'">

        <!-- Admin decorative blurred circle -->
        @if (adminVariant) {
          <div class="absolute bottom-0 right-0 w-64 h-64 pointer-events-none"
               style="background:rgba(187,0,32,.05);filter:blur(48px);border-radius:50% 0 0 0"></div>
        }

        <div class="w-full max-w-[448px]">

          <!-- Heading -->
          <div class="mb-10">
            <h2 [style.font-size]="adminVariant ? '48px' : '30px'"
                [style.line-height]="adminVariant ? '1' : '1.2'"
                [style.letter-spacing]="adminVariant ? '-2.4px' : '-1.5px'"
                style="font-weight:900;color:#281716;margin-bottom:8px">{{ heading }}</h2>
            @if (!adminVariant && subheading) {
              <p style="font-size:16px;font-weight:500;color:#5c3f3e">{{ subheading }}</p>
            }
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>

            <!-- Email field -->
            <div style="margin-bottom:24px">
              <label for="login-email" class="label" [class.label-lg]="adminVariant"
                     style="display:block;margin-bottom:8px">EMAIL ADDRESS</label>
              <input
                id="login-email" type="email" formControlName="email"
                autocomplete="email" placeholder="name@company.com"
                class="input-field"
                [class.input-field-white]="adminVariant"
                [class.error]="emailInvalid"
                [class.success]="emailValid"
                aria-describedby="login-email-error"
              />
              @if (emailInvalid) {
                <p id="login-email-error" style="font-size:12px;color:#DC2626;margin-top:4px" role="alert">
                  {{ emailError }}
                </p>
              }
            </div>

            <!-- Password field -->
            <div style="margin-bottom:20px">
              <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:8px">
                <label for="login-password" class="label" [class.label-lg]="adminVariant">PASSWORD</label>
                <a routerLink="/forgot-password"
                   style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#bb0020;text-decoration:none"
                   onmouseover="this.style.textDecoration='underline'"
                   onmouseout="this.style.textDecoration='none'">FORGOT PASSWORD?</a>
              </div>
              <div style="position:relative">
                <input
                  id="login-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password" placeholder="••••••••"
                  class="input-field"
                  [class.input-field-white]="adminVariant"
                  [class.error]="passwordInvalid"
                  style="padding-right:48px"
                  aria-describedby="login-password-error"
                />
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
              @if (passwordInvalid) {
                <p id="login-password-error" style="font-size:12px;color:#DC2626;margin-top:4px" role="alert">
                  Password is required.
                </p>
              }
            </div>

            <!-- Remember me -->
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:28px">
              <input id="login-remember" type="checkbox" formControlName="rememberMe"
                     style="width:20px;height:20px;border-radius:6px;border:1px solid #e6bdba;background:#fff0ef;accent-color:#bb0020;cursor:pointer;flex-shrink:0" />
              <label for="login-remember"
                     style="font-size:14px;font-weight:500;color:#5c3f3e;cursor:pointer">Remember me</label>
            </div>

            <!-- Submit -->
            <button type="submit" [disabled]="loading()" class="btn-primary"
                    [class.btn-primary-lg]="adminVariant">
              @if (loading()) {
                <svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" opacity=".25"/>
                  <path fill="currentColor" opacity=".75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Signing in...
              } @else {
                SIGN IN
              }
            </button>

          </form>

          <!-- Sign up link -->
          @if (registerRoute) {
            <p style="font-size:14px;text-align:center;margin-top:48px;color:#5c3f3e">
              Don't have an account?
              <a [routerLink]="registerRoute"
                 style="font-weight:700;color:#bb0020;text-decoration:none;margin-left:4px"
                 onmouseover="this.style.textDecoration='underline'"
                 onmouseout="this.style.textDecoration='none'">Sign up</a>
            </p>
          }

        </div>
      </div>
    </div>
  `
})
export class LoginComponent {
  @Input() heroImageUrl: string | null = null;
  @Input() leftPanelBg = '#281716';
  @Input() overlayStyle = 'background:rgba(40,23,22,.3)';
  @Input() decorativeText: string | null = null;
  @Input() heroHeadline = '';
  @Input() heroSubtext = '';
  @Input() heading = 'Welcome back';
  @Input() subheading = 'Sign in to your account';
  @Input() registerRoute: string | null = null;
  @Input() adminVariant = false;

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private router = inject(Router);

  loading = signal(false);
  showPassword = signal(false);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    rememberMe: [false],
  });

  get emailControl() { return this.form.get('email')!; }
  get passwordControl() { return this.form.get('password')!; }
  get emailInvalid() { return this.emailControl.invalid && this.emailControl.touched; }
  get emailValid() { return this.emailControl.valid && this.emailControl.touched; }
  get passwordInvalid() { return this.passwordControl.invalid && this.passwordControl.touched; }

  get emailError(): string {
    if (this.emailControl.hasError('required')) return 'Email is required.';
    if (this.emailControl.hasError('email')) return 'Please enter a valid email address.';
    return '';
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    const { email, password } = this.form.value;
    this.authService.login(email!, password!).subscribe({
      next: () => { this.loading.set(false); this.router.navigate(['/dashboard']); },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        const msg = err.status === 401 ? 'Invalid email or password.'
          : err.status === 423 ? 'Account locked. Please try again later.'
          : err.status === 403 ? 'Please verify your email before logging in.'
          : 'An unexpected error occurred. Please try again.';
        this.toastService.show('error', msg);
      }
    });
  }
}
