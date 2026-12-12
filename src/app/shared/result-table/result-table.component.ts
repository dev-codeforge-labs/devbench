import { NgTemplateOutlet } from '@angular/common';
import { ScrollingModule, CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { CdkTableModule } from '@angular/cdk/table';
import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocaleService } from '../../core/i18n/locale.service';

type CellValue = string | number;

export interface ResultColumn<Row> {
  id: string;
  label: string;
  value: (row: Row) => CellValue;
}

@Component({
  selector: 'app-result-table',
  imports: [CdkTableModule, NgTemplateOutlet, ScrollingModule, TranslocoPipe],
  templateUrl: './result-table.component.html',
  styleUrl: './result-table.component.scss',
})
export class ResultTable<Row> {
  readonly label = input.required<string>();
  readonly columns = input.required<readonly ResultColumn<Row>[]>();
  readonly rows = input.required<readonly Row[]>();

  protected readonly rowHeight = 40;
  protected readonly columnIds = computed(() => this.columns().map(({ id }) => id));
  protected readonly query = signal('');
  protected readonly sort = signal<{ id: string; direction: 'ascending' | 'descending' } | null>(
    null,
  );
  protected readonly virtual = computed(() => this.rows().length > 1000);

  private readonly viewport = viewChild(CdkVirtualScrollViewport);
  private readonly locale = inject(LocaleService);
  private readonly collator = computed(
    () => new Intl.Collator(this.locale.language(), { numeric: true }),
  );

  protected readonly visibleRows = computed(() => {
    const columns = this.columns();
    const locale = this.locale.language();
    const query = this.query().trim().toLocaleLowerCase(locale);
    const rows = this.rows();
    const matches = query
      ? rows.filter((row) =>
          columns.some(({ value }) => String(value(row)).toLocaleLowerCase(locale).includes(query)),
        )
      : rows;

    const sort = this.sort();
    const column = columns.find(({ id }) => id === sort?.id);
    if (!sort || !column) return matches;

    const sign = sort.direction === 'ascending' ? 1 : -1;
    const collator = this.collator();
    return [...matches].sort((left, right) => {
      const a = column.value(left);
      const b = column.value(right);
      const order =
        typeof a === 'number' && typeof b === 'number'
          ? a - b
          : collator.compare(String(a), String(b));
      return sign * order;
    });
  });

  protected filter(query: string): void {
    this.query.set(query);
    this.viewport()?.scrollToOffset(0);
  }

  protected sortBy(id: string): void {
    this.sort.update((previous) => ({
      id,
      direction:
        previous?.id === id && previous.direction === 'ascending' ? 'descending' : 'ascending',
    }));
    this.viewport()?.scrollToOffset(0);
  }
}
