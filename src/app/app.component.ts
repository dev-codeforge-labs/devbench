import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { languageNames } from './core/i18n/detect-language';
import { LocaleService } from './core/i18n/locale.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TranslocoPipe],
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class App {
  protected readonly locale = inject(LocaleService);
  protected readonly languages = Object.entries(languageNames);
}
