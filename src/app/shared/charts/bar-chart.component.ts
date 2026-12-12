import { Component, input } from '@angular/core';
import { Chart, type ChartDatum } from './chart.component';

@Component({
  selector: 'app-bar-chart',
  imports: [Chart],
  template: `
    <app-chart
      kind="bar"
      [title]="title()"
      [data]="data()"
      [labelHeading]="labelHeading()"
      [valueHeading]="valueHeading()"
    />
  `,
})
export class BarChart {
  readonly title = input.required<string>();
  readonly data = input.required<readonly ChartDatum[]>();
  readonly labelHeading = input('');
  readonly valueHeading = input('');
}
