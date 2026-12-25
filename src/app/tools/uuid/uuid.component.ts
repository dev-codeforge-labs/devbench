import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import { DownloadButton } from '../../shared/download-button/download-button.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import {
  decodeId,
  generateUuidV4,
  generateUuidV7,
  generateUlid,
  type DecodedId,
  type UuidFormat,
} from './engine/uuid';
const formats: UuidFormat[] = ['canonical', 'upper', 'compact', 'braces', 'urn'];
@Component({
  selector: 'app-uuid',
  imports: [SendToMenu, ToolPage, CopyButton, DownloadButton, FormsModule, TranslocoPipe],
  providers: [provideTranslocoScope('uuid')],
  templateUrl: './uuid.component.html',
  styles: `
    .field {
      display: grid;
      gap: 0.3rem;
      margin-block: 0.6rem;
    }
    textarea {
      min-height: 6rem;
      width: 100%;
      font: inherit;
    }
    button,
    select,
    input {
      font: inherit;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: end;
    }
    pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
  `,
})
export class Uuid {
  protected readonly text = signal('');
  protected readonly kind = signal<'v4' | 'v7' | 'ulid'>('v7');
  protected readonly format = signal<UuidFormat>('canonical');
  protected readonly count = signal(1);
  protected readonly generated = signal('');
  protected readonly decoded = signal<DecodedId | undefined>(undefined);
  protected readonly error = signal('');
  constructor() {
    const pending = inject(PendingInputService).consume('uuid');
    inject(ToolStateService).register({
      getState: () => ({
        text: this.text(),
        kind: this.kind(),
        format: this.format(),
        count: this.count(),
      }),
      setState: (v) => {
        const s = v as { text?: unknown; kind?: unknown; format?: unknown; count?: unknown };
        if (
          typeof s?.text !== 'string' ||
          !['v4', 'v7', 'ulid'].includes(String(s.kind)) ||
          !formats.includes(s.format as UuidFormat) ||
          !Number.isInteger(s.count) ||
          Number(s.count) < 1 ||
          Number(s.count) > 10000
        )
          throw Error('Invalid UUID state');
        this.text.set(s.text);
        this.kind.set(s.kind as 'v4' | 'v7' | 'ulid');
        this.format.set(s.format as UuidFormat);
        this.count.set(Number(s.count));
        this.decode();
      },
    });
    if (pending !== undefined) {
      this.text.set(pending);
      this.decode();
    }
  }
  protected generate() {
    this.error.set('');
    try {
      const n = Math.max(1, Math.min(10000, Math.floor(Number(this.count()) || 1)));
      this.count.set(n);
      const make = () =>
        this.kind() === 'v4'
          ? generateUuidV4(this.format())
          : this.kind() === 'v7'
            ? generateUuidV7(Date.now(), this.format())
            : generateUlid();
      this.generated.set(Array.from({ length: n }, make).join('\n'));
    } catch {
      this.error.set('failed');
    }
  }
  protected decode() {
    this.error.set('');
    this.decoded.set(undefined);
    try {
      this.decoded.set(decodeId(this.text()));
    } catch {
      if (this.text().trim()) this.error.set('invalid');
    }
  }
  protected setText(v: string) {
    this.text.set(v);
    this.decode();
  }
}
