import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'lib-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (isOpen) {
      <div
        class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
        (click)="onOverlayClick($event)"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="'dialog-title'"
      >
        <div class="bg-white rounded-lg shadow-xl p-6 max-w-[400px] w-full" (click)="$event.stopPropagation()">
          <h2 id="dialog-title" class="text-lg font-bold text-gray-900 mb-2">{{ title }}</h2>
          <p class="text-sm text-gray-600 mb-6">{{ message }}</p>
          <div class="flex justify-end gap-3">
            <button
              (click)="cancelled.emit()"
              class="border border-gray-200 rounded-lg px-4 py-2 text-sm hover:bg-gray-50 transition-colors"
            >Cancel</button>
            <button
              (click)="confirmed.emit()"
              class="rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors"
              [class]="destructive ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary-hover'"
            >{{ confirmLabel }}</button>
          </div>
        </div>
      </div>
    }
  `
})
export class ConfirmDialogComponent {
  @Input() isOpen = false;
  @Input() title = 'Confirm';
  @Input() message = 'Are you sure?';
  @Input() confirmLabel = 'Confirm';
  @Input() destructive = false;
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancelled.emit();
    }
  }
}
