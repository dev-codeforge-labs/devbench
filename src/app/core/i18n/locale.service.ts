import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { detectLanguage, isLanguage, type Lang } from './detect-language';

const storageKey = 'devbench.language';

@Injectable({ providedIn: 'root' })
export class LocaleService {
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private readonly browser = this.document.defaultView;
  private readonly activeLanguage = signal<Lang>('en');
  private latestRequest = 0;

  readonly language = this.activeLanguage.asReadonly();
  readonly intlLocale = this.language;

  initialize(): Promise<void> {
    let stored = null;
    try {
      stored = this.browser?.localStorage.getItem(storageKey) ?? null;
    } catch {
      // Storage may be unavailable in the browser's current context.
    }
    return this.activate(detectLanguage(this.browser?.navigator.languages ?? [], stored), false);
  }

  async setLanguage(language: string): Promise<void> {
    if (isLanguage(language)) {
      await this.activate(language, true);
    }
  }

  private async activate(language: Lang, persist: boolean): Promise<void> {
    const request = ++this.latestRequest;
    await firstValueFrom(this.transloco.load(language));
    if (request !== this.latestRequest) {
      return;
    }

    this.document.documentElement.lang = language;
    this.activeLanguage.set(language);
    this.transloco.setActiveLang(language);
    if (persist) {
      try {
        this.browser?.localStorage.setItem(storageKey, language);
      } catch {
        // The selected language remains active for the session.
      }
    }
  }
}
