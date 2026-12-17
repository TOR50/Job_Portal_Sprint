import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'lib-stat-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
      <p class="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-1">{{ label }}</p>
      <p class="text-4xl font-bold text-gray-900">{{ value }}</p>
      @if (trend) {
        <p class="text-xs font-medium mt-1" [class]="trendPositive ? 'text-green-600' : 'text-red-600'">
          {{ trend }}
        </p>
      }
      @if (subtitle) {
        <p class="text-xs text-gray-400 mt-1">{{ subtitle }}</p>
      }
    </div>
  `
})
export class StatCardComponent {
  @Input() label = '';
  @Input() value = '';
  @Input() trend = '';
  @Input() trendPositive = true;
  @Input() subtitle = '';
}
