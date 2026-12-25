import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import {
  algorithms,
  formatDigest,
  formats,
  matchesDigest,
  type HashAlgorithm,
  type HashFormat,
} from './engine/hash';
import { processInput, type HashRequest } from './hash-input';

@Component({
  selector: 'app-hash',
  imports: [SendToMenu, ToolPage, CopyButton, FileDrop, FormsModule, TranslocoPipe],
  providers: [provideTranslocoScope('hash')],
  templateUrl: './hash.component.html',
  styles: `
    .field {
      display: grid;
      gap: 0.25rem;
      margin-block: 0.75rem;
    }
    textarea {
      min-height: 8rem;
      resize: vertical;
    }
    textarea,
    input,
    button,
    select {
      font: inherit;
    }
    .controls {
      display: flex;
      align-items: end;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    .controls .field {
      margin-block: 0;
    }
    .badge {
      display: inline-block;
      padding: 0.125rem 0.5rem;
      border-radius: 1rem;
      font-weight: 600;
    }
    .match {
      background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
    }
    .warning {
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
    }
    .digest,
    .filename {
      overflow-wrap: anywhere;
    }
  `,
})
export class Hash {
  protected readonly algorithms = algorithms;
  protected readonly file = signal<File | undefined>(undefined);
  protected readonly text = signal('');
  protected readonly algorithm = signal<HashAlgorithm>('SHA-256');
  protected readonly key = signal('');
  protected readonly format = signal<HashFormat>('hex');
  protected readonly expected = signal('');
  protected readonly progress = signal(0);
  protected readonly running = signal(false);
  protected readonly status = signal<'cancelled' | 'failed' | undefined>(undefined);
  protected readonly usesKey = computed(() => this.algorithm().startsWith('HMAC-'));
  protected readonly legacy = computed(() => ['MD5', 'SHA-1'].includes(this.algorithm()));
  private readonly digest = signal<Uint8Array | undefined>(undefined);
  protected readonly output = computed(() => {
    const digest = this.digest();
    return digest ? formatDigest(digest, this.format()) : '';
  });
  protected readonly matches = computed(() =>
    matchesDigest(this.output(), this.expected(), this.format()),
  );

  private readonly worker = new WorkerClient<HashRequest, Uint8Array<ArrayBuffer>>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./hash.worker', import.meta.url), { type: 'module' }),
    ),
  );
  private active?: AbortController;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      this.worker.terminate();
    });
    inject(ToolStateService).register({
      getState: () => {
        if (this.file()) throw new Error('File input cannot be shared');
        return { text: this.text(), algorithm: this.algorithm(), format: this.format() };
      },
      setState: (value) => {
        const state = value as {
          text?: unknown;
          algorithm?: HashAlgorithm;
          format?: HashFormat;
        } | null;
        if (
          typeof state?.text !== 'string' ||
          !state.algorithm ||
          !algorithms.includes(state.algorithm) ||
          !state.format ||
          !formats.includes(state.format)
        ) {
          throw new Error('Invalid hash state');
        }
        this.setText(state.text);
        this.algorithm.set(state.algorithm);
        this.format.set(state.format);
        this.key.set('');
        this.expected.set('');
      },
    });
  }

  protected setText(text: string): void {
    this.reset();
    this.file.set(undefined);
    this.text.set(text);
  }

  protected setFile(file: File): void {
    this.reset();
    this.file.set(file);
  }

  protected clearFile(): void {
    this.reset();
    this.file.set(undefined);
  }

  protected setAlgorithm(algorithm: HashAlgorithm): void {
    this.reset();
    this.algorithm.set(algorithm);
    if (!this.usesKey()) this.key.set('');
  }

  protected setKey(key: string): void {
    this.reset();
    this.key.set(key);
  }

  protected cancel(): void {
    this.stop();
    this.status.set('cancelled');
  }

  protected async run(): Promise<void> {
    this.reset();
    const controller = new AbortController();
    this.active = controller;
    this.running.set(true);
    const input = this.file() ?? this.text();
    const algorithm = this.algorithm();
    const key = this.usesKey() ? this.key() : '';
    const options = {
      signal: controller.signal,
      onProgress: (progress: number) => this.progress.set(progress),
    };
    try {
      const digest =
        typeof input === 'string'
          ? await runEngine(input, {
              ...options,
              inline: (input, context) => processInput({ input, algorithm, key }, context),
              worker: {
                run: (input, options) => this.worker.run({ input, algorithm, key }, options),
              },
            })
          : await this.worker.run({ input, algorithm, key }, options);
      if (this.active === controller) this.digest.set(digest);
    } catch {
      if (this.active === controller) this.status.set('failed');
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.running.set(false);
      }
    }
  }

  private reset(): void {
    this.stop();
    this.progress.set(0);
    this.digest.set(undefined);
    this.status.set(undefined);
  }

  private stop(): void {
    if (!this.active) return;
    this.active.abort();
    this.active = undefined;
    this.worker.terminate();
    this.running.set(false);
  }
}
