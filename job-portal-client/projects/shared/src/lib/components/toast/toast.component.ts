import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService, Toast } from '../../services/toast.service';

@Component({
  selector: 'lib-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="flex items-start gap-3 bg-white rounded-lg shadow-lg border-l-4 p-4 min-w-[320px] max-w-[400px] pointer-events-auto"
          [class]="getBorderClass(toast.type)"
          role="alert"
          [attr.aria-live]="'polite'"
        >
          <span class="text-lg leading-none mt-0.5" [attr.aria-hidden]="true">
            {{ getIcon(toast.type) }}
          </span>
          <p class="flex-1 text-sm text-gray-800">{{ toast.message }}</p>
          <button
            (click)="toastService.dismiss(toast.id)"
            class="text-gray-400 hover:text-gray-600 leading-none text-lg"
            aria-label="Dismiss notification"
          >×</button>
        </div>
      }
    </div>
  `
})
export class ToastComponent {
  toastService = inject(ToastService);

  getBorderClass(type: Toast['type']): string {
    const map: Record<Toast['type'], string> = {
      success: 'border-l-green-500',
      error: 'border-l-red-500',
      info: 'border-l-blue-500',
    };
    return map[type];
  }

  getIcon(type: Toast['type']): string {
    const map: Record<Toast['type'], string> = {
      success: '✓',
      error: '✕',
      info: 'ℹ',
    };
    return map[type];
  }
}
