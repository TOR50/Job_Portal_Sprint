import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

type BadgeStatus =
  | 'Submitted' | 'Reviewed' | 'Shortlisted' | 'Rejected' | 'Withdrawn'
  | 'Pending' | 'Approved' | 'Flagged'
  | 'Active' | 'Deleted' | 'Draft';

@Component({
  selector: 'lib-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
      [class]="getClasses()"
    >{{ status }}</span>
  `
})
export class StatusBadgeComponent {
  @Input() status: BadgeStatus = 'Pending';

  getClasses(): string {
    const map: Record<string, string> = {
      Submitted: 'bg-blue-100 text-blue-700',
      Reviewed: 'bg-amber-100 text-amber-700',
      Shortlisted: 'bg-green-100 text-green-700',
      Approved: 'bg-green-100 text-green-700',
      Active: 'bg-green-100 text-green-700',
      Rejected: 'bg-red-100 text-red-700',
      Flagged: 'bg-red-100 text-red-700',
      Withdrawn: 'bg-gray-100 text-gray-600',
      Deleted: 'bg-gray-100 text-gray-600',
      Draft: 'bg-gray-100 text-gray-600',
      Pending: 'bg-amber-100 text-amber-700',
    };
    return map[this.status] ?? 'bg-gray-100 text-gray-600';
  }
}
