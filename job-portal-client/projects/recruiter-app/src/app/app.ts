import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { OfflineBannerComponent, ToastComponent } from '@shared';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, OfflineBannerComponent, ToastComponent],
  template: `
    <lib-offline-banner />
    <lib-toast />
    <router-outlet />
  `
})
export class AppComponent {}
