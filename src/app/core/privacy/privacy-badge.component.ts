import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { PrivacyMonitor } from './privacy-monitor.service';

@Component({
  selector: 'app-privacy-badge',
  imports: [RouterLink, TranslocoPipe],
  template: `
    <a
      routerLink="/privacy"
      class="badge"
      [class.alert]="monitor.hasAlerts()"
      [title]="
        'privacy.counts'
          | transloco
            : { violations: monitor.violationCount(), resources: monitor.crossOriginCount() }
      "
    >
      <span aria-live="polite">
        {{ (monitor.hasAlerts() ? 'privacy.alert' : 'privacy.clear') | transloco }}
      </span>
    </a>
  `,
  styles: `
    .badge {
      display: inline-block;
      padding: 0.375rem 0.625rem;
      border-radius: 0.375rem;
      color: light-dark(#123c1c, #c0efc9);
      background-color: light-dark(#d5f5dc, #163d21);
    }

    .badge.alert {
      color: var(--mat-sys-on-error-container);
      background-color: var(--mat-sys-error-container);
    }
  `,
})
export class PrivacyBadge {
  protected readonly monitor = inject(PrivacyMonitor);
}
