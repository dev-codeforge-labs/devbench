import { Component, signal } from '@angular/core';
import labels from './i18n/en.json';

@Component({
  selector: 'app-echo',
  template: `
    <h2>{{ labels.title }}</h2>
    <label for="echo-input">{{ labels.input }}</label>
    <textarea id="echo-input" #input (input)="text.set(input.value)"></textarea>
    <h3 id="echo-output">{{ labels.output }}</h3>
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
  protected readonly labels = labels;
  protected readonly text = signal('');
}
