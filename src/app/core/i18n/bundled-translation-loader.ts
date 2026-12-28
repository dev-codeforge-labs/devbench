import { inject, Injectable, Injector } from '@angular/core';
import type { TranslocoLoader } from '@jsverse/transloco';
import { loadToolRegistry } from '../registry/load-tool-registry';
import { isLanguage } from './detect-language';

@Injectable()
export class BundledTranslationLoader implements TranslocoLoader {
  private readonly injector = inject(Injector);

  async getTranslation(path: string) {
    if (isLanguage(path)) {
      return (await import(`../../../i18n/${path}.json`)).default;
    }

    const [scope, language, extra] = path.split('/');
    if (isLanguage(language) && extra === undefined) {
      const tool = (await loadToolRegistry(this.injector)).get(scope);
      if (tool) return tool.loadTranslations(language);
    }
    throw new Error(`Unknown translation path: ${path}`);
  }
}
