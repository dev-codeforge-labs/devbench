import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it, vi } from 'vitest';
import { loadFixture } from '../../../../test-support/fixtures';
import { emptyFilters, ThreadDumpSession, type ThreadFilters } from './engine/session';
import en from './i18n/en.json';
import { ThreadTable } from './thread-table.component';

it('filters by state and pool', async () => {
  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: { en: { 'thread-dump': en } },
        translocoConfig: { scopes: { keepCasing: true } },
        preloadLangs: true,
      }),
    ],
  });
  const fixture = TestBed.createComponent(ThreadTable);
  const host: HTMLElement = fixture.nativeElement;
  const session = new ThreadDumpSession();
  await session.load([{ text: loadFixture('fixtures/threads/jdk25/virtual-threads.jstack.txt') }]);

  const update = (filters: ThreadFilters) => {
    fixture.componentRef.setInput('filters', filters);
    const result = session.query({
      kind: 'view',
      view: 'threads',
      capture: 0,
      offset: 0,
      filters,
    });
    fixture.componentRef.setInput('data', result);
    fixture.detectChanges();
  };
  fixture.componentInstance.filterChange.subscribe(update);
  update(emptyFilters);

  const [state, pool] = host.querySelectorAll('select');
  state.value = 'WAITING';
  state.dispatchEvent(new Event('change'));
  const cells = () =>
    [...host.querySelectorAll('[role="cell"]')].map((cell) => cell.textContent?.trim());
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(cells()).toContain('Finalizer');
    expect(cells()).not.toContain('RUNNABLE');
  });

  pool.value = 'ForkJoinPool-1';
  pool.dispatchEvent(new Event('change'));
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(cells()).toContain('ForkJoinPool-1-worker-1');
    expect(cells()).not.toContain('Finalizer');
    expect(cells()).not.toContain('ForkJoinPool-1-worker-2');
  });
});
