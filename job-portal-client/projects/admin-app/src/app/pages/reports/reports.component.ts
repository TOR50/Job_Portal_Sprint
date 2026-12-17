import { Component, inject, signal, computed, OnInit, OnDestroy, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { StatCardComponent, AdminTransaction, RevenueData } from '@shared';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend
} from 'chart.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend);

type Period = '7' | '30' | '90';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, StatCardComponent],
  template: `
    <div>
      <h1 class="text-3xl font-bold text-content">Revenue &amp; Transactions</h1>

      <!-- Period tabs -->
      <div class="flex items-center gap-3 mt-6">
        <div class="flex gap-1 bg-surface rounded-lg p-1 w-fit" role="tablist" aria-label="Time period">
          @for (p of periods; track p.value) {
            <button
              (click)="activePeriod.set(p.value); loadData()"
              [class]="activePeriod() === p.value
                ? 'px-3 py-1.5 text-sm rounded-md bg-white shadow-sm font-semibold text-content'
                : 'px-3 py-1.5 text-sm rounded-md text-content-secondary hover:text-content'"
              role="tab"
              [attr.aria-selected]="activePeriod() === p.value"
            >{{ p.label }}</button>
          }
        </div>
        <button
          (click)="loadData()"
          class="flex items-center gap-2 border border-border rounded-lg px-4 py-2 text-sm hover:bg-surface transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Refresh
        </button>
      </div>

      <!-- Summary cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
        <lib-stat-card label="TOTAL REVENUE (PERIOD)" [value]="formatCurrency(totalRevenue())" />
        <lib-stat-card label="AVG DAILY REVENUE" [value]="formatCurrency(avgDailyRevenue())" />
        <lib-stat-card label="PEAK REVENUE DAY" [value]="peakDay()" />
      </div>

      <!-- Revenue Chart -->
      <div class="bg-white border border-border rounded-xl p-6 mt-6">
        <h2 class="text-base font-semibold text-content mb-4">Revenue Overview</h2>
        <div style="height: 280px; position: relative;">
          <canvas #chartCanvas></canvas>
        </div>
      </div>

      <!-- Transaction History -->
      <div class="mt-8">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-base font-semibold text-content">Transaction History</h2>
          <button
            (click)="exportCsv()"
            class="border border-border rounded px-4 py-2 text-sm hover:bg-surface transition-colors"
          >Export CSV</button>
        </div>

        <div class="w-full border border-border rounded-xl overflow-hidden">
          <table class="w-full">
            <thead class="bg-surface">
              <tr>
                <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Date</th>
                <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Recruiter</th>
                <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Type</th>
                <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Points</th>
                <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Amount (INR)</th>
                <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Description</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-sm text-content-muted">Loading transactions...</td>
                </tr>
              } @else if (pagedTransactions().length === 0) {
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-sm text-content-muted">No transactions found.</td>
                </tr>
              } @else {
                @for (tx of pagedTransactions(); track tx.id) {
                  <tr class="border-b border-border hover:bg-surface/50 transition-colors">
                    <td class="px-4 py-3 text-sm text-content-secondary">{{ formatDate(tx.createdAt) }}</td>
                    <td class="px-4 py-3 text-sm text-content">{{ tx.recruiterName || tx.recruiterId || '—' }}</td>
                    <td class="px-4 py-3">
                      <span
                        class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                        [class]="(tx.type === 'Credit' || tx.type === 'TopUp' || tx.type === 0) ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'"
                      >{{ getTypeLabel(tx.type) }}</span>
                    </td>
                    <td class="px-4 py-3 text-sm text-content">{{ tx.points }}</td>
                    <td class="px-4 py-3 text-sm text-content">{{ (tx.amountPaid ?? tx.amount) ? '₹' + (tx.amountPaid ?? tx.amount) : '—' }}</td>
                    <td class="px-4 py-3 text-sm text-content-secondary">{{ tx.description || '—' }}</td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="flex items-center justify-between mt-4 text-sm text-content-secondary">
          <span>Showing {{ txPageStart() }}–{{ txPageEnd() }} of {{ transactions().length }} transactions</span>
          <div class="flex gap-2">
            <button
              (click)="prevTxPage()"
              [disabled]="txPage() === 1"
              class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 transition-colors"
            >Previous</button>
            <button
              (click)="nextTxPage()"
              [disabled]="txPage() >= txTotalPages()"
              class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 transition-colors"
            >Next</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ReportsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('chartCanvas') chartCanvas!: ElementRef<HTMLCanvasElement>;

  private http = inject(HttpClient);
  private chart: Chart | null = null;
  private chartReady = false;

  loading = signal(true);
  activePeriod = signal<Period>('30');
  revenueData = signal<RevenueData[]>([]);
  transactions = signal<AdminTransaction[]>([]);
  txPage = signal(1);
  txPageSize = 25;

  periods = [
    { value: '7' as Period, label: 'Last 7 days' },
    { value: '30' as Period, label: 'Last 30 days' },
    { value: '90' as Period, label: 'Last 90 days' },
  ];

  totalRevenue = computed(() => this.revenueData().reduce((sum, d) => sum + (d.totalAmount ?? d.amount ?? 0), 0));
  avgDailyRevenue = computed(() => {
    const days = parseInt(this.activePeriod());
    const total = this.totalRevenue();
    return days > 0 ? total / days : 0;
  });
  peakDay = computed(() => {
    const data = this.revenueData();
    if (!data.length) return '—';
    const peak = data.reduce((max, d) =>
      (d.totalAmount ?? d.amount ?? 0) > (max.totalAmount ?? max.amount ?? 0) ? d : max, data[0]);
    return new Date(peak.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  });

  txTotalPages = computed(() => Math.max(1, Math.ceil(this.transactions().length / this.txPageSize)));
  txPageStart = computed(() => this.transactions().length === 0 ? 0 : Math.min((this.txPage() - 1) * this.txPageSize + 1, this.transactions().length));
  txPageEnd = computed(() => Math.min(this.txPage() * this.txPageSize, this.transactions().length));
  pagedTransactions = computed(() => {
    const start = (this.txPage() - 1) * this.txPageSize;
    return this.transactions().slice(start, start + this.txPageSize);
  });

  ngOnInit(): void {
    this.loadData();
  }

  ngAfterViewInit(): void {
    this.initChart();
    this.chartReady = true;
    // If data already loaded before chart was ready, update now
    if (this.revenueData().length > 0) {
      this.updateChart();
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  loadData(): void {
    this.loading.set(true);
    this.txPage.set(1);
    const days = this.activePeriod();

    this.http.get<{ data: RevenueData[] }>(`/gateway/admin/reports/revenue?days=${days}`).subscribe({
      next: (res) => {
        this.revenueData.set(Array.isArray(res.data) ? res.data : []);
        if (this.chartReady) this.updateChart();
      },
      error: () => {}
    });

    this.http.get<{ data: AdminTransaction[] }>(`/gateway/admin/reports/transactions?days=${days}&limit=500`).subscribe({
      next: (res) => {
        this.transactions.set(Array.isArray(res.data) ? res.data : []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  private initChart(): void {
    if (!this.chartCanvas?.nativeElement) return;
    const ctx = this.chartCanvas.nativeElement.getContext('2d');
    if (!ctx) return;

    this.chart?.destroy();
    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [{
          label: 'Revenue (₹)',
          data: [],
          borderColor: '#2563EB',
          backgroundColor: 'rgba(37,99,235,0.08)',
          fill: true,
          tension: 0.4,
          pointRadius: 3,
          pointHoverRadius: 5,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => '₹' + (ctx.parsed.y as number).toFixed(2)
            }
          }
        },
        scales: {
          x: { ticks: { font: { size: 11 }, color: '#94A3B8' }, grid: { display: false } },
          y: {
            ticks: {
              font: { size: 11 }, color: '#94A3B8',
              callback: (val) => '₹' + val
            }
          }
        }
      }
    });
  }

  private updateChart(): void {
    if (!this.chart) return;
    const data = this.revenueData();
    this.chart.data.labels = data.map(d =>
      new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    );
    this.chart.data.datasets[0].data = data.map(d => d.totalAmount ?? d.amount ?? 0);
    this.chart.update();
  }

  exportCsv(): void {
    const rows = [['Date', 'Recruiter', 'Type', 'Points', 'Amount (INR)', 'Description']];
    this.transactions().forEach(tx => {
      const typeLabel = this.getTypeLabel(tx.type);
      rows.push([
        this.formatDate(tx.createdAt),
        (tx as any).recruiterName || (tx as any).recruiterId || '',
        typeLabel,
        tx.points.toString(),
        (tx.amountPaid ?? tx.amount)?.toString() || '',
        tx.description || ''
      ]);
    });
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions-${this.activePeriod()}days-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  getTypeLabel(type: AdminTransaction['type']): string {
    if (type === 0 || type === 'Credit') return 'Credit';
    if (type === 1 || type === 'Debit') return 'Debit';
    return String(type);
  }

  prevTxPage(): void {
    if (this.txPage() > 1) this.txPage.update(p => p - 1);
  }

  nextTxPage(): void {
    if (this.txPage() < this.txTotalPages()) this.txPage.update(p => p + 1);
  }

  formatCurrency(amount: number): string {
    if (isNaN(amount) || amount === 0) return '₹0';
    if (amount >= 100000) return '₹' + (amount / 100000).toFixed(1) + 'L';
    if (amount >= 1000) return '₹' + (amount / 1000).toFixed(1) + 'k';
    return '₹' + amount.toFixed(0);
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
