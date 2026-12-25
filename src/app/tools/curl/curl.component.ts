import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Clipboard } from '@angular/cdk/clipboard';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { WorkerClient } from '../../core/worker/worker-client';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { readCommand, type CurlInput } from './engine/convert';
import { generateFetch } from './engine/generate-fetch';
import { generateJava, type JavaTarget } from './engine/generate-java';
import { maskRequest } from './engine/options';
import { generateCurl } from './engine/reverse';
import type { Shell } from './engine/tokenize';

@Component({
  selector: 'app-curl-converter',
  imports: [SendToMenu, FileDrop, FormsModule, TranslocoPipe],
  providers: [provideTranslocoScope('curl')],
  templateUrl: './curl.component.html',
  styles: `
    textarea { display: block; box-sizing: border-box; width: 100%; font: inherit; }
    pre { overflow: auto; max-height: 34rem; padding: 1rem; background: var(--mat-sys-surface-container); }
    .controls { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; margin-block: .75rem; }
  `,
})
export class CurlConverter {
  protected readonly text = signal('');
  protected readonly filename = signal('');
  protected readonly shell = signal<Shell | 'auto'>('auto');
  protected readonly target = signal<JavaTarget | 'fetch'>('fetch');
  protected readonly reveal = signal(false);
  protected readonly report = signal<ReturnType<typeof readCommand> | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly progress = signal(0);
  protected readonly invalid = signal(false);
  protected readonly copied = signal<'copied' | 'copyFailed' | ''>('');
  protected readonly output = computed(() => {
    const report = this.report();
    if (!report) return undefined;
    const request = this.reveal() ? report.request : maskRequest(report.request);
    const target = this.target();
    const result = report.reverse ? { code: generateCurl(request), notices: [] }
      : target === 'fetch' ? generateFetch(request) : generateJava(request, target);
    return { code: result.code, notices: [...new Set([...report.notices, ...result.notices])] };
  });
  private readonly clipboard = inject(Clipboard);
  private readonly worker = new WorkerClient<CurlInput, ReturnType<typeof readCommand>>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./curl.worker', import.meta.url), { type: 'module' }),
    ),
  );
  private active?: AbortController;
  private source: string | File = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    const pending = inject(PendingInputService).consume('curl');
    if (pending !== undefined) {
      this.edit(pending);
      void this.run();
    }
  }

  protected edit(value: string): void {
    this.clear();
    this.text.set(value);
    this.filename.set('');
    this.source = value;
  }

  protected pick(file: File): void {
    this.clear();
    this.text.set('');
    this.filename.set(file.name);
    this.source = file;
    void this.run();
  }

  protected clear(): void {
    this.cancel();
    this.report.set(undefined);
    this.reveal.set(false);
    this.invalid.set(false);
    this.copied.set('');
  }

  protected cancel(): void {
    this.active?.abort();
    this.worker.terminate();
    this.active = undefined;
    this.busy.set(false);
  }

  protected async run(): Promise<void> {
    this.clear();
    const source = this.source;
    const selection = this.shell();
    const shell = selection === 'auto' ? undefined : selection;
    if (typeof source === 'string' && !source.trim()) return;
    if (typeof source === 'string' && source.length <= 256 * 1024 &&
        new TextEncoder().encode(source).length <= 256 * 1024) {
      try {
        this.report.set(readCommand(source, shell));
      } catch {
        this.invalid.set(true);
      }
      return;
    }
    const controller = new AbortController();
    this.active = controller;
    this.progress.set(0);
    this.busy.set(true);
    try {
      const result = await this.worker.run({ source, shell }, {
        signal: controller.signal,
        onProgress: (progress) => this.progress.set(progress),
      });
      if (!controller.signal.aborted) this.report.set(result);
    } catch {
      if (!controller.signal.aborted) this.invalid.set(true);
    } finally {
      if (this.active === controller) this.cancel();
    }
  }

  protected copy(code: string): void {
    this.copied.set(this.clipboard.copy(code) ? 'copied' : 'copyFailed');
  }
}
