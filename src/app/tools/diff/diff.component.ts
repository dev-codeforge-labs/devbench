import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { WorkerClient } from '../../core/worker/worker-client';
import { DownloadButton } from '../../shared/download-button/download-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import type { DiffOptions, DiffPage, DiffRequest, DiffResponse, DiffSource } from './diff-input';
import type { TextRow } from './engine/text-diff';

@Component({
  selector: 'app-diff',
  imports: [SendToMenu, ToolPage, FormsModule, FileDrop, DownloadButton, NgTemplateOutlet, TranslocoPipe],
  providers: [provideTranslocoScope('diff')],
  templateUrl: './diff.component.html',
  styleUrl: './diff.component.css',
})
export class Diff {
  protected readonly left = signal<DiffSource>('');
  protected readonly right = signal<DiffSource>('');
  protected readonly options = signal<DiffOptions>({ mode: 'text', key: '' });
  protected readonly view = signal<'split' | 'unified'>('split');
  protected readonly context = signal<number | null>(3);
  protected readonly validContext = computed(() => {
    const context = this.context();
    return context !== null && Number.isSafeInteger(context) && context >= 0 && context <= 10000;
  });
  protected readonly page = signal<DiffPage | undefined>(undefined);
  protected readonly patch = signal<Blob | undefined>(undefined);
  protected readonly error = signal<'left' | 'right' | 'failed' | undefined>(undefined);
  protected readonly pending = signal<DiffRequest['kind'] | undefined>(undefined);
  protected readonly progress = signal(0);
  protected readonly selectedChange = signal(-1);
  protected readonly rowsOnPage = computed(() => {
    const page = this.page();
    return page ? page.textRows.length + page.semanticRows.length : 0;
  });
  protected readonly inlineGroups = computed(() => {
    const groups: { start: number; change: number | null; rows: TextRow[] }[] = [];
    for (const row of this.page()?.textRows ?? []) {
      const current = groups.at(-1);
      if (current?.change === row.change) current.rows.push(row);
      else groups.push({ start: row.index, change: row.change, rows: [row] });
    }
    return groups;
  });
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly injector = inject(Injector);
  private active?: AbortController;
  private readonly client = new WorkerClient<DiffRequest, DiffResponse>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./diff.worker', import.meta.url), { type: 'module' }),
    ),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
    const pending = inject(PendingInputService).consumePair('diff');
    this.left.set(pending?.input ?? '');
    this.right.set(pending?.comparison ?? '');
  }

  protected isText(value: DiffSource): value is string {
    return typeof value === 'string';
  }

  protected setSource(side: 'left' | 'right', source: DiffSource): void {
    this.clear();
    this[side].set(source);
  }

  protected swap(): void {
    const compared = this.page() !== undefined;
    const left = this.left();
    this.setSource('left', this.right());
    this.right.set(left);
    if (compared) void this.compare();
  }

  protected updateOptions(options: Partial<DiffOptions>): void {
    this.clear();
    this.options.update((current) => ({ ...current, ...options }));
  }

  protected clear(): void {
    this.active?.abort();
    this.client.terminate();
    this.active = undefined;
    this.pending.set(undefined);
    this.page.set(undefined);
    this.patch.set(undefined);
    this.error.set(undefined);
    this.selectedChange.set(-1);
  }

  protected compare(): Promise<void> {
    this.clear();
    return this.run({
      kind: 'compare',
      left: this.left(),
      right: this.right(),
      options: this.options(),
    });
  }

  protected moveChange(step: number): void {
    const change = this.selectedChange() + step;
    void this.run({ kind: 'page', change });
  }

  protected movePage(step: number): void {
    const page = this.page();
    if (!page) return;
    const start = Math.max(0, page.start + step * page.size);
    void this.run({ kind: 'page', start });
  }

  protected updateContext(context: number | null): void {
    this.context.set(context);
    this.patch.set(undefined);
  }

  protected preparePatch(): void {
    const context = this.context();
    if (context !== null && this.validContext()) void this.run({ kind: 'patch', context });
  }

  private async run(request: DiffRequest): Promise<void> {
    const controller = new AbortController();
    this.active = controller;
    this.error.set(undefined);
    this.progress.set(0);
    this.pending.set(request.kind);
    try {
      const response = await this.client.run(request, {
        signal: controller.signal,
        onProgress: (progress) => this.progress.set(progress),
      });
      if (controller.signal.aborted) return;
      switch (response.kind) {
        case 'invalid':
          this.error.set(response.side);
          break;
        case 'patch':
          this.patch.set(response.blob);
          break;
        case 'page':
          this.page.set(response);
          if (request.kind === 'page' && request.change !== undefined) {
            this.selectedChange.set(request.change);
          }
          afterNextRender(() => this.scrollTo(response.target), { injector: this.injector });
          break;
      }
    } catch {
      if (!controller.signal.aborted) this.error.set('failed');
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.pending.set(undefined);
      }
    }
  }

  private scrollTo(target?: number): void {
    const viewport = this.viewport()?.nativeElement;
    if (!viewport) return;
    if (target === undefined) viewport.scrollTop = 0;
    else
      viewport
        .querySelector('[data-row="' + target + '"]')
        ?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
}
