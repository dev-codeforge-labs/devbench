import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it, vi } from 'vitest';
import { loadFixture } from '../../../../test-support/fixtures';
import { emptyFilters, ThreadDumpSession } from './engine/session';
import en from './i18n/en.json';
import { LockGraph } from './lock-graph.component';

it('renders cycle edges with the deadlock class', async () => {
  const session = new ThreadDumpSession();
  await session.load([{ text: loadFixture('fixtures/threads/jdk21/deadlock-sync.jcmd.txt') }]);
  const result = session.query({
    kind: 'view',
    view: 'locks',
    capture: 0,
    offset: 0,
    filters: emptyFilters,
  });
  if (result.kind !== 'locks') throw new Error('Expected lock rows');

  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: { en: { 'thread-dump': en } },
        translocoConfig: { scopes: { keepCasing: true } },
        preloadLangs: true,
      }),
    ],
  });
  const fixture = TestBed.createComponent(LockGraph);
  fixture.componentRef.setInput('rows', result.rows);
  const focus = vi.fn();
  fixture.componentInstance.focusThread.subscribe(focus);
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement;
  expect(host.querySelectorAll('svg path.deadlock')).toHaveLength(4);
  expect(host.querySelectorAll('svg path:not(.deadlock)').length).toBeGreaterThan(0);
  const edge = host.querySelector('path.deadlock')!.closest('li')!;
  expect(
    [...edge.querySelectorAll('button')].map((button) => button.textContent?.trim()).sort(),
  ).toEqual(['deadlock-worker-1', 'deadlock-worker-2']);
  edge.querySelector('button')!.click();
  expect(focus).toHaveBeenCalledExactlyOnceWith(result.rows[0].waiter?.index);
});
