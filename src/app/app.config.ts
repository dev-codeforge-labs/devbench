import {
  ApplicationConfig,
  inject,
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
import { ToolRegistry } from './core/registry/tool-registry.service';
import { trustedWorkerURL } from './core/worker/trusted-worker-url';

// Angular passes the script URL to register() unchanged. Keep the trusted object at runtime.
const serviceWorkerScript = isDevMode()
  ? 'ngsw-worker.js'
  : (trustedWorkerURL(new URL('ngsw-worker.js', document.baseURI)) as string);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => {
      inject(ToolRegistry);
      return inject(LocaleService).initialize();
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
