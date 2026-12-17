import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'lib-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    @for (i of items; track i) {
      <div
        class="animate-pulse bg-gray-200 rounded"
        [style.width]="width"
        [style.height]="height"
        [class]="extraClass"
        aria-hidden="true"
      ></div>
    }
  `
})
export class SkeletonComponent {
  @Input() width = '100%';
  @Input() height = '1rem';
  @Input() count = 1;
  @Input() extraClass = '';

  get items(): number[] {
    return Array.from({ length: this.count }, (_, i) => i);
  }
}
