import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { themeModes, ThemeService } from './theme.service';

@Component({
  selector: 'app-theme-select',
  imports: [TranslocoPipe],
  template: `
    <label>
      {{ 'theme.label' | transloco }}
      <select #selector (change)="theme.setMode(selector.value)">
        @for (mode of modes; track mode) {
          <option [value]="mode" [selected]="theme.mode() === mode">
            {{ 'theme.' + mode | transloco }}
          </option>
        }
      </select>
    </label>
  `,
})
export class ThemeSelect {
  protected readonly theme = inject(ThemeService);
  protected readonly modes = themeModes;
}
