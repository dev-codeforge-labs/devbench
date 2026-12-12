import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it } from 'vitest';
import en from '../../../i18n/en.json';
import { LineChart } from './line-chart.component';

it('renders accessible title and fallback table', () => {
  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: { en },
        translocoConfig: { availableLangs: ['en'] },
        preloadLangs: true,
      }),
    ],
  });
  const fixture = TestBed.createComponent(LineChart);
  fixture.componentRef.setInput('title', 'Duration');
  fixture.componentRef.setInput('data', [
    { label: 'First', value: 4 },
    { label: 'Second', value: -2 },
  ]);
  fixture.detectChanges();

  const host: HTMLElement = fixture.nativeElement;
  const svg = host.querySelector('svg[role="img"]');
  expect(svg?.getAttribute('aria-label')).toBe('Duration');
  expect(svg?.querySelector('title')?.textContent).toBe('Duration');
  expect(svg?.querySelector('polyline')?.getAttribute('points')).toContain('16,12');

  const details = host.querySelector('details')!;
  expect(details.querySelector('summary')?.textContent?.trim()).toBe('View chart data');
  details.querySelector('summary')!.click();
  expect(details.open).toBe(true);
  expect(details.querySelector('caption')?.textContent?.trim()).toBe('Duration');
  expect([...details.querySelectorAll('tbody td')].map((cell) => cell.textContent)).toEqual([
    '4',
    '-2',
  ]);
});
