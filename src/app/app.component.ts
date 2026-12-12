import { afterNextRender, Component, inject, Injector, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageSelect } from './core/i18n/language-select.component';
import { categories } from './core/registry/tool-definition';
import { ThemeSelect } from './core/theme/theme-select.component';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslocoPipe, LanguageSelect, ThemeSelect],
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class App {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  protected readonly navigationOpen = signal(true);
  protected readonly categories = categories;

  protected async focusSearch(content: HTMLElement): Promise<void> {
    await this.router.navigate(['/']);
    const search = content.querySelector<HTMLElement>('#catalogue-search');
    if (search) {
      search.focus();
    } else {
      afterNextRender(() => content.querySelector<HTMLElement>('#catalogue-search')?.focus(), {
        injector: this.injector,
      });
    }
  }
}
