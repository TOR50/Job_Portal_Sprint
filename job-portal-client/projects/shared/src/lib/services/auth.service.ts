import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  UserProfile,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  ResponseEnvelope
} from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  currentUser = signal<UserProfile | null>(null);
  /** Email of a just-registered user awaiting verification — cleared on login */
  pendingVerificationEmail = signal<string | null>(null);

  constructor() {
    this.initFromStorage();
  }

  initFromStorage(): void {
    const token = localStorage.getItem('access_token');
    if (token) {
      try {
        const decoded = this.decodeJwt(token);
        if (decoded && (decoded['exp'] as number) * 1000 > Date.now()) {
          // .NET ClaimTypes.Role serializes to the full URI in JWT
          const roleClaimKey = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
          const role = (decoded[roleClaimKey] ?? decoded['role']) as string;
          this.currentUser.set({
            id: decoded['sub'] as string,
            email: decoded['email'] as string,
            displayName: (decoded['displayName'] ?? decoded['email']) as string,
            role: role as 'Admin' | 'JobSeeker' | 'Recruiter',
            emailVerified: (decoded['emailVerified'] ?? true) as boolean,
            createdAt: (decoded['createdAt'] ?? '') as string,
          });
        } else {
          this.clearTokens();
        }
      } catch {
        this.clearTokens();
      }
    }
  }

  private decodeJwt(token: string): Record<string, unknown> | null {
    try {
      const payload = token.split('.')[1];
      if (!payload) return null;

      // JWT payload is base64url-encoded; normalize before decoding.
      const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');

      return JSON.parse(atob(padded));
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<void> {
    return this.http
      .post<ResponseEnvelope<LoginResponse>>('/gateway/auth/login', { email, password } as LoginRequest, { withCredentials: true })
      .pipe(
        tap(res => {
          localStorage.setItem('access_token', res.data.accessToken);
          // refresh_token is now in HttpOnly cookie — do NOT store in localStorage
          this.initFromStorage();
        }),
        map(() => void 0)
      );
  }

  register(payload: RegisterRequest): Observable<void> {
    return this.http
      .post<ResponseEnvelope<unknown>>('/gateway/auth/register', payload)
      .pipe(
        tap(() => this.pendingVerificationEmail.set(payload.email)),
        map(() => void 0)
      );
  }

  logout(): Observable<void> {
    return this.http
      .post<ResponseEnvelope<unknown>>('/gateway/auth/logout', {}, { withCredentials: true })
      .pipe(
        tap(() => {
          this.clearTokens();
          this.router.navigate(['/login']);
        }),
        map(() => void 0)
      );
  }

  refreshToken(): Observable<void> {
    return this.http
      .post<ResponseEnvelope<LoginResponse>>('/gateway/auth/refresh-token', {}, { withCredentials: true })
      .pipe(
        tap(res => {
          localStorage.setItem('access_token', res.data.accessToken);
          // new refresh_token cookie is set by server
          this.initFromStorage();
        }),
        map(() => void 0)
      );
  }

  forgotPassword(email: string): Observable<void> {
    return this.http
      .post<ResponseEnvelope<unknown>>('/gateway/auth/forgot-password', { email })
      .pipe(map(() => void 0));
  }

  resendVerification(email: string): Observable<void> {
    return this.http
      .post<ResponseEnvelope<unknown>>('/gateway/auth/resend-verification', { email })
      .pipe(map(() => void 0));
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http
      .post<ResponseEnvelope<unknown>>('/gateway/auth/reset-password', { token, newPassword })
      .pipe(map(() => void 0));
  }

  verifyEmail(token: string): Observable<void> {
    return this.http
      .get<ResponseEnvelope<unknown>>(`/gateway/auth/verify-email?token=${token}`)
      .pipe(map(() => void 0));
  }

  getMe(): Observable<UserProfile> {
    return this.http
      .get<ResponseEnvelope<UserProfile>>('/gateway/auth/me')
      .pipe(
        tap(res => this.currentUser.set(res.data)),
        map(res => res.data)
      );
  }

  updateMe(displayName: string): Observable<UserProfile> {
    return this.http
      .put<ResponseEnvelope<UserProfile>>('/gateway/auth/me', { displayName })
      .pipe(
        tap(res => this.currentUser.set(res.data)),
        map(res => res.data)
      );
  }

  clearTokens(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token'); // clean up legacy
    this.currentUser.set(null);
  }

  isAuthenticated(): boolean {
    const token = localStorage.getItem('access_token');
    if (!token) return false;
    try {
      const decoded = this.decodeJwt(token);
      return !!decoded && (decoded['exp'] as number) * 1000 > Date.now();
    } catch {
      return false;
    }
  }

  getRole(): string | null {
    return this.currentUser()?.role ?? null;
  }
}
