import { Clipboard } from '@angular/cdk/clipboard';
import { Component, inject, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-copy-button',
  imports: [TranslocoPipe],
  template: `
    <button type="button" [disabled]="disabled()" (click)="copy()">
      {{ 'ui.copy' | transloco }}
    </button>
    <span role="status">{{ status() ? (status() | transloco) : '' }}</span>
  `,
})
export class CopyButton {
  readonly value = input.required<string>();
  readonly disabled = input(false);
  protected readonly status = signal('');
  private readonly clipboard = inject(Clipboard);

  protected async copy(): Promise<void> {
    this.status.set('');
    const value = this.value();
    try {
      await navigator.clipboard.writeText(value);
      this.status.set('ui.copied');
    } catch {
      this.status.set(this.clipboard.copy(value) ? 'ui.copied' : 'ui.copyFailed');
    }
  }
}
