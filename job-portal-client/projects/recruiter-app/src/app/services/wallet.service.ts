import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class WalletService {
  private http = inject(HttpClient);
  balance = signal<number>(0);

  refreshBalance(): void {
    // Backend returns { data: { balance: number } }
    this.http.get<{ data: { balance?: number; pointsBalance?: number } }>('/gateway/payments/wallet/balance').subscribe({
      next: (res) => {
        const b = res.data?.balance ?? res.data?.pointsBalance ?? 0;
        this.balance.set(b);
      },
      error: () => {}
    });
  }
}
