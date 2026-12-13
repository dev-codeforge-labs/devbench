import { Component, DOCUMENT, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-privacy',
  imports: [TranslocoPipe],
  template: `
    <h2>{{ 'palette.privacy' | transloco }}</h2>
    <p>{{ 'palette.privacySummary' | transloco }}</p>
    <h3>{{ 'privacy.policyTitle' | transloco }}</h3>
    <p>{{ 'privacy.policyExplanation' | transloco }}</p>
    <p>{{ 'privacy.serviceWorker' | transloco }}</p>
    @if (policy) {
      <pre><code>{{ policy }}</code></pre>
    } @else {
      <p>{{ 'privacy.missingPolicy' | transloco }}</p>
    }
    <h3>{{ 'privacy.verifyTitle' | transloco }}</h3>
    <ol>
      <li>{{ 'privacy.verifyNetwork' | transloco }}</li>
      <li>{{ 'privacy.verifyConsole' | transloco }}</li>
      <li>{{ 'privacy.verifyPolicy' | transloco }}</li>
    </ol>
  `,
  styles: `
    pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      padding: 1rem;
      background: var(--mat-sys-surface-container);
      border-radius: 0.375rem;
    }
  `,
})
export class Privacy {
  protected readonly policy = inject(DOCUMENT).querySelector<HTMLMetaElement>(
    'meta[http-equiv="Content-Security-Policy" i]',
  )?.content;
}
