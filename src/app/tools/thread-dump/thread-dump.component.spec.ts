import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it } from 'vitest';
import { loadFixture } from '../../../../test-support/fixtures';
import { ToolStateService } from '../../core/state/tool-state.service';
import en from '../../../i18n/en.json';
import messages from './i18n/en.json';
import { ThreadDumpAnalyzer } from './thread-dump.component';

it('shows deadlock warning for the deadlock fixture', async () => {
  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: { en, 'thread-dump/en': messages },
        translocoConfig: { availableLangs: ['en'], scopes: { keepCasing: true } },
        preloadLangs: true,
      }),
    ],
    providers: [
      {
        provide: ToolStateService,
        useValue: { register: () => {}, registered: () => false, restorationFailed: () => false },
      },
    ],
  });
  const fixture = TestBed.createComponent(ThreadDumpAnalyzer);
  await fixture.whenStable();
  const host: HTMLElement = fixture.nativeElement;
  const textarea = host.querySelector('textarea')!;
  textarea.value = loadFixture('fixtures/threads/jdk21/deadlock-sync.jcmd.txt');
  textarea.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  [...host.querySelectorAll('button')]
    .find((button) => button.textContent?.trim() === messages.analyze)!
    .click();
  await fixture.whenStable();
  expect(host.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Deadlocks found (1)');
});
