import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { StatusBadgeComponent, AuditLog } from '@shared';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [CommonModule, FormsModule, StatusBadgeComponent],
  template: `
    <div>
      <h1 class="text-3xl font-bold text-content">Audit Trail</h1>
      <div class="flex items-center gap-4 mt-6 mb-4 flex-wrap">
        <div class="flex items-center gap-2">
          <label class="text-xs text-content-secondary">From</label>
          <input type="date" [ngModel]="filterFrom()" (ngModelChange)="filterFrom.set($event); currentPage.set(1)"
            class="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" aria-label="From date" />
        </div>
        <div class="flex items-center gap-2">
          <label class="text-xs text-content-secondary">To</label>
          <input type="date" [ngModel]="filterTo()" (ngModelChange)="filterTo.set($event); currentPage.set(1)"
            class="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" aria-label="To date" />
        </div>
        <select [ngModel]="filterAction()" (ngModelChange)="filterAction.set($event); currentPage.set(1)"
          class="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" aria-label="Filter by action">
          <option value="">All Actions</option>
          <option value="UpdateUserRole">UpdateUserRole</option>
          <option value="DeleteUser">DeleteUser</option>
          <option value="ApproveJob">ApproveJob</option>
          <option value="FlagJob">FlagJob</option>
        </select>
        <select [ngModel]="filterTarget()" (ngModelChange)="filterTarget.set($event); currentPage.set(1)"
          class="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" aria-label="Filter by target">
          <option value="">All Targets</option>
          <option value="User">User</option>
          <option value="Job">Job</option>
        </select>
        <button
          (click)="refresh()"
          class="ml-auto flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Refresh
        </button>
      </div>
      <div class="w-full border border-border rounded-xl overflow-hidden">
        <table class="w-full">
          <thead class="bg-surface">
            <tr>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Timestamp</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Admin</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Action</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Target Type</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Target ID</th>
              <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Details</th>
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr><td colspan="6" class="px-4 py-8 text-center text-sm text-content-muted">Loading audit logs...</td></tr>
            } @else if (pagedLogs().length === 0) {
              <tr><td colspan="6" class="px-4 py-8 text-center text-sm text-content-muted">No audit logs found.</td></tr>
            } @else {
              @for (log of pagedLogs(); track log.id) {
                <tr class="border-b border-border hover:bg-surface/50 transition-colors">
                  <td class="px-4 py-3 text-sm text-content-secondary">{{ formatTimestamp(log.createdAt) }}</td>
                  <td class="px-4 py-3 text-sm font-medium text-content">{{ log.adminName || log.adminId }}</td>
                  <td class="px-4 py-3 text-sm font-semibold text-content">{{ log.action }}</td>
                  <td class="px-4 py-3">
                    <lib-status-badge [status]="log.targetType === 'User' ? 'Submitted' : 'Reviewed'" />
                    <span class="text-xs text-content-secondary ml-1">{{ log.targetType }}</span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex items-center gap-1">
                      <span class="font-mono text-xs text-content-secondary">{{ log.targetId.slice(0, 8) }}...</span>
                      <button (click)="copyToClipboard(log.targetId)"
                        class="text-content-muted hover:text-content" aria-label="Copy target ID">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                        </svg>
                      </button>
                    </div>
                  </td>
                  <td class="px-4 py-3">
                    <button (click)="openDetailsModal(log)"
                      class="border border-border rounded px-3 py-1 text-xs hover:bg-surface">View</button>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
      <div class="flex items-center justify-between mt-4 text-sm text-content-secondary">
        <span>Showing {{ pageStart() }}–{{ pageEnd() }} of {{ filteredLogs().length }} logs</span>
        <div class="flex gap-2">
          <button (click)="prevPage()" [disabled]="currentPage() === 1"
            class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40">Previous</button>
          <button (click)="nextPage()" [disabled]="currentPage() >= totalPages()"
            class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
    @if (detailsModalOpen()) {
      <div class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" (click)="detailsModalOpen.set(false)">
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[600px] w-full" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-lg font-bold text-content">Audit Log Details</h2>
            <button (click)="detailsModalOpen.set(false)" class="text-content-muted hover:text-content" aria-label="Close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          <pre class="bg-gray-900 text-green-400 font-mono text-xs p-4 rounded-lg overflow-auto max-h-[400px]">{{ selectedLogDetails() }}</pre>
        </div>
      </div>
    }
  `
})
export class AuditLogsComponent implements OnInit {
  private http = inject(HttpClient);

  loading = signal(true);
  logs = signal<AuditLog[]>([]);
  currentPage = signal(1);
  pageSize = 25;
  filterFrom = signal('');
  filterTo = signal('');
  filterAction = signal('');
  filterTarget = signal('');
  detailsModalOpen = signal(false);
  selectedLogDetails = signal('');

  filteredLogs = computed(() => {
    let list = this.logs();
    const action = this.filterAction();
    const target = this.filterTarget();
    const from = this.filterFrom();
    const to = this.filterTo();
    if (action) list = list.filter(l => l.action === action);
    if (target) list = list.filter(l => l.targetType === target);
    if (from) list = list.filter(l => new Date(l.createdAt) >= new Date(from));
    if (to) list = list.filter(l => new Date(l.createdAt) <= new Date(to + 'T23:59:59'));
    return list;
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredLogs().length / this.pageSize)));
  pageStart = computed(() => Math.min((this.currentPage() - 1) * this.pageSize + 1, this.filteredLogs().length));
  pageEnd = computed(() => Math.min(this.currentPage() * this.pageSize, this.filteredLogs().length));
  pagedLogs = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredLogs().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.loadLogs();
  }

  refresh(): void {
    this.loading.set(true);
    this.currentPage.set(1);
    this.loadLogs();
  }

  private loadLogs(): void {
    this.http.get<{ data: AuditLog[] }>('/gateway/admin/audit-logs?limit=500&page=1').subscribe({
      next: (res) => { this.logs.set(Array.isArray(res.data) ? res.data : []); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  openDetailsModal(log: AuditLog): void {
    this.selectedLogDetails.set(JSON.stringify(log, null, 2));
    this.detailsModalOpen.set(true);
  }

  copyToClipboard(text: string): void { navigator.clipboard.writeText(text).catch(() => {}); }
  prevPage(): void { if (this.currentPage() > 1) this.currentPage.update(p => p - 1); }
  nextPage(): void { if (this.currentPage() < this.totalPages()) this.currentPage.update(p => p + 1); }

  formatTimestamp(dateStr: string): string {
    return new Date(dateStr).toLocaleString('en-US', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }
}
