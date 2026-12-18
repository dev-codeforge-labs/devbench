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
import { toSignal } from '@angular/core/rxjs-interop';
import { provideTranslocoScope, TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { BarChart } from '../../shared/charts/bar-chart.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import type { ThreadInfo } from './engine/model';
import {
  type Capture,
  emptyFilters,
  PAGE_SIZE,
  type Response,
  type ThreadFilters,
  type View,
  type ViewResult,
} from './engine/session';
import { LockGraph } from './lock-graph.component';
import { createThreadDumpPipeline, type Request } from './thread-dump-input';
import { ThreadTable } from './thread-table.component';

@Component({
  selector: 'app-thread-dump',
  imports: [ToolPage, FileDrop, BarChart, ThreadTable, LockGraph, TranslocoPipe],
  providers: [provideTranslocoScope('thread-dump')],
  templateUrl: './thread-dump.component.html',
  styleUrl: './thread-dump.component.css',
})
export class ThreadDumpAnalyzer {
  protected readonly text = signal('');
  protected readonly files = signal<File[]>([]);
  protected readonly captures = signal<Capture[]>([]);
  protected readonly capture = signal(0);
  protected readonly progress = signal(0);
  protected readonly processing = signal(false);
  protected readonly error = signal('');
  protected readonly views: readonly View[] = ['summary', 'groups', 'threads', 'locks', 'compare'];
  protected readonly viewIndex = signal(0);
  protected readonly page = signal(0);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly result = signal<ViewResult | undefined>(undefined);
  protected readonly filters = signal(emptyFilters);
  protected readonly selected = signal<number | undefined>(undefined);
  protected readonly detail = signal<ThreadInfo | undefined>(undefined);
  private readonly injector = inject(Injector);
  private readonly detailHeading = viewChild<ElementRef<HTMLElement>>('detailHeading');
  private readonly locale = toSignal(inject(TranslocoService).langChanges$);
  protected readonly numbers = computed(() => new Intl.NumberFormat(this.locale()));
  private session = createThreadDumpPipeline();
  private remote = false;
  private active?: AbortController;
  private generation = 0;
  private viewRequest = 0;
  private detailRequest = 0;
  private searchTimer?: ReturnType<typeof setTimeout>;
  private readonly worker = new WorkerClient<Request, Response>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./thread-dump.worker', import.meta.url), { type: 'module' }),
    ),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    inject(ToolStateService).register({
      getState: () => ({ text: this.text() }),
      setState: (value) => {
        if (
          !value ||
          typeof value !== 'object' ||
          !('text' in value) ||
          typeof value.text !== 'string'
        )
          throw new Error('Invalid thread dump state');
        this.text.set(value.text);
        this.files.set([]);
        void this.analyze(value.text);
      },
    });
    const text = inject(PendingInputService).consume('thread-dump');
    if (text !== undefined) {
      this.text.set(text);
      void this.analyze(text);
    }
  }

  protected edit(event: Event): void {
    this.text.set((event.target as HTMLTextAreaElement).value);
    this.files.set([]);
  }

  protected open(files: File[]): void {
    this.files.set(files);
    this.text.set('');
    void this.analyze(files);
  }

  protected async analyze(input: string | File[]): Promise<void> {
    this.cancel();
    const controller = new AbortController();
    this.active = controller;
    this.error.set('');
    this.captures.set([]);
    this.capture.set(0);
    this.viewIndex.set(0);
    this.page.set(0);
    this.filters.set(emptyFilters);
    this.result.set(undefined);
    this.selected.set(undefined);
    this.detail.set(undefined);
    this.progress.set(0);
    this.processing.set(true);
    const settings = {
      signal: controller.signal,
      onProgress: (progress: number) => this.progress.set(progress),
    };
    try {
      let loaded: Response;
      if (typeof input === 'string') {
        loaded = await runEngine(input, {
          ...settings,
          inline: (text, context) => this.session({ kind: 'load', input: text }, context),
          worker: {
            run: (text, options) => {
              this.remote = true;
              return this.worker.run({ kind: 'load', input: text }, options);
            },
          },
        });
      } else {
        this.remote = true;
        loaded = await this.worker.run({ kind: 'load', input }, settings);
      }
      if (controller.signal.aborted || loaded.kind !== 'load') return;
      this.captures.set(loaded.captures);
      if (loaded.captures.length) await this.refresh();
      else this.error.set('invalid');
    } catch {
      if (!controller.signal.aborted) this.error.set('invalid');
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.processing.set(false);
      }
    }
  }

  protected cancel(): void {
    clearTimeout(this.searchTimer);
    this.generation++;
    this.active?.abort();
    this.active = undefined;
    this.worker.terminate();
    this.session = createThreadDumpPipeline();
    this.remote = false;
    this.processing.set(false);
    this.captures.set([]);
    this.result.set(undefined);
  }

  protected switchCapture(event: Event): void {
    this.capture.set(Number((event.target as HTMLSelectElement).value));
    this.filters.set(emptyFilters);
    this.selected.set(undefined);
    this.detail.set(undefined);
    this.detailRequest++;
    this.page.set(0);
    this.result.set(undefined);
    void this.refresh();
  }

  protected navigateTabs(event: KeyboardEvent): void {
    const count = this.captures().length > 1 ? this.views.length : this.views.length - 1;
    const current = this.viewIndex();
    let next: number;
    switch (event.key) {
      case 'ArrowLeft':
        next = (current + count - 1) % count;
        break;
      case 'ArrowRight':
        next = (current + 1) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    this.switchView(next);
    (event.currentTarget as HTMLElement).parentElement?.querySelectorAll('button')[next]?.focus();
  }

  protected switchView(index: number): void {
    if (index === this.viewIndex()) return;
    this.viewIndex.set(index);
    this.page.set(0);
    this.result.set(undefined);
    void this.refresh();
  }

  protected switchPage(page: number): void {
    this.page.set(page);
    void this.refresh();
  }

  protected changeFilters(filters: ThreadFilters): void {
    const typing = this.filters().text !== filters.text;
    this.filters.set(filters);
    this.page.set(0);
    this.viewRequest++;
    clearTimeout(this.searchTimer);
    if (typing) this.searchTimer = setTimeout(() => void this.refresh(), 150);
    else void this.refresh();
  }

  protected async focusThread(index: number): Promise<void> {
    const request = ++this.detailRequest;
    const generation = this.generation;
    this.selected.set(index);
    this.detail.set(undefined);
    try {
      const result = await this.query({ kind: 'detail', capture: this.capture(), index });
      if (
        generation === this.generation &&
        request === this.detailRequest &&
        result.kind === 'detail'
      ) {
        this.detail.set(result.thread);
        afterNextRender(
          () => {
            if (generation === this.generation && request === this.detailRequest)
              this.detailHeading()?.nativeElement.focus();
          },
          { injector: this.injector },
        );
      }
    } catch {
      if (generation === this.generation && request === this.detailRequest)
        this.error.set('failed');
    }
  }

  private async refresh(): Promise<void> {
    clearTimeout(this.searchTimer);
    const request = ++this.viewRequest;
    const generation = this.generation;
    try {
      const result = await this.query({
        kind: 'view',
        view: this.views[this.viewIndex()],
        capture: this.capture(),
        offset: this.page() * PAGE_SIZE,
        filters: this.filters(),
      });
      if (
        generation === this.generation &&
        request === this.viewRequest &&
        result.kind !== 'load' &&
        result.kind !== 'detail'
      ) {
        this.result.set(result);
      }
    } catch {
      if (generation === this.generation && request === this.viewRequest) this.error.set('failed');
    }
  }

  private async query(request: Request): Promise<Response> {
    return this.remote
      ? this.worker.run(request)
      : this.session(request, { signal: new AbortController().signal, onProgress: () => {} });
  }
}
