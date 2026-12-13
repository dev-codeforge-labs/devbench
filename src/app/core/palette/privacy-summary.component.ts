import { Component, inject } from '@angular/core';
import { DialogRef } from '@angular/cdk/dialog';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-privacy-summary',
  imports: [TranslocoPipe],
  template: `
    <section>
      <h2 id="palette-privacy-title">{{ 'palette.privacy' | transloco }}</h2>
      <p>{{ 'palette.privacySummary' | transloco }}</p>
      <button type="button" (click)="dialog.close()">{{ 'share.close' | transloco }}</button>
    </section>
  `,
  styles: `
    section {
      width: min(25rem, calc(100vw - 4rem));
      padding: 1rem;
      border-radius: 0.75rem;
      background: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
    }
    h2 {
      margin-top: 0;
    }
  `,
})
export class PrivacySummary {
  protected readonly dialog = inject(DialogRef);
}
