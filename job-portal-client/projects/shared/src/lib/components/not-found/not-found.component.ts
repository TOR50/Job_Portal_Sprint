import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'lib-not-found',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="min-h-screen bg-surface flex items-center justify-center px-4">
      <div class="text-center">
        <p class="text-8xl font-bold text-[#E5E5E5] leading-none select-none" aria-hidden="true">404</p>
        <h1 class="text-2xl font-bold text-content mt-4 mb-2">Page not found</h1>
        <p class="text-sm text-content-secondary mb-8 max-w-sm mx-auto">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <a
          routerLink="/dashboard"
          class="inline-block bg-primary text-white rounded-lg px-6 py-2.5 font-semibold hover:bg-primary-hover transition-colors"
        >
          Go Home
        </a>
      </div>
    </div>
  `
})
export class NotFoundComponent {}
