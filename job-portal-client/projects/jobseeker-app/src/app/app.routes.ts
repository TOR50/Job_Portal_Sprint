import { Routes } from '@angular/router';
import { authGuard, roleGuard, canDeactivateGuard } from '@shared';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('@shared').then(m => m.LoginComponent),
    data: {
      registerRoute: '/register',
      heroImageUrl: 'https://www.figma.com/api/mcp/asset/ed1d28c9-e0c3-4e23-b02d-64e07924b035',
      leftPanelBg: '#281716',
      overlayStyle: 'background:rgba(187,0,32,.2);mix-blend-mode:multiply',
      heroHeadline: 'Find the job<br>made for you.',
      heroSubtext: `Connecting visionary architects with the world's most prestigious design firms and studios.`,
      heading: 'Welcome Back',
      subheading: 'Access your curated dashboard',
    }
  },
  {
    path: 'register',
    loadComponent: () => import('@shared').then(m => m.RegisterComponent),
    data: {
      role: 'JobSeeker',
      heroImageUrl: 'https://www.figma.com/api/mcp/asset/4b2adba4-4203-49ae-b06f-cf16d797cba9',
      heroHeadline: 'Find the job<br>made for you.',
      heroSubtext: `Connecting visionary talent with the world's most sophisticated creative opportunities.`,
      heading: 'Create your account',
      subheading: 'Join the network of world-class engineers and product innovators.',
    }
  },
  { path: 'forgot-password', loadComponent: () => import('@shared').then(m => m.ForgotPasswordComponent) },
  { path: 'reset-password', loadComponent: () => import('@shared').then(m => m.ResetPasswordComponent) },
  { path: 'verify-email', loadComponent: () => import('@shared').then(m => m.VerifyEmailComponent) },
  { path: 'verify-email-sent', loadComponent: () => import('@shared').then(m => m.VerifyEmailSentComponent) },
  { path: 'unauthorized', loadComponent: () => import('@shared').then(m => m.UnauthorizedComponent) },
  {
    path: '',
    canActivate: [authGuard, roleGuard('JobSeeker')],
    loadComponent: () => import('./shell/top-nav.component').then(m => m.TopNavComponent),
    children: [
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.JobSeekerDashboardComponent) },
      { path: 'jobs', loadComponent: () => import('./pages/find-jobs/find-jobs.component').then(m => m.FindJobsComponent) },
      { path: 'jobs/:id', loadComponent: () => import('./pages/job-detail/job-detail.component').then(m => m.JobDetailComponent) },
      { path: 'applications', loadComponent: () => import('./pages/my-applications/my-applications.component').then(m => m.MyApplicationsComponent) },
      { path: 'applications/:id', loadComponent: () => import('./pages/application-detail/application-detail.component').then(m => m.ApplicationDetailComponent) },
      { path: 'resumes', loadComponent: () => import('./pages/my-resumes/my-resumes.component').then(m => m.MyResumesComponent) },
      {
        path: 'resumes/new',
        loadComponent: () => import('./pages/resume-builder/resume-builder.component').then(m => m.ResumeBuilderComponent),
        canDeactivate: [canDeactivateGuard]
      },
      {
        path: 'resumes/:id/edit',
        loadComponent: () => import('./pages/resume-builder/resume-builder.component').then(m => m.ResumeBuilderComponent),
        canDeactivate: [canDeactivateGuard]
      },
      { path: 'profile', loadComponent: () => import('./pages/profile/profile.component').then(m => m.JobSeekerProfileComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ]
  },
  { path: '**', loadComponent: () => import('@shared').then(m => m.NotFoundComponent) },
];
