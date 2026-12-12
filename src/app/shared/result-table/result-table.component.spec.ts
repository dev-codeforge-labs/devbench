import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, expect, it, vi } from 'vitest';
import en from '../../../i18n/en.json';
import { ResultTable } from './result-table.component';

beforeEach(() => {
  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: { en },
        translocoConfig: { availableLangs: ['en'] },
        preloadLangs: true,
      }),
    ],
  });
});

function setup(rows: number[]) {
  const fixture = TestBed.createComponent(ResultTable<number>);
  fixture.componentRef.setInput('label', 'Results');
  fixture.componentRef.setInput('columns', [
    { id: 'value', label: 'Value', value: (row: number) => row },
  ]);
  fixture.componentRef.setInput('rows', rows);
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement;
  const rendered = () => [...host.querySelectorAll('td')].map((cell) => cell.textContent?.trim());
  return { fixture, host, rendered };
}

it('sorts and filters rows', () => {
  const { fixture, host, rendered } = setup([21, 12, 2]);
  const sort = host.querySelector('th button') as HTMLButtonElement;
  sort.click();
  fixture.detectChanges();
  expect(rendered()).toEqual(['2', '12', '21']);
  expect(sort.parentElement?.getAttribute('aria-sort')).toBe('ascending');

  sort.click();
  const filter = host.querySelector('input')!;
  filter.value = '2';
  filter.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(rendered()).toEqual(['21', '12', '2']);

  filter.value = '12';
  filter.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(rendered()).toEqual(['12']);
});

it('renders a virtual range for more than 1,000 rows', async () => {
  const { fixture, host, rendered } = setup(Array.from({ length: 1001 }, (_, index) => index));
  const result = fixture.debugElement.query(By.directive(CdkVirtualScrollViewport));
  const viewport = result.injector.get(CdkVirtualScrollViewport);
  Object.defineProperty(result.nativeElement, 'clientHeight', { value: 400 });
  viewport.checkViewportSize();
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(viewport.getDataLength()).toBe(1001);
    expect(rendered()[0]).toBe('0');
    expect(rendered().length).toBeLessThan(1001);
    expect(host.querySelector('tbody tr')?.getAttribute('aria-rowindex')).toBe('2');
  });
});
