import { Component, inject, signal, computed, HostListener } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService, ToastComponent, NotificationService } from '@shared';

@Component({
  selector: 'app-top-nav',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToastComponent, DatePipe],
  template: `
    <!-- Sticky topbar -->
    <header class="sticky top-0 z-50 h-16 bg-white border-b border-border flex items-center">
      <div class="w-full max-w-[1200px] mx-auto px-6 flex items-center gap-6">
        <!-- Logo -->
        <a routerLink="/dashboard" class="text-base font-bold text-content flex-shrink-0">Job Portal</a>

        <!-- Nav links center -->
        <nav class="flex items-center gap-1 flex-1 justify-center" aria-label="Main navigation">
          @for (link of navLinks; track link.route) {
            <a
              [routerLink]="link.route"
              routerLinkActive="border-b-2 border-primary text-content font-semibold"
              [routerLinkActiveOptions]="{ exact: false }"
              class="px-4 py-5 text-sm text-content-secondary hover:text-content transition-colors border-b-2 border-transparent"
            >
              {{ link.label }}
            </a>
          }
        </nav>

        <!-- Right: notification bell + user avatar dropdown -->
        <div class="flex items-center gap-4 flex-shrink-0">
          <!-- Notification bell -->
          <div class="relative flex items-center" data-dropdown="notif">
            <button
              (click)="notifOpen.set(!notifOpen())"
              class="relative flex items-center justify-center w-9 h-9 rounded-full text-content-secondary hover:text-content hover:bg-surface transition-colors"
              aria-label="Notifications"
              [attr.aria-expanded]="notifOpen()"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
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

          <!-- User avatar dropdown -->
          <div class="relative flex items-center" data-dropdown="user">
            <button
              (click)="userMenuOpen.set(!userMenuOpen())"
              class="w-9 h-9 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center hover:bg-primary-hover transition-colors"
              aria-label="User menu"
              [attr.aria-expanded]="userMenuOpen()"
            >
              {{ userInitials() }}
            </button>
            @if (userMenuOpen()) {
              <div
                class="absolute right-0 top-11 bg-white border border-border rounded-lg shadow-lg py-1 w-44 z-50"
                (click)="userMenuOpen.set(false)"
              >
                <a routerLink="/profile" class="block px-4 py-2 text-sm text-content hover:bg-surface">My Profile</a>
                <hr class="border-border my-1" />
                <button (click)="logout()" class="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50">Logout</button>
              </div>
            }
          </div>
        </div>
      </div>
    </header>

    <!-- Content area -->
    <main class="flex-1">
      <div class="max-w-[1200px] mx-auto px-6 py-8">
        <router-outlet />
      </div>
    </main>
    <lib-toast />
  `
})
export class TopNavComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  notificationService = inject(NotificationService);

  userMenuOpen = signal(false);
  notifOpen = signal(false);

  userName = computed(() => this.authService.currentUser()?.displayName ?? 'User');
  userInitials = computed(() => {
    const name = this.userName();
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  });

  navLinks = [
    { label: 'Opportunities', route: '/jobs' },
    { label: 'My Applications', route: '/applications' },
    { label: 'My Resumes', route: '/resumes' },
    { label: 'My Profile', route: '/profile' },
  ];

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('[data-dropdown="notif"]')) this.notifOpen.set(false);
    if (!target.closest('[data-dropdown="user"]')) this.userMenuOpen.set(false);
  }

  logout(): void {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login'])
    });
  }
}
