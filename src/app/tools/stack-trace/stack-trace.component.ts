import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { defaultFrameworkPrefixes } from './engine/classify';
import {
  analyzeStackTraceInput,
  isSignatureDepth,
  maxSignatureFrames,
  readStackTraceState,
  type StackTraceOptions,
  type StackTraceRequest,
  type StackTraceResult,
} from './stack-trace-input';
import { formatLogTimestamp } from './timestamp';

const groupsPerPage = 25;

@Component({
  selector: 'app-stack-trace',
  imports: [ToolPage, FileDrop, TranslocoPipe],
  providers: [provideTranslocoScope('stack-trace')],
  templateUrl: './stack-trace.component.html',
  styleUrl: './stack-trace.component.css',
})
export class StackTraceAnalyzer {
  protected readonly text = signal('');
  protected readonly file = signal<File | undefined>(undefined);
  protected readonly options = signal<StackTraceOptions>({
    mode: 'trace',
    user: '',
    framework: defaultFrameworkPrefixes.join(', '),
    signatureFrames: 3,
  });
  protected readonly result = signal<StackTraceResult | undefined>(undefined);
  protected readonly failure = signal(false);
  protected readonly busy = signal(false);
  protected readonly progress = signal(0);
  protected readonly signatureLimit = maxSignatureFrames;
  protected readonly page = signal(0);
  protected readonly groupPage = computed(() => {
    const result = this.result();
    if (result?.mode !== 'log') return [];
    const start = this.page() * groupsPerPage;
    const locale = this.locale.intlLocale();
    return result.groups.slice(start, start + groupsPerPage).map((group) => ({
      ...group,
      formattedCount: this.formatNumber(group.count),
      first: group.firstTimestamp && formatLogTimestamp(group.firstTimestamp, locale),
      last: group.lastTimestamp && formatLogTimestamp(group.lastTimestamp, locale),
    }));
  });
  protected readonly pageCount = computed(() => {
    const result = this.result();
    return result?.mode === 'log' ? Math.ceil(result.groups.length / groupsPerPage) : 0;
  });
  private readonly locale = inject(LocaleService);
  private readonly numberFormatter = computed(
    () => new Intl.NumberFormat(this.locale.intlLocale()),
  );
  private active?: AbortController;
  private readonly client = new WorkerClient<StackTraceRequest, StackTraceResult>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./stack-trace.worker', import.meta.url), { type: 'module' }),
    ),
  );

  constructor() {
    inject(ToolStateService).register({
      getState: () => ({ ...this.options(), text: this.text() }),
      setState: (value) => {
        const { text, ...options } = readStackTraceState(value);
        this.options.set(options);
        this.editText(text);
        void this.analyze();
      },
    });
    inject(DestroyRef).onDestroy(() => this.cancel());
    const pending = inject(PendingInputService).consume('stack-trace');
    if (pending !== undefined) {
      this.editText(pending);
      void this.analyze();
    }
  }

  protected formatNumber(value: number): string {
    return this.numberFormatter().format(value);
  }

  protected editText(value: string): void {
    this.cancel();
    this.text.set(value);
    this.file.set(undefined);
    this.result.set(undefined);
    this.failure.set(false);
  }

  protected openFile(file: File): void {
    this.text.set('');
    this.file.set(file);
    void this.analyze();
  }

  protected setMode(value: string): void {
    if (value !== 'trace' && value !== 'log') return;
    this.options.update((options) => ({ ...options, mode: value }));
    if (this.file() || this.text()) void this.analyze();
  }

  protected setPrefixes(kind: 'user' | 'framework', value: string): void {
    this.options.update((options) => ({ ...options, [kind]: value }));
  }

  protected setSignatureDepth(value: number): void {
    if (isSignatureDepth(value))
      this.options.update((options) => ({ ...options, signatureFrames: value }));
  }

  protected cancel(): void {
    if (this.active) {
      this.active.abort();
      this.active = undefined;
      this.client.terminate();
    }
    this.busy.set(false);
  }

  protected async analyze(event?: Event): Promise<void> {
    event?.preventDefault();
    this.cancel();
    const input = this.file() ?? this.text();
    const options = this.options();
    const controller = new AbortController();
    this.active = controller;
    this.result.set(undefined);
    this.failure.set(false);
    this.page.set(0);
    this.progress.set(0);
    this.busy.set(true);
    try {
      const result = await runEngine(input, {
        inline: (input, context) => analyzeStackTraceInput({ input, options }, context),
        worker: { run: (input, settings) => this.client.run({ input, options }, settings) },
        signal: controller.signal,
        onProgress: (progress) => this.progress.set(progress),
      });
      if (!controller.signal.aborted) this.result.set(result);
    } catch {
      if (!controller.signal.aborted) this.failure.set(true);
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.busy.set(false);
        this.client.terminate();
      }
    }
  }
}
