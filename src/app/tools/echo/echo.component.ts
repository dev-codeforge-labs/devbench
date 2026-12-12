import { Component, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-echo',
  imports: [TranslocoPipe],
  providers: [provideTranslocoScope('echo')],
  template: `
    <h2>{{ 'echo.title' | transloco }}</h2>
    <label for="echo-input">{{ 'echo.input' | transloco }}</label>
    <textarea id="echo-input" #input (input)="text.set(input.value)"></textarea>
    <h3 id="echo-output">{{ 'echo.output' | transloco }}</h3>
    <output for="echo-input" aria-labelledby="echo-output">{{ text() }}</output>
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
}
