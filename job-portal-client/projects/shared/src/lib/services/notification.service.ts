import { Injectable, signal } from '@angular/core';

export interface AppNotification {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  timestamp: Date;
  read: boolean;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private _notifications = signal<AppNotification[]>([]);
  notifications = this._notifications.asReadonly();

  unreadCount = signal(0);

  push(message: string, type: AppNotification['type'] = 'info'): void {
    const notif: AppNotification = {
      id: crypto.randomUUID(),
      message,
      type,
      timestamp: new Date(),
      read: false
    };
    this._notifications.update(n => [notif, ...n].slice(0, 20)); // keep last 20
    this.unreadCount.update(c => c + 1);
  }

  markAllRead(): void {
    this._notifications.update(n => n.map(notif => ({ ...notif, read: true })));
    this.unreadCount.set(0);
  }

  clear(): void {
    this._notifications.set([]);
    this.unreadCount.set(0);
  }
}
