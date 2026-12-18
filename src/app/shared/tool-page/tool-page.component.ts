import { Component, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ToolStateService } from '../../core/state/tool-state.service';
import { ShareDialog } from '../dialogs/share-dialog';

@Component({
  selector: 'app-tool-page',
  imports: [ShareDialog, TranslocoPipe],
  template: `
    <header>
      <h2>{{ title() }}</h2>
      <ng-content select="[tool-header]" />
      <div class="actions">
        <ng-content select="[tool-actions]" />
        @if (state?.registered()) {
          <app-share-dialog />
        }
      </div>
      @if (state?.restorationFailed()) {
        <p role="alert">{{ 'share.restoreFailed' | transloco }}</p>
      }
    </header>
    <div class="panes" [class.stacked]="stacked()">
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
    .panes.stacked { grid-template-columns: minmax(0, 1fr); }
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
  protected readonly state = inject(ToolStateService, { optional: true });
  readonly title = input.required<string>();
  readonly inputLabel = input('');
  readonly outputLabel = input('');
  readonly stacked = input(false);
  readonly hasOptions = input(false);
}
