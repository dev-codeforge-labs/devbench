import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-severity-chip',
  imports: [TranslocoPipe],
  template: `<span [class]="severity()">{{ 'ui.severity.' + severity() | transloco }}</span>`,
  styles: `
    span {
      display: inline-block;
      padding: 0.125rem 0.5rem;
      border-radius: 1rem;
      font-weight: 600;
    }
    .info {
      color: var(--mat-sys-on-secondary-container);
      background: var(--mat-sys-secondary-container);
    }
    .warn {
      color: var(--mat-sys-on-tertiary-container);
      background: var(--mat-sys-tertiary-container);
    }
    .error {
      color: var(--mat-sys-on-error-container);
      background: var(--mat-sys-error-container);
    }
  `,
})
export class SeverityChip {
  readonly severity = input.required<'info' | 'warn' | 'error'>();
}
