import { afterNextRender, Component, DOCUMENT, inject, Injector, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageSelect } from './core/i18n/language-select.component';
import { PrivacyBadge } from './core/privacy/privacy-badge.component';
import { UpdateBanner } from './core/pwa/update-banner.component';
import { categories } from './core/registry/tool-definition';
import { ThemeSelect } from './core/theme/theme-select.component';

@Component({
  selector: 'app-root',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TranslocoPipe,
    LanguageSelect,
    ThemeSelect,
    UpdateBanner,
    PrivacyBadge,
  ],
  host: { '(document:keydown)': 'onPaletteShortcut($event)' },
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class App {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private paletteOpening = false;
  protected readonly navigationOpen = signal(true);
  protected readonly categories = categories;

  protected onPaletteShortcut(event: KeyboardEvent): void {
    if (
      event.key.toLowerCase() !== 'k' ||
      !(event.ctrlKey || event.metaKey) ||
      event.altKey ||
      event.shiftKey ||
      event.isComposing
    )
      return;

    event.preventDefault();
    if (!event.repeat) this.openPalette();
  }

  protected async openPalette(): Promise<void> {
    if (this.paletteOpening || this.document.querySelector('dialog:modal')) return;
    this.paletteOpening = true;
    const previousFocus = this.document.activeElement;
    try {
      const { openPalette } = await import('./core/palette/open-palette');
      openPalette(this.injector, previousFocus);
    } finally {
      this.paletteOpening = false;
    }
  }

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
