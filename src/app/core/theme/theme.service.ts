import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';

export const themeModes = ['light', 'dark', 'system'] as const;
type ThemeMode = (typeof themeModes)[number];

// Keep the storage key and mode resolution in sync with public/theme-init.js.
const storageKey = 'devbench.theme';

function isThemeMode(value: string | null): value is ThemeMode {
  return themeModes.some((mode) => mode === value);
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly browser = this.document.defaultView;
  private readonly preference = this.browser?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly selected = signal<ThemeMode>('system');
  private readonly darkMode = signal(false);

  readonly mode = this.selected.asReadonly();
  readonly dark = this.darkMode.asReadonly();

  constructor() {
    try {
      const stored = this.browser?.localStorage.getItem(storageKey) ?? null;
      if (isThemeMode(stored)) {
        this.selected.set(stored);
      }
    } catch {
      // Storage may be unavailable in the browser's current context.
    }

    this.apply();
    this.preference?.addEventListener('change', this.apply);
    inject(DestroyRef).onDestroy(() => {
      this.preference?.removeEventListener('change', this.apply);
    });
  }

  setMode(mode: string): void {
    if (!isThemeMode(mode)) {
      return;
    }
    this.selected.set(mode);
    this.apply();
    try {
      this.browser?.localStorage.setItem(storageKey, mode);
    } catch {
      // The selected mode remains active for the session.
    }
  }

  private readonly apply = (): void => {
    const mode = this.selected();
    const dark = mode === 'dark' || (mode === 'system' && this.preference?.matches === true);
    this.darkMode.set(dark);
    this.document.documentElement.classList.toggle('dark', dark);
  };
}
