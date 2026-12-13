import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject } from 'rxjs';
import { expect, it, vi } from 'vitest';
import en from '../../../i18n/en.json';
import { UpdateBanner } from './update-banner.component';

it('shows on VERSION_READY and reloads on click', () => {
  const versions = new Subject<VersionEvent>();
  const reload = vi.fn();
  TestBed.configureTestingModule({
    imports: [
      UpdateBanner,
      TranslocoTestingModule.forRoot({
        langs: { en },
        translocoConfig: { defaultLang: 'en', availableLangs: ['en'] },
        preloadLangs: true,
      }),
    ],
    providers: [{ provide: SwUpdate, useValue: { versionUpdates: versions } }],
  }).overrideComponent(UpdateBanner, {
    add: {
      providers: [{ provide: DOCUMENT, useValue: { defaultView: { location: { reload } } } }],
    },
  });

  const fixture = TestBed.createComponent(UpdateBanner);
  const banner = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  expect(banner.querySelector('button')).toBeNull();

  const latestVersion = { hash: 'new-version' };
  versions.next({ type: 'VERSION_DETECTED', version: latestVersion });
  fixture.detectChanges();
  expect(banner.querySelector('button')).toBeNull();

  versions.next({ type: 'VERSION_READY', currentVersion: { hash: 'current' }, latestVersion });
  fixture.detectChanges();
  expect(banner.querySelector('[aria-live="polite"]')?.textContent).toContain(en.update.available);
  const button = banner.querySelector('button');
  expect(button?.textContent).toContain('Reload to update');
  expect(reload).not.toHaveBeenCalled();
  button?.click();
  expect(reload).toHaveBeenCalledOnce();
});
