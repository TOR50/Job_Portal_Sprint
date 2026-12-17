import { Routes } from '@angular/router';
import { authGuard, roleGuard } from '@shared';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('@shared').then(m => m.LoginComponent),
    data: {
      adminVariant: true,
      heroImageUrl: 'https://www.figma.com/api/mcp/asset/de33fc26-7f3e-45b4-9dd3-83c9a950ff67',
      leftPanelBg: '#281716',
      overlayStyle: 'background:rgba(187,0,32,.1);mix-blend-mode:multiply',
      heroHeadline: '',
      heroSubtext: '',
      heading: 'Admin Portal',
      subheading: '',
    }
  },
  { path: 'forgot-password', loadComponent: () => import('@shared').then(m => m.ForgotPasswordComponent) },
  { path: 'reset-password', loadComponent: () => import('@shared').then(m => m.ResetPasswordComponent) },
  { path: 'verify-email', loadComponent: () => import('@shared').then(m => m.VerifyEmailComponent) },
  { path: 'verify-email-sent', loadComponent: () => import('@shared').then(m => m.VerifyEmailSentComponent) },
  { path: 'unauthorized', loadComponent: () => import('@shared').then(m => m.UnauthorizedComponent) },
  {
    path: '',
    canActivate: [authGuard, roleGuard('Admin')],
    loadComponent: () => import('./shell/shell.component').then(m => m.ShellComponent),
    children: [
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'users', loadComponent: () => import('./pages/users/users.component').then(m => m.UsersComponent) },
      { path: 'jobs', loadComponent: () => import('./pages/jobs/jobs.component').then(m => m.JobsComponent) },
      { path: 'audit-logs', loadComponent: () => import('./pages/audit-logs/audit-logs.component').then(m => m.AuditLogsComponent) },
      { path: 'reports', loadComponent: () => import('./pages/reports/reports.component').then(m => m.ReportsComponent) },
      { path: 'profile', loadComponent: () => import('./pages/profile/profile.component').then(m => m.ProfileComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ]
  },
  { path: '**', loadComponent: () => import('@shared').then(m => m.NotFoundComponent) },
];
