import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { CodeEditor } from '../../shared/code-editor/code-editor.component';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import { DownloadButton } from '../../shared/download-button/download-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { operations, type WorkbenchOptions } from './engine/operations';
import { processInput, type WorkbenchRequest, type WorkbenchResult } from './json-yaml-input';

const defaultOptions: WorkbenchOptions = {
  format: 'auto',
  operation: 'format',
  indent: 2,
  path: '$',
};

@Component({
  selector: 'app-json-yaml',
  imports: [SendToMenu, ToolPage, FormsModule, CodeEditor, CopyButton, DownloadButton, FileDrop, TranslocoPipe],
  providers: [provideTranslocoScope('json-yaml')],
  templateUrl: './json-yaml.component.html',
  styles: `
    textarea {
      display: block;
      box-sizing: border-box;
      width: 100%;
      min-height: 10rem;
      margin-block: 0.3rem 0.75rem;
      font: inherit;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 0.75rem;
      margin-block: 1rem;
    }
    .controls label {
      display: grid;
      gap: 0.25rem;
    }
    .filename {
      overflow-wrap: anywhere;
    }
    button,
    select,
    input {
      font: inherit;
    }
  `,
})
export class JsonYaml {
  protected readonly text = signal('');
  protected readonly file = signal<File | undefined>(undefined);
  protected readonly options = signal(defaultOptions);
  protected readonly operationIds = operations;
  protected readonly result = signal<WorkbenchResult | undefined>(undefined);
  protected readonly processing = signal(false);
  protected readonly progress = signal(0);
  private active?: AbortController;
  private readonly client = new WorkerClient<WorkbenchRequest, WorkbenchResult>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./json-yaml.worker', import.meta.url), { type: 'module' }),
    ),
  );

  constructor() {
    inject(ToolStateService).register({
      getState: () => {
        if (this.file()) throw new Error('File input cannot be shared');
        return { text: this.text(), ...this.options() };
      },
      setState: (value) => {
        if (!value || typeof value !== 'object') throw new TypeError('Invalid workbench state');
        const { text, format, operation, indent, path } = value as Record<string, unknown>;
        if (
          typeof text !== 'string' ||
          typeof path !== 'string' ||
          (format !== 'auto' && format !== 'json' && format !== 'yaml') ||
          !operations.some((id) => id === operation) ||
          (indent !== 2 && indent !== 4 && indent !== '\t')
        )
          throw new TypeError('Invalid workbench state');
        this.setText(text);
        this.options.set({
          format,
          operation: operation as WorkbenchOptions['operation'],
          indent,
          path,
        });
        if (text) void this.run();
      },
    });
    inject(DestroyRef).onDestroy(() => this.cancel());
    const pending = inject(PendingInputService).consume('json-yaml');
    if (pending !== undefined) {
      this.setText(pending);
      void this.run();
    }
  }

  protected setText(text: string): void {
    this.clearResult();
    this.file.set(undefined);
    this.text.set(text);
  }

  protected setFile(file: File): void {
    this.clearResult();
    this.text.set('');
    this.file.set(file);
    void this.run();
  }

  protected updateOptions(options: Partial<WorkbenchOptions>): void {
    this.clearResult();
    this.options.update((current) => ({ ...current, ...options }));
  }

  protected cancel(): void {
    this.active?.abort();
    this.client.terminate();
    this.active = undefined;
    this.processing.set(false);
  }

  private clearResult(): void {
    this.cancel();
    this.result.set(undefined);
  }

  protected async run(): Promise<void> {
    this.clearResult();
    const controller = new AbortController();
    this.active = controller;
    const input = this.file() ?? this.text();
    const options = this.options();
    this.progress.set(0);
    this.processing.set(true);
    try {
      const result = await runEngine(input, {
        inline: (input, context) => processInput({ input, options }, context),
        worker: { run: (input, settings) => this.client.run({ input, options }, settings) },
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) this.progress.set(progress);
        },
      });
      if (!controller.signal.aborted) this.result.set(result);
    } catch {
      if (!controller.signal.aborted) this.result.set({ kind: 'failed' });
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.processing.set(false);
      }
    }
  }
}
