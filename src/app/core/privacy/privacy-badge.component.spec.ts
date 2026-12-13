import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it } from 'vitest';
import en from '../../../i18n/en.json';
import { PrivacyBadge } from './privacy-badge.component';
import { PrivacyMonitor } from './privacy-monitor.service';

it('turns red when any counter is above zero', () => {
  const violationCount = signal(0);
  const crossOriginCount = signal(0);
  TestBed.configureTestingModule({
    imports: [
      PrivacyBadge,
      TranslocoTestingModule.forRoot({
        langs: { en },
        translocoConfig: { defaultLang: 'en', availableLangs: ['en'] },
        preloadLangs: true,
      }),
    ],
    providers: [
      provideRouter([]),
      {
        provide: PrivacyMonitor,
        useValue: {
          violationCount,
          crossOriginCount,
          hasAlerts: computed(() => violationCount() > 0 || crossOriginCount() > 0),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(PrivacyBadge);
  fixture.detectChanges();
  const badge = (fixture.nativeElement as HTMLElement).querySelector('a')!;
  expect(badge.getAttribute('href')).toBe('/privacy');
  expect(badge.classList.contains('alert')).toBe(false);
  expect(badge.textContent).toContain(en.privacy.clear);

  violationCount.set(1);
  fixture.detectChanges();
  expect(badge.classList.contains('alert')).toBe(true);
  expect(badge.textContent).toContain(en.privacy.alert);
  expect(badge.title).toBe('CSP violations: 1 · Cross-origin resource entries: 0');

  violationCount.set(0);
  crossOriginCount.set(2);
  fixture.detectChanges();
  expect(badge.classList.contains('alert')).toBe(true);
  expect(badge.title).toBe('CSP violations: 0 · Cross-origin resource entries: 2');
});
