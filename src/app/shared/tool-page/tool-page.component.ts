import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-tool-page',
  imports: [TranslocoPipe],
  template: `
    <header>
      <h2>{{ title() }}</h2>
      <ng-content select="[tool-header]" />
      <div class="actions"><ng-content select="[tool-actions]" /></div>
    </header>
    <div class="panes">
      <section [attr.aria-label]="inputLabel() || null">
        <ng-content select="[tool-input]" />
      </section>
      <section [attr.aria-label]="outputLabel() || null">
        <ng-content select="[tool-output]" />
      </section>
    </div>
    @if (hasOptions()) {
      <fieldset>
        <legend>{{ 'ui.options' | transloco }}</legend>
        <ng-content select="[tool-options]" />
      </fieldset>
    }
  `,
  styles: `
    .actions {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .panes {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }
    fieldset {
      margin: 1rem 0;
      border: 1px solid var(--mat-sys-outline);
      border-radius: 0.375rem;
    }
    @media (max-width: 62rem) {
      .panes {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ToolPage {
  readonly title = input.required<string>();
  readonly inputLabel = input('');
  readonly outputLabel = input('');
  readonly hasOptions = input(false);
}
