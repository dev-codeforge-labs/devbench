import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import type { Severity } from '../../core/secrets/rules';
import { masks, type Mask } from '../../core/secrets/scan';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import { DownloadButton } from '../../shared/download-button/download-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { scanInput, type ScanRequest, type ScanResult } from './secrets-input';

@Component({
  selector: 'app-secrets',
  imports: [SendToMenu, ToolPage, CopyButton, DownloadButton, FileDrop, TranslocoPipe],
  providers: [provideTranslocoScope('secrets')],
  templateUrl: './secrets.component.html',
  styles: `
    textarea,
    pre {
      box-sizing: border-box;
      width: 100%;
    }
    textarea {
      min-height: 12rem;
    }
    pre {
      max-height: 24rem;
      overflow: auto;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    label,
    app-file-drop {
      display: block;
      margin-block: 0.75rem;
    }
    select {
      margin-inline-start: 0.5rem;
    }
    th,
    td {
      padding: 0.25rem 0.5rem;
      text-align: start;
    }
  `,
})
export class Secrets {
  protected readonly text = signal('');
  protected readonly file = signal<File | undefined>(undefined);
  protected readonly mask = signal<Mask>('full');
  protected readonly masks = masks;
  protected readonly severity = signal<Severity | 'all'>('all');
  protected readonly result = signal<ScanResult | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly progress = signal(0);
  protected readonly page = signal(0);
  private readonly locale = inject(LocaleService);
  protected readonly number = computed(() => new Intl.NumberFormat(this.locale.intlLocale()));
  private readonly filtered = computed(() => {
    const findings = this.result()?.findings ?? [];
    const filter = this.severity();
    return filter === 'all' ? findings : findings.filter((f) => f.severity === filter);
  });
  protected readonly rows = computed(() =>
    this.filtered().slice(this.page() * 50, (this.page() + 1) * 50),
  );
  protected readonly pages = computed(() => Math.ceil(this.filtered().length / 50));
  private readonly client = new WorkerClient<ScanRequest, ScanResult>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./secrets.worker', import.meta.url), { type: 'module' }),
    ),
  );
  private active?: AbortController;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    inject(ToolStateService).register({
      getState: () => ({ text: this.text(), mask: this.mask(), severity: this.severity() }),
      setState: (state) => {
        if (
          !state ||
          typeof state !== 'object' ||
          !('text' in state) ||
          typeof state.text !== 'string' ||
          !('mask' in state) ||
          !masks.some((m) => m === state.mask) ||
          !('severity' in state) ||
          (state.severity !== 'all' && state.severity !== 'high' && state.severity !== 'medium')
        ) {
          throw new Error('Invalid secrets state');
        }
        this.mask.set(state.mask as Mask);
        this.severity.set(state.severity);
        this.edit(state.text);
        void this.scan();
      },
    });
    const pending = inject(PendingInputService).consume('secrets');
    if (pending !== undefined) {
      this.edit(pending);
      void this.scan();
    }
  }

  protected edit(value: string) {
    this.cancel();
    this.result.set(undefined);
    this.failed.set(false);
    this.file.set(undefined);
    this.text.set(value);
  }

  protected openFile(file: File) {
    this.edit('');
    this.file.set(file);
    void this.scan();
  }

  protected setMask(value: string) {
    const mask = masks.find((m) => m === value);
    if (!mask) return;
    this.mask.set(mask);
    if (this.result() || this.busy()) void this.scan();
  }

  protected filter(value: string) {
    if (value === 'all' || value === 'high' || value === 'medium') {
      this.severity.set(value);
      this.page.set(0);
    }
  }

  protected cancel() {
    this.active?.abort();
    this.client.terminate();
    this.active = undefined;
    this.busy.set(false);
  }

  protected async scan() {
    this.cancel();
    const controller = new AbortController();
    this.active = controller;
    const mask = this.mask();
    this.page.set(0);
    this.busy.set(true);
    this.progress.set(0);
    this.failed.set(false);
    this.result.set(undefined);
    try {
      const result = await runEngine(this.file() ?? this.text(), {
        inline: (input, context) => scanInput({ input, mask }, context),
        worker: { run: (input, options) => this.client.run({ input, mask }, options) },
        signal: controller.signal,
        onProgress: (fraction) => this.progress.set(fraction),
      });
      if (!controller.signal.aborted) this.result.set(result);
    } catch {
      if (!controller.signal.aborted) this.failed.set(true);
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.busy.set(false);
        this.client.terminate();
      }
    }
  }
}
