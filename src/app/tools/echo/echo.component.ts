import { Component, DestroyRef, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { echoInput, type EchoResult } from './echo-input';
import { CodeEditor } from '../../shared/code-editor/code-editor.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';

@Component({
  selector: 'app-echo',
  imports: [CodeEditor, FileDrop, ToolPage, TranslocoPipe],
  providers: [provideTranslocoScope('echo')],
  template: `
    <app-tool-page [title]="'echo.title' | transloco">
      <label tool-header>
        <input
          type="checkbox"
          #editorToggle
          [checked]="useEditor()"
          (change)="useEditor.set(editorToggle.checked)"
        />
        {{ 'ui.useCodeEditor' | transloco }}
      </label>
      <div tool-input>
        @if (useEditor()) {
          <app-code-editor
            [label]="'echo.input' | transloco"
            [value]="text()"
            (valueChange)="process($event)"
          />
        } @else {
          <label for="echo-input">{{ 'echo.input' | transloco }}</label>
          <textarea
            id="echo-input"
            #input
            [value]="text()"
            (input)="process(input.value)"
          ></textarea>
        }
        <app-file-drop (fileSelected)="process($event)" />
      </div>
      <div tool-output>
        <h3 id="echo-output">{{ 'echo.output' | transloco }}</h3>
        @if (processing()) {
          <progress
            [value]="progress()"
            max="1"
            [attr.aria-label]="'echo.progress' | transloco"
          ></progress>
          <button type="button" (click)="cancel()">{{ 'echo.cancel' | transloco }}</button>
        }
        @if (failed()) {
          <p role="alert">{{ 'echo.failed' | transloco }}</p>
        }
        @if (result().clipped) {
          <p>{{ 'echo.fileTail' | transloco }}</p>
        }
        <output [attr.for]="useEditor() ? null : 'echo-input'" aria-labelledby="echo-output">{{
          result().text
        }}</output>
      </div>
    </app-tool-page>
  `,
  styles: `
    textarea,
    output {
      display: block;
      box-sizing: border-box;
      width: 100%;
    }
    textarea {
      min-height: 7rem;
      font: inherit;
    }
    output {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
  `,
})
export class Echo {
  protected readonly text = signal('');
  protected readonly useEditor = signal(false);
  protected readonly result = signal<EchoResult>({ text: '', clipped: false });
  protected readonly progress = signal(0);
  protected readonly processing = signal(false);
  protected readonly failed = signal(false);
  private readonly client = new WorkerClient<string | File, EchoResult>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./echo.worker', import.meta.url), { type: 'module' }),
    ),
  );
  private active?: AbortController;

  constructor() {
    const pendingInput = inject(PendingInputService).consume('echo');
    inject(ToolStateService).register({
      getState: () => ({ text: this.text(), useEditor: this.useEditor() }),
      setState: (state) => {
        if (
          typeof state !== 'object' ||
          state === null ||
          !('text' in state) ||
          typeof state.text !== 'string' ||
          !('useEditor' in state) ||
          typeof state.useEditor !== 'boolean'
        ) {
          throw new TypeError('Invalid Echo state');
        }
        this.useEditor.set(state.useEditor);
        void this.process(state.text);
      },
    });
    inject(DestroyRef).onDestroy(() => {
      this.cancel();
      this.client.terminate();
    });
    if (pendingInput !== undefined) void this.process(pendingInput);
  }

  protected cancel(): void {
    this.active?.abort();
    this.active = undefined;
    this.processing.set(false);
  }

  protected async process(input: string | File): Promise<void> {
    this.cancel();
    const controller = new AbortController();
    this.active = controller;
    this.text.set(typeof input === 'string' ? input : '');
    this.result.set({ text: '', clipped: false });
    this.failed.set(false);
    this.progress.set(0);
    this.processing.set(true);
    try {
      const result = await runEngine(input, {
        inline: echoInput,
        worker: this.client,
        signal: controller.signal,
        onProgress: (value) => this.progress.set(value),
      });
      if (!controller.signal.aborted) this.result.set(result);
    } catch {
      if (!controller.signal.aborted) this.failed.set(true);
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.processing.set(false);
      }
    }
  }
}
