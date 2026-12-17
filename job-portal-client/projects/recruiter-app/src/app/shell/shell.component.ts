import { Component, inject, signal, computed, OnInit, HostListener } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService, ToastComponent, NotificationService } from '@shared';
import { WalletService } from '../services/wallet.service';

interface NavItem {
  label: string;
  route: string;
  icon: string;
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
          <p class="text-[10px] tracking-widest text-content-muted uppercase mt-0.5">Recruiter Portal</p>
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
            </a>
          }
        </nav>

        <!-- Post a New Job button -->
        <div class="px-3 pb-3">
          <a
            routerLink="/jobs/new"
            class="block w-full bg-primary text-white rounded-lg py-2.5 text-sm font-semibold text-center hover:bg-primary-hover transition-colors"
          >
            Post a New Job
          </a>
        </div>

        <!-- User area -->
        <div class="px-4 py-4 border-t border-border">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
              {{ userInitials() }}
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium text-content truncate">{{ userName() }}</p>
              <p class="text-xs text-content-muted">Recruiter</p>
            </div>
            <span class="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" aria-label="Online"></span>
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
            <!-- Wallet balance badge -->
            <span class="bg-surface border border-border rounded-full px-3 py-1 text-xs font-semibold text-content">
              💎 {{ walletService.balance() }} pts
            </span>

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

            <!-- Post Job button -->
            <a
              routerLink="/jobs/new"
              class="bg-primary text-white rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary-hover transition-colors"
            >
              Post Job
            </a>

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
                <div class="absolute right-0 top-11 bg-white border border-border rounded-lg shadow-lg py-1 w-40 z-50">
                  <a routerLink="/profile" (click)="userMenuOpen.set(false)" class="block px-4 py-2 text-sm text-content hover:bg-surface">My Profile</a>
                  <a routerLink="/wallet" (click)="userMenuOpen.set(false)" class="block px-4 py-2 text-sm text-content hover:bg-surface">Wallet</a>
                  <hr class="border-border my-1" />
                  <button (click)="logout()" class="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50">Logout</button>
                </div>
              }
            </div>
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
export class ShellComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  walletService = inject(WalletService);
  notificationService = inject(NotificationService);

  sidebarOpen = signal(false);
  userMenuOpen = signal(false);
  notifOpen = signal(false);

  userName = computed(() => this.authService.currentUser()?.displayName ?? 'Recruiter');
  userInitials = computed(() => {
    const name = this.userName();
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  });

  navItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>' },
    { label: 'My Job Postings', route: '/jobs', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>' },
    { label: 'Applications', route: '/applications', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' },
    { label: 'Wallet', route: '/wallet', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>' },
    { label: 'My Profile', route: '/profile', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' },
  ];

  ngOnInit(): void {
    this.walletService.refreshBalance();
  }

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
