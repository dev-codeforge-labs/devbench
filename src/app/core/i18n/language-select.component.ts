import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { languageNames } from './detect-language';
import { LocaleService } from './locale.service';

@Component({
  selector: 'app-language-select',
  imports: [TranslocoPipe],
  template: `
    <label>
      {{ 'language' | transloco }}
      <select #selector (change)="locale.setLanguage(selector.value)">
        @for (option of languages; track option[0]) {
          <option
            [value]="option[0]"
            [attr.lang]="option[0]"
            [selected]="locale.language() === option[0]"
          >
            {{ option[1] }}
          </option>
        }
      </select>
    </label>
  `,
})
export class LanguageSelect {
  protected readonly locale = inject(LocaleService);
  protected readonly languages = Object.entries(languageNames);
}
