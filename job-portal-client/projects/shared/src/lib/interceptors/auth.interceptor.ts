import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';
import { AuthService } from '../services/auth.service';
import { Router } from '@angular/router';

const HTTP_ERROR_MESSAGES: Record<number, string> = {
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  500: 'Something went wrong. Please try again later.',
};

// Module-level state for token refresh coordination
let isRefreshing = false;
// Emits `true` once a refresh completes successfully, allowing queued requests to retry
const refreshDone$ = new BehaviorSubject<boolean>(false);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const toastService = inject(ToastService);
  const authService = inject(AuthService);
  const router = inject(Router);

  // Attach Bearer token to all requests
  const token = localStorage.getItem('access_token');
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      // Handle 401 — try to refresh token once, then retry the original request.
      // Auth endpoints themselves are excluded to avoid infinite loops.
      const isAuthEndpoint =
        req.url.includes('/auth/refresh-token') ||
        req.url.includes('/auth/login') ||
        req.url.includes('/auth/logout');

      if (err.status === 401 && !isAuthEndpoint) {
        if (!isRefreshing) {
          isRefreshing = true;
          refreshDone$.next(false);

          return authService.refreshToken().pipe(
            switchMap(() => {
              isRefreshing = false;
              refreshDone$.next(true);

              // Retry original request with the new token
              const newToken = localStorage.getItem('access_token');
              const retryReq = newToken
                ? req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } })
                : req;
              return next(retryReq);
            }),
            catchError((refreshErr) => {
              isRefreshing = false;
              refreshDone$.next(false);
              // Refresh failed — session expired, force logout
              authService.clearTokens();
              toastService.show('error', 'Your session has expired. Please log in again.');
              router.navigate(['/login']);
              return throwError(() => refreshErr);
            })
          );
        } else {
          // Another refresh is already in progress — wait for it to complete, then retry
          return refreshDone$.pipe(
            filter(done => done === true),
            take(1),
            switchMap(() => {
              const newToken = localStorage.getItem('access_token');
              const retryReq = newToken
                ? req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } })
                : req;
              return next(retryReq);
            })
          );
        }
      }

      // Show toast for server errors (5xx); 401/400 are handled by individual components
      if (err.status >= 500) {
        toastService.show('error', HTTP_ERROR_MESSAGES[err.status] ?? 'Something went wrong. Please try again later.');
      }

      return throwError(() => err);
    })
  );
};
