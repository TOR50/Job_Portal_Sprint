import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'lib-empty-state',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="flex flex-col items-center justify-center py-16 text-center">
      <div class="text-5xl mb-4" aria-hidden="true">{{ icon }}</div>
      <h3 class="text-lg font-semibold text-gray-900 mb-2">{{ heading }}</h3>
      <p class="text-sm text-gray-500 mb-6 max-w-sm">{{ description }}</p>
      @if (ctaLabel && ctaRoute) {
        <a
          [routerLink]="ctaRoute"
          class="bg-primary text-white rounded-lg px-5 py-2.5 text-sm font-medium hover:bg-primary-hover transition-colors"
        >{{ ctaLabel }}</a>
      }
    </div>
  `
})
export class EmptyStateComponent {
  @Input() icon = '📭';
  @Input() heading = 'Nothing here yet';
  @Input() description = '';
  @Input() ctaLabel = '';
  @Input() ctaRoute = '';
}
