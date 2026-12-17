import { Routes } from '@angular/router';
import { authGuard, roleGuard, canDeactivateGuard } from '@shared';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('@shared').then(m => m.LoginComponent),
    data: {
      registerRoute: '/register',
      heroImageUrl: 'https://www.figma.com/api/mcp/asset/6c256b69-c116-48da-a9d3-5806e7f5aeef',
      leftPanelBg: '#281716',
      overlayStyle: 'background:rgba(40,23,22,.2)',
      heroHeadline: `Powering the<br>world's most<br><span style="background:linear-gradient(124deg,#e52836 0%,#4a0033 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">innovative<br>leaders.</span>`,
      heroSubtext: `Access a curated network of the world's most sought-after architectural and editorial talent.`,
      heading: 'Welcome back',
      subheading: 'Continue your search for excellence.',
    }
  },
  {
    path: 'register',
    loadComponent: () => import('@shared').then(m => m.RegisterComponent),
    data: {
      role: 'Recruiter',
      heroImageUrl: 'https://www.figma.com/api/mcp/asset/e3abee35-d7fd-4401-96d2-9f02a132e73e',
      heroHeadline: 'Build your<br>high-impact<br>team.',
      heroSubtext: 'Access a curated ecosystem of world-class engineers, designers, and growth architects.',
      heading: 'Create your recruiter account',
      subheading: `Join the world's most innovative startups and enterprise leaders.`,
    }
  },
  { path: 'forgot-password', loadComponent: () => import('@shared').then(m => m.ForgotPasswordComponent) },
  { path: 'reset-password', loadComponent: () => import('@shared').then(m => m.ResetPasswordComponent) },
  { path: 'verify-email', loadComponent: () => import('@shared').then(m => m.VerifyEmailComponent) },
  { path: 'verify-email-sent', loadComponent: () => import('@shared').then(m => m.VerifyEmailSentComponent) },
  { path: 'unauthorized', loadComponent: () => import('@shared').then(m => m.UnauthorizedComponent) },
  {
    path: '',
    canActivate: [authGuard, roleGuard('Recruiter')],
    loadComponent: () => import('./shell/shell.component').then(m => m.ShellComponent),
    children: [
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'jobs', loadComponent: () => import('./pages/jobs/jobs.component').then(m => m.RecruiterJobsComponent) },
      {
        path: 'jobs/new',
        loadComponent: () => import('./pages/post-job/post-job.component').then(m => m.PostJobComponent),
        canDeactivate: [canDeactivateGuard]
      },
      {
        path: 'jobs/:id/edit',
        loadComponent: () => import('./pages/edit-job/edit-job.component').then(m => m.EditJobComponent),
        canDeactivate: [canDeactivateGuard]
      },
      { path: 'applications', loadComponent: () => import('./pages/applications/applications.component').then(m => m.RecruiterApplicationsComponent) },
      { path: 'applications/:id', loadComponent: () => import('./pages/application-detail/application-detail.component').then(m => m.RecruiterApplicationDetailComponent) },
      { path: 'wallet', loadComponent: () => import('./pages/wallet/wallet.component').then(m => m.WalletComponent) },
      { path: 'profile', loadComponent: () => import('./pages/profile/profile.component').then(m => m.RecruiterProfileComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ]
  },
  { path: '**', loadComponent: () => import('@shared').then(m => m.NotFoundComponent) },
];
