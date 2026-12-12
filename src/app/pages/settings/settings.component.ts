import { Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageSelect } from '../../core/i18n/language-select.component';
import { ThemeSelect } from '../../core/theme/theme-select.component';

@Component({
  selector: 'app-settings',
  imports: [LanguageSelect, ThemeSelect, TranslocoPipe],
  template: `
    <h2>{{ 'shell.settings' | transloco }}</h2>
    <p><app-theme-select /></p>
    <p><app-language-select /></p>
    <h3>{{ 'settings.history' | transloco }}</h3>
    <p>{{ 'settings.historyPlaceholder' | transloco }}</p>
  `,
})
export class Settings {}
