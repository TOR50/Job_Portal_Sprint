import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'lib-unauthorized',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="min-h-screen bg-surface flex items-center justify-center px-4">
      <div class="text-center">
        <div class="text-6xl mb-4" role="img" aria-label="Lock">🔒</div>
        <h1 class="text-2xl font-bold text-content mb-2">Access Denied</h1>
        <p class="text-sm text-content-secondary mb-8 max-w-sm mx-auto">
          You don't have permission to view this page.
        </p>
        <button
          type="button"
          (click)="goBack()"
          class="inline-block border border-primary text-primary rounded-lg px-6 py-2.5 font-semibold hover:bg-primary/5 transition-colors"
        >
          Go Back
        </button>
      </div>
    </div>
  `
})
export class UnauthorizedComponent {
  goBack(): void {
    history.back();
  }
}
