import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

export interface BreadcrumbItem {
  label: string;
  route?: string;
}

@Component({
  selector: 'lib-breadcrumb',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <nav aria-label="Breadcrumb" class="flex items-center gap-1.5 text-sm text-gray-500 mb-6">
      @for (item of items; track item.label; let last = $last) {
        @if (item.route && !last) {
          <a [routerLink]="item.route" class="hover:text-primary hover:underline transition-colors">
            {{ item.label }}
          </a>
          <span aria-hidden="true">/</span>
        } @else {
          <span [class]="last ? 'text-gray-900 font-medium' : ''">{{ item.label }}</span>
        }
      }
    </nav>
  `
})
export class BreadcrumbComponent {
  @Input() items: BreadcrumbItem[] = [];
}
