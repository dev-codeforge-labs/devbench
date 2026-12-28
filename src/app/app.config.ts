import {
  ApplicationConfig,
  inject,
  Injector,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideTransloco } from '@jsverse/transloco';
import { routes } from './app.routes';
import { BundledTranslationLoader } from './core/i18n/bundled-translation-loader';
import { languageNames } from './core/i18n/detect-language';
import { LocaleService } from './core/i18n/locale.service';
import { loadToolRegistry } from './core/registry/load-tool-registry';
import { trustedWorkerURL } from './core/worker/trusted-worker-url';

// Angular passes the script URL to register() unchanged. Keep the trusted object at runtime.
const serviceWorkerScript = isDevMode()
  ? 'ngsw-worker.js'
  : (trustedWorkerURL(new URL('ngsw-worker.js', document.baseURI)) as string);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(async () => {
      const injector = inject(Injector);
      await inject(LocaleService).initialize();
      // The registry validates the tool definitions in development.
      if (isDevMode()) await loadToolRegistry(injector);
    }),
    provideTransloco({
      config: {
        availableLangs: Object.keys(languageNames),
        defaultLang: 'en',
        reRenderOnLangChange: true,
        scopes: { keepCasing: true },
        prodMode: !isDevMode(),
      },
      loader: BundledTranslationLoader,
    }),
    provideRouter(routes, withHashLocation(), withComponentInputBinding()),
    provideServiceWorker(serviceWorkerScript, { enabled: !isDevMode() }),
  ],
};
