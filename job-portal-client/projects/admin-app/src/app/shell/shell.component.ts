import { Component, inject, signal, computed, HostListener } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService, ToastComponent, NotificationService } from '@shared';
import { HttpClient } from '@angular/common/http';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  badge?: number;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ToastComponent, DatePipe],
  template: `
    <div class="flex h-screen overflow-hidden bg-white">
      <!-- Sidebar overlay for mobile -->
      @if (sidebarOpen()) {
        <div class="fixed inset-0 bg-black/20 z-40 md:hidden" (click)="sidebarOpen.set(false)"></div>
      }

      <!-- Sidebar -->
      <aside
        class="w-[220px] flex-shrink-0 bg-white border-r border-border flex flex-col z-50 transition-transform duration-200"
        [class.fixed]="true"
        [class.inset-y-0]="true"
        [class.-translate-x-full]="!sidebarOpen()"
        [class.translate-x-0]="sidebarOpen()"
        [class.md:relative]="true"
        [class.md:translate-x-0]="true"
      >
        <!-- Logo -->
        <div class="px-5 py-5 border-b border-border">
          <p class="text-base font-bold text-content">Job Portal</p>
          <p class="text-[10px] tracking-widest text-content-muted uppercase mt-0.5">Admin Portal</p>
        </div>

        <!-- Nav -->
        <nav class="flex-1 overflow-y-auto py-4 px-3 space-y-0.5" aria-label="Main navigation">
          @for (item of navItems; track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="border-l-[3px] border-primary bg-primary/5 text-content font-semibold !pl-[9px]"
              [routerLinkActiveOptions]="{ exact: false }"
              class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-content-secondary hover:bg-surface hover:text-content transition-colors relative"
              (click)="sidebarOpen.set(false)"
            >
              <span class="w-4 h-4 flex-shrink-0" [innerHTML]="item.icon" aria-hidden="true"></span>
              <span>{{ item.label }}</span>
              @if (item.badge && item.badge > 0) {
                <span class="ml-auto bg-red-100 text-red-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {{ item.badge }}
                </span>
              }
            </a>
          }
        </nav>

        <!-- User area -->
        <div class="px-4 py-4 border-t border-border">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
              {{ userInitials() }}
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium text-content truncate">{{ userName() }}</p>
              <p class="text-xs text-content-muted">Super Admin</p>
            </div>
            <button (click)="logout()" class="text-red-500 hover:text-red-700 transition-colors" aria-label="Logout" title="Logout">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <!-- Main area -->
      <div class="flex-1 flex flex-col overflow-hidden">
        <!-- Topbar -->
        <header class="h-14 bg-white border-b border-border flex items-center px-6 gap-4 flex-shrink-0">
          <!-- Hamburger (mobile) -->
          <button
            class="md:hidden text-content-secondary hover:text-content"
            (click)="sidebarOpen.set(!sidebarOpen())"
            aria-label="Toggle navigation menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>

          <!-- Search removed -->
          <div class="flex-1"></div>

          <div class="flex items-center gap-3 ml-auto">
            <!-- Notification bell -->
            <div class="relative flex items-center" data-dropdown="notif">
              <button
                (click)="notifOpen.set(!notifOpen())"
                class="relative flex items-center justify-center w-9 h-9 rounded-full text-content-secondary hover:text-content hover:bg-surface transition-colors"
                aria-label="Notifications"
                [attr.aria-expanded]="notifOpen()"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                @if (notificationService.unreadCount() > 0) {
                  <span class="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {{ notificationService.unreadCount() > 9 ? '9+' : notificationService.unreadCount() }}
                  </span>
                }
              </button>
              @if (notifOpen()) {
                <div
                  class="absolute right-0 top-11 bg-white border border-border rounded-lg shadow-lg py-3 w-72 z-50"
                >
                  <div class="flex items-center justify-between px-4 mb-2">
                    <p class="text-xs font-semibold uppercase tracking-widest text-content-muted">Notifications</p>
                    @if (notificationService.unreadCount() > 0) {
                      <button (click)="notificationService.markAllRead()" class="text-xs text-primary hover:underline">Mark all read</button>
                    }
                  </div>
                  @if (notificationService.notifications().length === 0) {
                    <div class="px-4 py-3 text-sm text-content-secondary text-center">No notifications</div>
                  } @else {
                    <div class="max-h-64 overflow-y-auto">
                      @for (notif of notificationService.notifications(); track notif.id) {
                        <div class="px-4 py-2.5 hover:bg-surface transition-colors" [class.bg-blue-50]="!notif.read">
                          <p class="text-sm text-content">{{ notif.message }}</p>
                          <p class="text-xs text-content-muted mt-0.5">{{ notif.timestamp | date:'short' }}</p>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
            <button
              (click)="logout()"
              class="text-sm text-red-600 hover:text-red-700 font-medium transition-colors"
              aria-label="Logout"
            >Logout</button>
          </div>
        </header>

        <!-- Content -->
        <main class="flex-1 overflow-y-auto p-8 bg-white">
          <router-outlet />
        </main>
      </div>
    </div>
    <lib-toast />
  `
})
export class ShellComponent {
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  private router = inject(Router);
  notificationService = inject(NotificationService);

  sidebarOpen = signal(false);
  notifOpen = signal(false);
  pendingJobsCount = signal(0);

  userName = computed(() => this.authService.currentUser()?.displayName ?? 'Admin');
  userInitials = computed(() => {
    const name = this.userName();
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  });

  navItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>' },
    { label: 'Users', route: '/users', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' },
    { label: 'Job Moderation', route: '/jobs', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>' },
    { label: 'Audit Logs', route: '/audit-logs', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>' },
    { label: 'Reports', route: '/reports', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>' },
    { label: 'My Profile', route: '/profile', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' },
  ];

  constructor() {
    this.loadPendingCount();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('[data-dropdown="notif"]')) this.notifOpen.set(false);
  }

  logout(): void {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login'])
    });
  }

  private loadPendingCount(): void {
    this.http.get<{ data: unknown[] }>('/gateway/admin/jobs/moderation-queue').subscribe({
      next: (res) => {
        this.pendingJobsCount.set(Array.isArray(res.data) ? res.data.length : 0);
        const jobItem = this.navItems.find(i => i.route === '/jobs');
        if (jobItem) jobItem.badge = this.pendingJobsCount();
      },
      error: () => {}
    });
  }
}
