import { Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

export interface ChartDatum {
  label: string;
  value: number;
}

const plot = { left: 16, right: 304, top: 12, bottom: 148 };
const width = plot.right - plot.left;

@Component({
  selector: 'app-chart',
  imports: [TranslocoPipe],
  template: `
    <figure>
      <svg viewBox="0 0 320 160" role="img" [attr.aria-label]="title()">
        <title>{{ title() }}</title>
        @let chart = geometry();
        <line
          [attr.x1]="left"
          [attr.x2]="right"
          [attr.y1]="chart.baseline"
          [attr.y2]="chart.baseline"
          stroke="var(--mat-sys-outline)"
        />
        @if (kind() === 'line') {
          <polyline [attr.points]="chart.line" fill="none" stroke="currentColor" stroke-width="2" />
          @for (point of chart.points; track $index) {
            <circle [attr.cx]="point.x" [attr.cy]="point.y" r="2" fill="currentColor" />
          }
        } @else {
          @for (point of chart.points; track $index) {
            <rect
              [attr.x]="point.x - chart.barWidth / 2"
              [attr.y]="point.top"
              [attr.width]="chart.barWidth"
              [attr.height]="point.height"
              fill="currentColor"
            />
          }
        }
      </svg>
      <details>
        <summary>{{ 'ui.chartData' | transloco }}</summary>
        <table>
          <caption>
            {{
              title()
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ labelHeading() || ('ui.chartLabel' | transloco) }}</th>
              <th scope="col">{{ valueHeading() || ('ui.chartValue' | transloco) }}</th>
            </tr>
          </thead>
          <tbody>
            @for (datum of data(); track $index) {
              <tr>
                <th scope="row">{{ datum.label }}</th>
                <td>{{ datum.value }}</td>
              </tr>
            }
          </tbody>
        </table>
      </details>
    </figure>
  `,
  styles: `
    figure {
      margin: 0;
    }
    svg {
      display: block;
      width: 100%;
      max-height: 20rem;
      color: var(--mat-sys-primary);
    }
    summary {
      cursor: pointer;
    }
    caption {
      font-weight: 600;
    }
    th,
    td {
      text-align: start;
      padding: 0.25rem 0.5rem;
    }
  `,
})
export class Chart {
  readonly title = input.required<string>();
  readonly data = input.required<readonly ChartDatum[]>();
  readonly kind = input.required<'line' | 'bar'>();
  readonly labelHeading = input('');
  readonly valueHeading = input('');

  protected readonly left = plot.left;
  protected readonly right = plot.right;
  protected readonly geometry = computed(() => {
    const data = this.data().filter(({ value }) => Number.isFinite(value));
    let min = 0;
    let max = 0;
    for (const { value } of data) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    // Normalize before subtraction so a range spanning large magnitudes stays finite.
    const scale = Math.max(-min, max, Number.MIN_VALUE);
    const lower = min / scale;
    const span = max / scale - lower || 1;
    const yFor = (value: number) =>
      plot.bottom - ((value / scale - lower) / span) * (plot.bottom - plot.top);
    const baseline = yFor(0);
    const slot = width / Math.max(data.length, 1);
    const points = data.map(({ value }, index) => {
      const fraction =
        this.kind() === 'bar' || data.length === 1
          ? (index + 0.5) / data.length
          : index / (data.length - 1);
      const y = yFor(value);
      return {
        x: plot.left + fraction * width,
        y,
        top: Math.min(y, baseline),
        height: Math.abs(y - baseline),
      };
    });
    return {
      points,
      baseline,
      barWidth: slot * 0.72,
      line: points.map(({ x, y }) => x + ',' + y).join(' '),
    };
  });
}
