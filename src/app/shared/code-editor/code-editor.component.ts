import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ThemeService } from '../../core/theme/theme.service';
import type { CodeEditorLanguage, EditorOptions } from './editor-view';

@Component({
  selector: 'app-code-editor',
  imports: [TranslocoPipe],
  template: `
    <div #host></div>
    @if (!ready()) {
      <textarea
        [attr.aria-label]="label()"
        [value]="value()"
        [readOnly]="readOnly()"
        [wrap]="lineWrapping() ? 'soft' : 'off'"
        (input)="changeFallback($event)"
      ></textarea>
    }
    @if (loadFailed()) {
      <p role="status">{{ 'ui.editorUnavailable' | transloco }}</p>
    }
  `,
  styles: `
    :host,
    textarea {
      display: block;
    }
    textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 7rem;
      font-family: monospace;
    }
  `,
})
export class CodeEditor {
  readonly value = input('');
  readonly valueChange = output<string>();
  readonly label = input.required<string>();
  readonly language = input<CodeEditorLanguage>('text');
  readonly readOnly = input(false);
  readonly lineWrapping = input(true);

  protected readonly ready = signal(false);
  protected readonly loadFailed = signal(false);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly injector = inject(Injector);
  private readonly theme = inject(ThemeService);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      let createEditor: typeof import('./editor-view').createEditor;
      try {
        ({ createEditor } = await import('./editor-view'));
      } catch {
        if (!destroyRef.destroyed) this.loadFailed.set(true);
        return;
      }
      if (destroyRef.destroyed) return;

      const host = this.host().nativeElement;
      const fallbackFocused = host.nextElementSibling === host.ownerDocument.activeElement;
      const editor = createEditor(host, this.options(), (value) => this.valueChange.emit(value));
      effect(() => editor.update(this.options()), { injector: this.injector });
      destroyRef.onDestroy(() => editor.destroy());
      this.ready.set(true);
      if (fallbackFocused) editor.focus();
    });
  }

  protected changeFallback(event: Event): void {
    this.valueChange.emit((event.target as HTMLTextAreaElement).value);
  }

  private options(): EditorOptions {
    return {
      value: this.value(),
      label: this.label(),
      language: this.language(),
      readOnly: this.readOnly(),
      lineWrapping: this.lineWrapping(),
      dark: this.theme.dark(),
    };
  }
}
