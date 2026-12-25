import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { createBundledWorker } from '../../core/worker/create-bundled-worker';
import { runEngine } from '../../core/worker/run-engine';
import { WorkerClient } from '../../core/worker/worker-client';
import { CodeEditor } from '../../shared/code-editor/code-editor.component';
import { DownloadButton } from '../../shared/download-button/download-button.component';
import { FileDrop } from '../../shared/file-drop/file-drop.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { decodeInput, type DecoderRequest, type DecoderResult } from './decoder-input';
import { decoderState } from './decoder-state';
import { codecIds, type CodecId } from './engine/codec';
import type { ChainOptions } from './engine/decode-chain';

@Component({
  selector: 'app-decoder',
  imports: [SendToMenu, ToolPage, CodeEditor, DownloadButton, FileDrop, RouterLink, TranslocoPipe],
  providers: [provideTranslocoScope('decoder')],
  templateUrl: './decoder.component.html',
  styles: `
    textarea {
      box-sizing: border-box;
      display: block;
      width: 100%;
      min-height: 7rem;
      font: inherit;
    }
    ol {
      padding-inline-start: 1.8rem;
    }
    li {
      margin-block-end: 1rem;
    }
    pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      margin: 0.4rem 0;
    }
    button,
    select {
      margin: 0.2rem;
      font: inherit;
    }
  `,
})
export class Decoder {
  protected readonly text = signal('');
  protected readonly useEditor = signal(false);
  protected readonly result = signal<DecoderResult>({ steps: [], text: '', clipped: false });
  protected readonly progress = signal(0);
  protected readonly processing = signal(false);
  protected readonly failed = signal(false);
  protected readonly ids = codecIds;
  protected readonly options = signal<ChainOptions>({});
  private input: string | File = '';
  private active?: AbortController;
  private readonly client = new WorkerClient<DecoderRequest, DecoderResult>(() =>
    createBundledWorker(
      (Worker) => new Worker(new URL('./decoder.worker', import.meta.url), { type: 'module' }),
    ),
  );

  constructor() {
    const pending = inject(PendingInputService).consume('decoder');
    inject(ToolStateService).register({
      getState: () => ({
        text: this.text(),
        useEditor: this.useEditor(),
        ...(Object.keys(this.options()).length ? { options: this.options() } : {}),
      }),
      setState: (value) => {
        const state = decoderState(value);
        this.useEditor.set(state.useEditor);
        this.process(state.text, state.options);
      },
    });
    inject(DestroyRef).onDestroy(() => this.cancel());
    if (pending !== undefined) this.process(pending);
  }

  protected process(input: string | File, options: ChainOptions = {}): void {
    this.input = input;
    this.text.set(typeof input === 'string' ? input : '');
    this.options.set(options);
    void this.run();
  }

  protected force(depth: number, id: string): void {
    const options = this.optionsThrough(depth);
    const codec = codecIds.find((item) => item === id);
    if (codec) options.forced = { ...options.forced, [depth]: codec };
    this.process(this.input, options);
  }
  protected skip(depth: number, id: CodecId): void {
    const options = this.optionsThrough(depth);
    options.skipped = {
      ...options.skipped,
      [depth]: [...(this.options().skipped?.[depth] ?? []), id],
    };
    this.process(this.input, options);
  }
  protected stop(depth: number): void {
    this.process(this.input, { ...this.optionsThrough(depth), maxDepth: depth });
  }
  protected reset(): void {
    this.process(this.input);
  }

  // Changing an earlier layer invalidates all choices downstream of it.
  private optionsThrough(depth: number): ChainOptions {
    const { forced, skipped } = this.options();
    return {
      forced: Object.fromEntries(Object.entries(forced ?? {}).filter(([i]) => Number(i) < depth)),
      skipped: Object.fromEntries(Object.entries(skipped ?? {}).filter(([i]) => Number(i) < depth)),
    };
  }
  protected cancel(): void {
    this.active?.abort();
    this.client.terminate();
    this.active = undefined;
    this.processing.set(false);
  }

  private async run(): Promise<void> {
    this.cancel();
    const controller = new AbortController();
    this.active = controller;
    const options = this.options();
    this.result.set({ steps: [], text: '', clipped: false });
    this.failed.set(false);
    this.progress.set(0);
    this.processing.set(true);
    try {
      const result = await runEngine(this.input, {
        inline: (input, context) => decodeInput({ input, options }, context),
        worker: { run: (input, settings) => this.client.run({ input, options }, settings) },
        signal: controller.signal,
        onProgress: (value) => {
          if (!controller.signal.aborted) this.progress.set(value);
        },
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
