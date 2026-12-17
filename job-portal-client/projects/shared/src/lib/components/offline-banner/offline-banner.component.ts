import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { fromEvent } from 'rxjs';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'lib-offline-banner',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (isOffline()) {
      <div
        class="fixed top-0 left-0 right-0 z-50 bg-red-600 text-white text-sm text-center py-2"
        role="alert"
        aria-live="assertive"
      >
        You are offline. Some features may not be available.
      </div>
    }
  `
})
export class OfflineBannerComponent implements OnInit {
  isOffline = signal(!navigator.onLine);
  private toastService = inject(ToastService);

  ngOnInit(): void {
    fromEvent(window, 'offline').subscribe(() => this.isOffline.set(true));
    fromEvent(window, 'online').subscribe(() => {
      this.isOffline.set(false);
      this.toastService.show('info', 'Connection restored.');
    });
  }
}
