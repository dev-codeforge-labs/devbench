import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { DownloadButton } from '../../shared/download-button/download-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { isObject } from './engine/compact';
import { keyFormats, type JwtKey, type VerificationResult } from './engine/verify';
import { inspectInput, type JwtInspection, type JwtRequest, type JwtResult } from './jwt-input';

@Component({
  selector: 'app-jwt-inspector',
  imports: [SendToMenu, ToolPage, FileDrop, DownloadButton, TranslocoPipe],
  providers: [provideTranslocoScope('jwt')],
  templateUrl: './jwt.component.html',
  styleUrl: './jwt.component.css',
})
export class JwtInspector {
  protected readonly text = signal('');
  protected readonly fileName = signal('');
  protected readonly inspection = signal<JwtInspection>({ kind: 'empty' });
  protected readonly progress = signal(0);
  protected readonly processing = signal<'inspect' | 'verify' | undefined>(undefined);
  protected readonly verification = signal<VerificationResult | undefined>(undefined);
  protected readonly formats = keyFormats;
  protected readonly keyFormat = signal<JwtKey['format']>('text');
  protected readonly key = signal('');
  protected readonly now = signal(Date.now() / 1000);

  private readonly locale = inject(LocaleService).intlLocale;
  private readonly dateFormat = computed(
    () => new Intl.DateTimeFormat(this.locale(), { dateStyle: 'medium', timeStyle: 'long' }),
  );
  private readonly relativeFormat = computed(
    () => new Intl.RelativeTimeFormat(this.locale(), { numeric: 'auto' }),
  );

  private input: string | File = '';
  private active?: AbortController;
  private readonly client = new WorkerClient<JwtRequest, JwtResult>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./jwt.worker', import.meta.url), { type: 'module' }),
    ),
  );

  constructor() {
    const pending = inject(PendingInputService).consume('jwt');
    inject(ToolStateService).register({
      getState: () => {
        if (typeof this.input === 'string') return { token: this.input };
        const inspection = this.inspection();
        if ('fileToken' in inspection && inspection.fileToken)
          return { token: inspection.fileToken };
        throw new TypeError('The selected JWT file is unavailable as shared text');
      },
      setState: (value) => {
        if (!isObject(value) || typeof value['token'] !== 'string') {
          throw new TypeError('Invalid JWT share state');
        }
        this.key.set('');
        this.keyFormat.set('text');
        this.inspect(value['token']);
      },
    });
    const timer = setInterval(() => this.now.set(Date.now() / 1000), 1000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      this.cancel();
    });
    if (pending !== undefined) this.inspect(pending);
  }

  protected inspect(input: string | File): void {
    this.input = input;
    this.text.set(typeof input === 'string' ? input : '');
    this.fileName.set(typeof input === 'string' ? '' : input.name);
    this.inspection.set({ kind: 'empty' });
    this.verification.set(undefined);
    void this.run();
  }

  protected selectFormat(value: string): void {
    const format = keyFormats.find((item) => item === value);
    if (format) {
      this.keyFormat.set(format);
      this.changeKey('');
    }
  }

  protected changeKey(value: string): void {
    if (this.processing() === 'verify') this.cancel();
    this.key.set(value);
    this.verification.set(undefined);
  }

  protected verify(): void {
    if (this.inspection().kind === 'jws' && this.key()) {
      void this.run({ format: this.keyFormat(), value: this.key() });
    }
  }

  protected absoluteTime(time: number): string {
    return this.dateFormat().format(time * 1000);
  }

  protected relativeTime(time: number): string {
    const seconds = time - this.now();
    const magnitude = Math.abs(seconds);
    const formatter = this.relativeFormat();
    if (magnitude >= 86400) return formatter.format(Math.round(seconds / 86400), 'day');
    if (magnitude >= 3600) return formatter.format(Math.round(seconds / 3600), 'hour');
    if (magnitude >= 60) return formatter.format(Math.round(seconds / 60), 'minute');
    return formatter.format(Math.round(seconds), 'second');
  }

  protected cancel(): void {
    this.active?.abort();
    this.client.terminate();
    this.active = undefined;
    this.processing.set(undefined);
  }

  private async run(key?: JwtKey): Promise<void> {
    this.cancel();
    if (this.input === '') return;
    const controller = new AbortController();
    this.active = controller;
    this.progress.set(0);
    this.processing.set(key ? 'verify' : 'inspect');
    if (key) this.verification.set(undefined);
    try {
      const result = await runEngine(this.input, {
        inline: (input, context) => inspectInput({ input, key }, context),
        worker: { run: (input, settings) => this.client.run({ input, key }, settings) },
        inlineThreshold: Math.max(0, 256 * 1024 - (key?.value.length ?? 0) * 3),
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) this.progress.set(progress);
        },
      });
      if (controller.signal.aborted) return;
      if ('inspection' in result) this.inspection.set(result.inspection);
      else this.verification.set(result.verification);
    } catch {
      if (controller.signal.aborted) return;
      if (key) this.verification.set({ status: 'unavailable' });
      else this.inspection.set({ kind: 'invalid' });
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.processing.set(undefined);
      }
    }
  }
}
