import { Component, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { CodeEditor } from '../../shared/code-editor/code-editor.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';

@Component({
  selector: 'app-echo',
  imports: [CodeEditor, ToolPage, TranslocoPipe],
  providers: [provideTranslocoScope('echo')],
  template: `
    <app-tool-page [title]="'echo.title' | transloco">
      <label tool-header>
        <input type="checkbox" #editorToggle (change)="useEditor.set(editorToggle.checked)" />
        {{ 'ui.useCodeEditor' | transloco }}
      </label>
      <div tool-input>
        @if (useEditor()) {
          <app-code-editor
            [label]="'echo.input' | transloco"
            [value]="text()"
            (valueChange)="text.set($event)"
          />
        } @else {
          <label for="echo-input">{{ 'echo.input' | transloco }}</label>
          <textarea
            id="echo-input"
            #input
            [value]="text()"
            (input)="text.set(input.value)"
          ></textarea>
        }
      </div>
      <div tool-output>
        <h3 id="echo-output">{{ 'echo.output' | transloco }}</h3>
        <output [attr.for]="useEditor() ? null : 'echo-input'" aria-labelledby="echo-output">{{
          text()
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
}
