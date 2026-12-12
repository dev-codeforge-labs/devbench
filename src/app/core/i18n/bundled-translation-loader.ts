import { inject, Injectable } from '@angular/core';
import type { TranslocoLoader } from '@jsverse/transloco';
import { ToolRegistry } from '../registry/tool-registry.service';
import { isLanguage } from './detect-language';

@Injectable()
export class BundledTranslationLoader implements TranslocoLoader {
  private readonly registry = inject(ToolRegistry);

  async getTranslation(path: string) {
    if (isLanguage(path)) {
      return (await import(`../../../i18n/${path}.json`)).default;
    }

    const [scope, language, extra] = path.split('/');
    const tool = this.registry.get(scope);
    if (tool && isLanguage(language) && extra === undefined) {
      return tool.loadTranslations(language);
    }
    throw new Error(`Unknown translation path: ${path}`);
  }
}
