import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { LocaleService } from '../i18n/locale.service';
import { languageNames } from '../i18n/detect-language';
import { themeModes, ThemeService } from '../theme/theme.service';

export interface PaletteAction {
  readonly id: string;
  readonly titleKey: string;
  readonly name?: string;
  readonly keywords?: readonly string[];
  readonly run: () => void | Promise<unknown>;
}

@Injectable({ providedIn: 'root' })
export class PaletteActions {
  private readonly router = inject(Router);
  private readonly locale = inject(LocaleService);
  private readonly theme = inject(ThemeService);

  readonly entries: readonly PaletteAction[] = [
    { id: 'home', titleKey: 'palette.home', run: () => this.router.navigate(['/']) },
    {
      id: 'settings',
      titleKey: 'shell.settings',
      run: () => this.router.navigate(['/settings']),
    },
    {
      id: 'privacy',
      titleKey: 'palette.privacy',
      run: () => this.router.navigate(['/privacy']),
    },
    ...themeModes.map((mode) => ({
      id: 'theme-' + mode,
      titleKey: 'theme.' + mode,
      keywords: ['theme.label', 'palette.changeTheme'],
      run: () => this.theme.setMode(mode),
    })),
    ...Object.entries(languageNames).map(([code, name]) => ({
      id: 'language-' + code,
      titleKey: 'palette.changeLanguage',
      name,
      keywords: ['language'],
      run: () => this.locale.setLanguage(code),
    })),
  ];
}
