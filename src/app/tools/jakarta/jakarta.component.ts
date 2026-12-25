import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { WorkerClient } from '../../core/worker/worker-client';
import { CodeEditor } from '../../shared/code-editor/code-editor.component';
import { DownloadButton } from '../../shared/download-button/download-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { PACKAGE_MAPPINGS, type Edition } from './engine/mappings';
import { processJakarta, type JakartaOutput, type JakartaRequest } from './jakarta-input';

@Component({
  selector: 'app-jakarta',
  imports: [SendToMenu, ToolPage, CodeEditor, DownloadButton, FileDrop, TranslocoPipe],
  providers: [provideTranslocoScope('jakarta')],
  templateUrl: './jakarta.component.html',
  styles: `
    .control {
      display: block;
      margin-block: 0.75rem;
    }
    pre {
      max-height: 28rem;
      overflow: auto;
    }
    code {
      overflow-wrap: anywhere;
    }
  `,
})
export class Jakarta {
  protected readonly text = signal('');
  protected readonly file = signal<File | undefined>(undefined);
  protected readonly edition = signal<Edition>('10');
  protected readonly includeProse = signal(false);
  protected readonly showDiff = signal(false);
  protected readonly result = signal<JakartaOutput | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly progress = signal(0);
  protected readonly error = signal(false);
  protected readonly packageMappings = PACKAGE_MAPPINGS;
  protected readonly displayed = computed(() => {
    const result = this.result();
    return (this.showDiff() && result?.diff ? result.diff : result?.text) ?? '';
  });
  protected readonly previewLimit = 64 * 1024;
  private active?: AbortController;
  private readonly client = new WorkerClient<JakartaRequest, JakartaOutput>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./jakarta.worker', import.meta.url), { type: 'module' }),
    ),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearResult());
    const pending = inject(PendingInputService).consume('jakarta');
    if (pending !== undefined) this.text.set(pending);
  }

  protected setText(text: string): void {
    this.clearResult();
    this.text.set(text);
  }

  protected setFile(file: File | undefined): void {
    this.clearResult();
    this.file.set(file);
  }

  protected clearResult(): void {
    this.active?.abort();
    this.client.terminate();
    this.active = undefined;
    this.busy.set(false);
    this.error.set(false);
    this.result.set(undefined);
  }

  protected async migrate(): Promise<void> {
    this.clearResult();
    const source = this.file() ?? this.text();
    const request = { source, edition: this.edition(), includeProse: this.includeProse() };
    const controller = new AbortController();
    const onProgress = (progress: number) => this.progress.set(progress);
    this.active = controller;
    this.progress.set(0);
    this.busy.set(true);
    try {
      const context = { signal: controller.signal, onProgress };
      const useWorker =
        typeof source !== 'string' ||
        source.length > 256 * 1024 ||
        new TextEncoder().encode(source).byteLength > 256 * 1024;
      const result = useWorker
        ? await this.client.run(request, context)
        : await processJakarta(request, context);
      if (!controller.signal.aborted) this.result.set(result);
    } catch {
      if (!controller.signal.aborted) this.error.set(true);
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.busy.set(false);
      }
    }
  }
}
