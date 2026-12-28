import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { SeverityChip } from '../../shared/severity-chip/severity-chip.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import {
  budgetParts, calculateSizing, collectors, validJavaVersion, workloads, type SizingInput,
} from './engine/calculator';
import { lintCommand, type Issue, type LintResult } from './engine/lint';
import type { LintRequest } from './jvm-flags.worker';

const pageSize = 50;
type Mode = 'calculator' | 'linter';

const severities: Record<Issue['kind'], 'info' | 'warn' | 'error'> = {
  duplicate: 'warn', conflict: 'error', unknown: 'warn', invalid: 'error', unavailable: 'error',
  deprecated: 'warn', obsolete: 'warn', expired: 'error', platform: 'info',
};

@Component({
  selector: 'app-jvm-flags',
  imports: [ToolPage, CopyButton, FileDrop, SendToMenu, SeverityChip, TranslocoPipe],
  providers: [provideTranslocoScope('jvm-flags')],
  templateUrl: './jvm-flags.component.html',
  styleUrl: './jvm-flags.component.css',
})
export class JvmFlags {
  protected readonly mode = signal<Mode>('calculator');
  protected readonly options = signal<SizingInput>({
    memory: 2048, cpus: 2, threads: 100, gc: 'auto', workload: 'web', java: { major: 21 },
  });
  protected readonly versions = Array.from({ length: 18 }, (_, index) => 25 - index);
  protected readonly collectors = collectors;
  protected readonly workloads = workloads;
  protected readonly budgetParts = budgetParts;
  protected readonly sizing = computed(() => calculateSizing(this.options()));
  protected readonly flags = computed(() => this.sizing().flags.join(' '));
  /** The linter's catalogue also explains each recommended flag. */
  protected readonly explained = computed(() => lintCommand(this.flags(), this.options().java).rows);
  protected readonly severities = severities;
  protected readonly text = signal('');
  protected readonly file = signal<File | undefined>(undefined);
  protected readonly result = signal<LintResult | undefined>(undefined);
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  protected readonly progress = signal(0);
  protected readonly page = signal(0);
  protected readonly pageCount = computed(() => Math.ceil((this.result()?.rows.length ?? 0) / pageSize));
  protected readonly rows = computed(() => {
    const start = this.page() * pageSize;
    return this.result()?.rows.slice(start, start + pageSize) ?? [];
  });
  private readonly locale = inject(LocaleService);
  private readonly formatter = computed(() => new Intl.NumberFormat(this.locale.intlLocale()));
  private readonly client = new WorkerClient<LintRequest, LintResult>(() =>
    createBundledWorker((Worker) =>
      new Worker(new URL('./jvm-flags.worker', import.meta.url), { type: 'module' }),
    ),
  );
  private active?: AbortController;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    inject(ToolStateService).register({
      getState: () => ({ mode: this.mode(), options: this.options(), text: this.text() }),
      setState: (value) => this.restore(value),
    });
    const pending = inject(PendingInputService).consume('jvm-flags');
    if (pending !== undefined) {
      this.mode.set('linter');
      this.text.set(pending);
      void this.lint();
    }
  }

  protected format(value: number): string {
    return this.formatter().format(value);
  }

  protected percent(value: number): string {
    return new Intl.NumberFormat(this.locale.intlLocale(), {
      style: 'percent', maximumFractionDigits: 1,
    }).format(value / this.options().memory);
  }

  protected issueKey({ kind, update }: Issue): string {
    return `jvm-flags.issue.${kind === 'unavailable' && update ? 'unavailableUpdate' : kind}`;
  }

  protected update<K extends keyof SizingInput>(key: K, value: SizingInput[K]): void {
    this.options.update((options) => ({ ...options, [key]: value }));
  }

  protected setJava(major: number, update?: number): void {
    this.clearLint();
    this.update('java', { major, update });
  }

  protected setText(text: string): void {
    this.clearLint();
    this.file.set(undefined);
    this.text.set(text);
  }

  protected openFile(file: File): void {
    this.setText('');
    this.file.set(file);
    void this.lint();
  }

  protected cancel(): void {
    this.active?.abort();
    this.client.terminate();
    this.active = undefined;
    this.busy.set(false);
  }

  protected async lint(): Promise<void> {
    this.clearLint();
    const java = this.options().java;
    if (!validJavaVersion(java)) {
      this.failed.set(true);
      return;
    }
    const source = this.file() ?? this.text();
    const controller = new AbortController();
    this.active = controller;
    this.progress.set(0);
    this.busy.set(true);
    try {
      const result = await runEngine(source, {
        inline: (input) => typeof input === 'string' ? lintCommand(input, java)
          : this.client.run({ source: input, java }, { signal: controller.signal }),
        worker: { run: (input, options) => this.client.run({ source: input, java }, options) },
        signal: controller.signal,
        onProgress: (progress) => this.progress.set(progress),
      });
      if (!controller.signal.aborted) this.result.set(result);
    } catch {
      if (!controller.signal.aborted) this.failed.set(true);
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.busy.set(false);
      }
    }
  }

  private clearLint(): void {
    this.cancel();
    this.result.set(undefined);
    this.failed.set(false);
    this.page.set(0);
  }

  private restore(value: unknown): void {
    const state = value as { mode?: unknown; options?: Partial<SizingInput>; text?: unknown } | null;
    const options = state?.options;
    if (!state || (state.mode !== 'calculator' && state.mode !== 'linter') ||
      typeof state.text !== 'string' || !options?.java || !validJavaVersion(options.java) ||
      !collectors.includes(options.gc as SizingInput['gc']) ||
      !workloads.includes(options.workload as SizingInput['workload']) ||
      ![options.memory, options.cpus, options.threads].every(Number.isFinite)) {
      throw new Error('Invalid JVM flags state');
    }
    this.setText(state.text);
    this.options.set(options as SizingInput);
    this.mode.set(state.mode);
    if (state.mode === 'linter' && state.text) void this.lint();
  }
}
