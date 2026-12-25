import { inject, resource } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { LocaleService } from '../i18n/locale.service';

export function chainTitles(ids: () => readonly string[]) {
  const locale = inject(LocaleService);
  const transloco = inject(TranslocoService);
  return resource({
    defaultValue: new Map<string, string>(),
    params: () => ({ ids: ids(), language: locale.language() }),
    loader: async ({ params: { ids, language } }) =>
      new Map(
        await Promise.all(
          ids.map(async (id) => {
            try {
              const title = await firstValueFrom(
                transloco.selectTranslate<string>('title', {}, `${id}/${language}`),
              );
              return [id, title] as const;
            } catch {
              return [id, id] as const;
            }
          }),
        ),
      ),
  });
}
