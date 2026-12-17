import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ToastService } from '@shared';
import { Transaction, getTransactionTypeLabel } from '@shared';
import { WalletService } from '../../services/wallet.service';

interface PackageOption {
  points: number;
  priceInRupees: number;
  amountInPaise: number;
  label: string;
  popular?: boolean;
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayInstance {
  open(): void;
  on(event: string, handler: (response: RazorpayFailureResponse) => void): void;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  image?: string;
  order_id: string;
  handler: (response: RazorpaySuccessResponse) => void;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    backdropclose?: boolean;
  };
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error: {
    code: string;
    description: string;
    source: string;
    step: string;
    reason: string;
    metadata: { order_id: string; payment_id?: string };
  };
}

@Component({
  selector: 'app-wallet',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div>
      <h1 class="text-3xl font-bold text-content mb-8">Wallet</h1>

      <!-- Balance Card -->
      <div class="bg-primary rounded-xl p-8 text-white mb-8 max-w-sm">
        <p class="text-[10px] tracking-widest uppercase text-white/60 mb-2">CURRENT BALANCE</p>
        <p class="text-5xl font-bold mb-1">{{ walletService.balance() }}</p>
        <p class="text-white/60 text-sm">points</p>
      </div>

      <!-- Points Usage Guide -->
      <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-8 max-w-2xl">
        <div class="flex items-start gap-3">
          <svg class="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <div>
            <p class="text-sm font-semibold text-blue-800 mb-1">Points Usage Guide</p>
            <ul class="text-sm text-blue-700 space-y-1">
              <li>• View a resume: <strong>100 points</strong></li>
              <li>• Download resume PDF: <strong>50 points</strong></li>
              <li>• Unlock contact information: <strong>20 points</strong></li>
              <li>• Post a job listing: <strong>Free</strong></li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Package Cards -->
      <h2 class="text-lg font-semibold text-content mb-4">Purchase Points</h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 max-w-2xl">
        @if (loadingPackages()) {
          @for (i of [1,2,3]; track i) {
            <div class="h-36 bg-gray-200 rounded-xl animate-pulse"></div>
          }
        } @else {
          @for (pkg of packages(); track pkg.points) {
          <div
            class="bg-white border rounded-xl p-6 cursor-pointer transition-all hover:shadow-md relative"
            [class.border-primary]="selectedPackage()?.points === pkg.points"
            [class.border-border]="selectedPackage()?.points !== pkg.points"
            [class.ring-2]="selectedPackage()?.points === pkg.points"
            [class.ring-primary]="selectedPackage()?.points === pkg.points"
            (click)="selectedPackage.set(pkg)"
            role="radio"
            [attr.aria-checked]="selectedPackage()?.points === pkg.points"
            tabindex="0"
            (keydown.enter)="selectedPackage.set(pkg)"
            (keydown.space)="selectedPackage.set(pkg)"
          >
            @if (pkg.popular) {
              <span class="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-primary text-white text-[10px] font-bold px-3 py-0.5 rounded-full uppercase">
                Popular
              </span>
            }
            <p class="text-3xl font-bold text-content">{{ pkg.points }}</p>
            <p class="text-sm text-content-secondary mb-3">points</p>
            <p class="text-xl font-semibold text-content">&#8377;{{ pkg.priceInRupees }}</p>
            <p class="text-xs text-content-muted mt-1">&#8377;{{ (pkg.priceInRupees / pkg.points).toFixed(2) }} per point</p>
          </div>
          }
        }
      </div>

      <!-- Proceed to Payment -->
      <div class="mb-12">
        <button
          (click)="proceedToPayment()"
          [disabled]="!selectedPackage() || purchasing()"
          class="bg-primary text-white rounded-lg px-8 py-3 font-semibold hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          [attr.aria-busy]="purchasing()"
        >
          @if (purchasing()) {
            <span class="flex items-center gap-2">
              <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Processing...
            </span>
          } @else {
            @if (selectedPackage()) {
              Pay &#8377;{{ selectedPackage()!.priceInRupees }} for {{ selectedPackage()!.points }} points
            } @else {
              Select a package to continue
            }
          }
        </button>
        @if (selectedPackage()) {
          <p class="text-xs text-content-muted mt-2">
            Secured by Razorpay &middot; Test mode &middot; No real charges
          </p>
        }
      </div>

      <!-- Transaction History -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-semibold text-content">Transaction History</h2>
          <button
            (click)="refreshTransactions()"
            class="flex items-center gap-2 border border-border rounded-lg px-3 py-2 text-sm hover:bg-surface transition-colors"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            Refresh
          </button>
        </div>

        @if (loadingTx()) {
          <div class="space-y-2">
            @for (i of [1,2,3,4,5]; track i) {
              <div class="h-12 bg-gray-200 rounded animate-pulse"></div>
            }
          </div>
        } @else if (transactions().length === 0) {
          <p class="text-sm text-content-muted">No transactions yet.</p>
        } @else {
          <div class="border border-border rounded-xl overflow-hidden">
            <table class="w-full">
              <thead class="bg-surface">
                <tr>
                  <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Date</th>
                  <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Type</th>
                  <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Points</th>
                  <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Amount</th>
                  <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Description</th>
                  <th class="text-[10px] font-semibold uppercase tracking-widest text-content-muted px-4 py-3 text-left">Balance After</th>
                </tr>
              </thead>
              <tbody>
                @for (tx of pagedTransactions(); track tx.id) {
                  <tr class="border-b border-border hover:bg-surface/50 transition-colors">
                    <td class="px-4 py-3 text-sm text-content-secondary">{{ formatDate(tx.createdAt) }}</td>
                    <td class="px-4 py-3">
                      <span
                        class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                        [class.bg-green-100]="getTypeLabel(tx.type) === 'Credit'"
                        [class.text-green-700]="getTypeLabel(tx.type) === 'Credit'"
                        [class.bg-red-100]="getTypeLabel(tx.type) === 'Debit'"
                        [class.text-red-700]="getTypeLabel(tx.type) === 'Debit'"
                      >{{ getTypeLabel(tx.type) }}</span>
                    </td>
                    <td
                      class="px-4 py-3 text-sm font-semibold"
                      [class.text-green-600]="getTypeLabel(tx.type) === 'Credit'"
                      [class.text-red-600]="getTypeLabel(tx.type) === 'Debit'"
                    >
                      {{ getTypeLabel(tx.type) === 'Credit' ? '+' : '-' }}{{ tx.points }}
                    </td>
                    <td class="px-4 py-3 text-sm text-content">
                      {{ tx.amountPaid ? '₹' + tx.amountPaid : '—' }}
                    </td>
                    <td class="px-4 py-3 text-sm text-content-secondary">{{ tx.description || '—' }}</td>
                    <td class="px-4 py-3 text-sm text-content">{{ tx.balanceAfter ?? '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          @if (totalPages() > 1) {
            <div class="flex items-center justify-between mt-4 text-sm text-content-secondary">
              <span>Showing {{ pageStart() }}&ndash;{{ pageEnd() }} of {{ transactions().length }}</span>
              <div class="flex gap-2">
                <button
                  (click)="currentPage.update(p => p - 1)"
                  [disabled]="currentPage() === 1"
                  class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 transition-colors"
                >Previous</button>
                <button
                  (click)="currentPage.update(p => p + 1)"
                  [disabled]="currentPage() === totalPages()"
                  class="border border-border rounded px-3 py-1.5 text-sm hover:bg-surface disabled:opacity-40 transition-colors"
                >Next</button>
              </div>
            </div>
          }
        }
      </div>
    </div>
  `
})
export class WalletComponent implements OnInit {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  walletService = inject(WalletService);

  getTypeLabel = getTransactionTypeLabel;
  pageSize = 25;

  loadingTx    = signal(true);
  purchasing   = signal(false);
  transactions = signal<Transaction[]>([]);
  selectedPackage = signal<PackageOption | null>(null);
  currentPage  = signal(1);
  razorpayKeyId = signal<string>('');

  packages = signal<PackageOption[]>([]);
  loadingPackages = signal(true);

  pagedTransactions = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.transactions().slice(start, start + this.pageSize);
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.transactions().length / this.pageSize)));
  pageStart  = computed(() => Math.min((this.currentPage() - 1) * this.pageSize + 1, this.transactions().length));
  pageEnd    = computed(() => Math.min(this.currentPage() * this.pageSize, this.transactions().length));

  ngOnInit(): void {
    this.walletService.refreshBalance();
    this.loadTransactions();
    this.loadRazorpayKey();
    this.loadPackages();
  }

  refreshTransactions(): void {
    this.walletService.refreshBalance();
    this.loadTransactions();
    this.currentPage.set(1);
  }

  private loadPackages(): void {
    this.loadingPackages.set(true);
    this.http.get<{ data: PackageOption[] }>('/gateway/payments/packages').subscribe({
      next: (res) => {
        this.packages.set(Array.isArray(res.data) ? res.data : []);
        this.loadingPackages.set(false);
      },
      error: () => {
        this.loadingPackages.set(false);
        this.toastService.show('error', 'Failed to load payment packages.');
      }
    });
  }

  private loadRazorpayKey(): void {
    this.http.get<{ data: { razorpayKeyId: string } }>('/gateway/payments/config').subscribe({
      next: (res) => {
        const key = res.data?.razorpayKeyId;
        if (key) {
          this.razorpayKeyId.set(key);
        } else {
          this.toastService.show('error', 'Payment gateway configuration unavailable.');
        }
      },
      error: () => {
        this.toastService.show('error', 'Could not load payment configuration.');
      }
    });
  }

  private loadTransactions(): void {
    this.loadingTx.set(true);
    this.http.get<{ data: Transaction[] }>('/gateway/payments/wallet/transactions').subscribe({
      next: (res) => {
        this.transactions.set(Array.isArray(res.data) ? res.data : []);
        this.loadingTx.set(false);
      },
      error: () => {
        this.loadingTx.set(false);
        this.toastService.show('error', 'Failed to load transaction history.');
      }
    });
  }

  proceedToPayment(): void {
    const pkg = this.selectedPackage();
    if (!pkg || this.purchasing()) return;

    const key = this.razorpayKeyId();
    if (!key) {
      this.toastService.show('error', 'Payment gateway not ready. Please refresh and try again.');
      return;
    }

    this.purchasing.set(true);
    const amountInPaise = pkg.amountInPaise;

    this.http.post<{ data: { orderId: string; amount: number; currency: string } }>(
      '/gateway/payments/wallet/purchase',
      { amountInPaise }
    ).subscribe({
      next: (res) => {
        this.purchasing.set(false);
        this.openRazorpay(res.data, pkg);
      },
      error: (err) => {
        this.purchasing.set(false);
        const msg = err?.error?.message ?? 'Failed to initiate payment. Please try again.';
        this.toastService.show('error', msg);
      }
    });
  }

  private openRazorpay(
    orderData: { orderId: string; amount: number; currency: string },
    pkg: PackageOption
  ): void {
    this.loadScript('https://checkout.razorpay.com/v1/checkout.js').then(() => {
      const options: RazorpayOptions = {
        key: this.razorpayKeyId(),
        amount: orderData.amount,          // paise, as returned by backend
        currency: orderData.currency || 'INR',
        name: 'Job Portal',
        description: `${pkg.points} Points — ${pkg.label} Package`,
        order_id: orderData.orderId,
        handler: (response: RazorpaySuccessResponse) => {
          this.verifyPayment(response, orderData.amount);
        },
        prefill: {},
        notes: {},
        theme: { color: '#2563EB' },
        modal: {
          ondismiss: () => {
            this.toastService.show('error', 'Payment cancelled.');
          },
          escape: false,
          backdropclose: false
        }
      };

      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', (response: RazorpayFailureResponse) => {
        const reason = response?.error?.description ?? 'Payment failed.';
        this.toastService.show('error', `Payment failed: ${reason}`);
      });

      rzp.open();
    }).catch(() => {
      this.toastService.show('error', 'Failed to load payment gateway. Check your internet connection.');
    });
  }

  private verifyPayment(response: RazorpaySuccessResponse, amountInPaise: number): void {
    this.http.post<{ data: { pointsAdded: number; newBalance: number; message: string } }>(
      '/gateway/payments/wallet/verify-payment',
      {
        orderId:      response.razorpay_order_id,
        paymentId:    response.razorpay_payment_id,
        signature:    response.razorpay_signature,
        amountInPaise
      }
    ).subscribe({
      next: (res) => {
        const pts = res.data?.pointsAdded ?? 0;
        if (pts > 0) {
          this.toastService.show('success', `Payment successful! ${pts} points added to your wallet.`);
        } else {
          this.toastService.show('success', res.data?.message ?? 'Payment processed.');
        }
        this.walletService.refreshBalance();
        this.loadTransactions();
        this.selectedPackage.set(null);
        this.currentPage.set(1);
      },
      error: () => {
        this.toastService.show(
          'error',
          'Payment verification failed. If points are not credited within 10 minutes, contact support.'
        );
      }
    });
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload  = () => resolve();
      script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
      document.head.appendChild(script);
    });
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }
}
