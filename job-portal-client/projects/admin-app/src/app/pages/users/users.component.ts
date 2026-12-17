import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { StatusBadgeComponent, ConfirmDialogComponent } from '@shared';
import { AdminUser } from '@shared';

type RoleFilter = 'All' | 'JobSeeker' | 'Recruiter' | 'Admin';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, StatusBadgeComponent, ConfirmDialogComponent],
  template: `
    <div>
      <h1 class="text-3xl font-bold text-content">User Management</h1>

      <!-- Controls -->
      <div class="flex items-center gap-4 mt-6 mb-4 flex-wrap">
        <input
          type="search"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event); currentPage.set(1)"
          placeholder="Search users..."
          class="flex-1 max-w-sm bg-surface border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          aria-label="Search users"
        />
        <div class="flex gap-1 bg-surface rounded-lg p-1" role="tablist" aria-label="Filter by role">
          @for (tab of roleTabs; track tab) {
            <button
              (click)="activeRole.set(tab); currentPage.set(1)"
              [class]="activeRole() === tab
                ? 'px-3 py-1.5 text-sm rounded-md bg-white shadow-sm font-semibold text-content'
                : 'px-3 py-1.5 text-sm rounded-md text-content-secondary hover:text-content'"
              role="tab"
              [attr.aria-selected]="activeRole() === tab"
            >{{ tab }}</button>
          }
        </div>
        <button
          (click)="refresh()"
          class="flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Refresh
        </button>
      </div>

      <!-- Table -->
      <div class="w-full border border-border rounded-xl overflow-hidden">
        <table class="w-full">
          <thead class="bg-surface">
            <tr>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Avatar</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Display Name</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Email</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Role</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Verified</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Status</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Created</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr>
                <td colspan="8" class="px-4 py-8 text-center text-sm text-content-muted">Loading users...</td>
              </tr>
            } @else if (pagedUsers().length === 0) {
              <tr>
                <td colspan="8" class="px-4 py-8 text-center text-sm text-content-muted">No users found.</td>
              </tr>
            } @else {
              @for (user of pagedUsers(); track user.id) {
                <tr
                  class="border-b border-border hover:bg-surface/50 transition-colors"
                  [class.opacity-50]="user.isDeleted"
                  [class.pointer-events-none]="user.isDeleted"
                >
                  <td class="px-4 py-3">
                    <div class="w-8 h-8 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center">
                      {{ getInitials(user.displayName || user.email) }}
                    </div>
                  </td>
                  <td class="px-4 py-3 text-sm font-medium text-content">{{ user.displayName || '—' }}</td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ user.email }}</td>
                  <td class="px-4 py-3">
                    <lib-status-badge [status]="user.role === 'Admin' ? 'Submitted' : user.role === 'Recruiter' ? 'Reviewed' : 'Pending'" />
                    <span class="sr-only">{{ user.role }}</span>
                    <span class="text-xs text-content-secondary ml-1">{{ user.role }}</span>
                  </td>
                  <td class="px-4 py-3 text-sm font-bold" [class]="user.emailVerified ? 'text-green-600' : 'text-red-600'">
                    {{ user.emailVerified ? '✓' : '✗' }}
                  </td>
                  <td class="px-4 py-3">
                    <lib-status-badge [status]="user.isDeleted ? 'Deleted' : 'Active'" />
                  </td>
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ formatDate(user.createdAt) }}</td>
                  <td class="px-4 py-3">
                    <div class="flex items-center gap-2">
                      <select
                        (change)="changeRole(user.id, $event)"
                        class="border border-border rounded px-2 py-1.5 text-xs hover:bg-surface focus:outline-none"
                        [value]="user.role"
                        aria-label="Change role"
                      >
                        <option value="JobSeeker">JobSeeker</option>
                        <option value="Recruiter">Recruiter</option>
                        <option value="Admin">Admin</option>
                      </select>
                      <button
                        (click)="openDeleteDialog(user)"
                        class="w-8 h-8 rounded flex items-center justify-center text-content-muted hover:bg-red-50 hover:text-red-600 transition-colors"
                        aria-label="Delete user"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                          <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div class="flex items-center justify-between mt-4 text-sm text-content-secondary">
        <span>Showing {{ pageStart() }}–{{ pageEnd() }} of {{ filteredUsers().length }} users</span>
        <div class="flex gap-2">
          <button
            (click)="prevPage()"
            [disabled]="currentPage() === 1"
            class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 transition-colors"
          >Previous</button>
          <button
            (click)="nextPage()"
            [disabled]="currentPage() >= totalPages()"
            class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 transition-colors"
          >Next</button>
        </div>
      </div>
    </div>

    <!-- Delete Confirm Dialog -->
    <lib-confirm-dialog
      [isOpen]="deleteDialogOpen()"
      title="Delete User"
      [message]="'Are you sure you want to delete ' + (selectedUser()?.displayName || selectedUser()?.email || 'this user') + '? This action cannot be undone.'"
      confirmLabel="Delete"
      [destructive]="true"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteDialogOpen.set(false)"
    />
  `
})
export class UsersComponent implements OnInit {
  private http = inject(HttpClient);

  loading = signal(true);
  users = signal<AdminUser[]>([]);
  searchQuery = signal('');
  activeRole = signal<RoleFilter>('All');
  currentPage = signal(1);
  pageSize = 20;

  deleteDialogOpen = signal(false);
  selectedUser = signal<AdminUser | null>(null);

  roleTabs: RoleFilter[] = ['All', 'JobSeeker', 'Recruiter', 'Admin'];

  filteredUsers = computed(() => {
    let list = this.users();
    const q = this.searchQuery().toLowerCase();
    if (q) {
      list = list.filter(u =>
        (u.displayName || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    }
    if (this.activeRole() !== 'All') {
      list = list.filter(u => u.role === this.activeRole());
    }
    return list;
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredUsers().length / this.pageSize)));
  pageStart = computed(() => Math.min((this.currentPage() - 1) * this.pageSize + 1, this.filteredUsers().length));
  pageEnd = computed(() => Math.min(this.currentPage() * this.pageSize, this.filteredUsers().length));

  pagedUsers = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredUsers().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.loadUsers();
  }

  refresh(): void {
    this.loading.set(true);
    this.currentPage.set(1);
    this.loadUsers();
  }

  private loadUsers(): void {
    // Fetch all users — use a large limit since admin needs to see everyone
    this.http.get<{ data: AdminUser[]; meta?: { total?: number } }>('/gateway/admin/users?limit=500&page=1').subscribe({
      next: (res) => {
        this.users.set(Array.isArray(res.data) ? res.data : []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  changeRole(userId: string, event: Event): void {
    const role = (event.target as HTMLSelectElement).value;
    this.http.put(`/gateway/admin/users/${userId}/role`, { role }).subscribe({
      next: () => {
        this.users.update(users => users.map(u => u.id === userId ? { ...u, role: role as AdminUser['role'] } : u));
      },
      error: () => {}
    });
  }

  openDeleteDialog(user: AdminUser): void {
    this.selectedUser.set(user);
    this.deleteDialogOpen.set(true);
  }

  confirmDelete(): void {
    const user = this.selectedUser();
    if (!user) return;
    this.http.delete(`/gateway/admin/users/${user.id}`).subscribe({
      next: () => {
        this.users.update(users => users.map(u => u.id === user.id ? { ...u, isDeleted: true } : u));
        this.deleteDialogOpen.set(false);
      },
      error: () => this.deleteDialogOpen.set(false)
    });
  }

  prevPage(): void {
    if (this.currentPage() > 1) this.currentPage.update(p => p - 1);
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) this.currentPage.update(p => p + 1);
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
