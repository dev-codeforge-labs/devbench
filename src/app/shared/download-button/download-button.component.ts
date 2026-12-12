import { Component, DOCUMENT, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-download-button',
  imports: [TranslocoPipe],
  template: `
    <button type="button" [disabled]="disabled()" (click)="download()">
      {{ 'ui.download' | transloco }}
    </button>
  `,
})
export class DownloadButton {
  readonly value = input.required<string | Blob>();
  readonly filename = input.required<string>();
  readonly disabled = input(false);
  private readonly document = inject(DOCUMENT);

  protected download(): void {
    const value = this.value();
    const blob =
      typeof value === 'string' ? new Blob([value], { type: 'text/plain;charset=utf-8' }) : value;
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = this.filename();
    link.hidden = true;
    this.document.body.append(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
}
