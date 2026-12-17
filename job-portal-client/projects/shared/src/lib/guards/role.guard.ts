import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard = (requiredRole: string): CanActivateFn => () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // First try the signal (already decoded)
  const user = authService.currentUser();
  if (user?.role === requiredRole) {
    return true;
  }

  // Fallback: decode JWT directly in case signal hasn't updated yet
  const token = localStorage.getItem('access_token');
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      // .NET ClaimTypes.Role uses the full URI
      const roleClaimKey = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
      const role = payload[roleClaimKey] ?? payload['role'] ?? '';
      if (role === requiredRole) {
        // Re-init the signal so it's correct going forward
        authService.initFromStorage();
        return true;
      }
    } catch {
      // ignore
    }
  }

  return router.createUrlTree(['/unauthorized']);
};
