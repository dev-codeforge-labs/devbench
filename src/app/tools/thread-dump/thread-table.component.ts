import {
  Component,
  computed,
  effect,
  ElementRef,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { ThreadFilters, ViewResult } from './engine/session';

@Component({
  selector: 'app-thread-table',
  imports: [TranslocoPipe],
  templateUrl: './thread-table.component.html',
  styles: `
    .filters {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
      margin-block: 0.75rem;
    }
    label {
      display: grid;
      gap: 0.25rem;
    }
    input,
    select,
    button {
      font: inherit;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr);
      gap: 0.5rem;
      align-items: center;
      padding-inline: 0.5rem;
    }
    .entry {
      height: 44px;
      box-sizing: border-box;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .entry > * {
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .heading {
      padding-block: 0.35rem;
      font-weight: 600;
    }
    .name {
      text-align: start;
      max-width: 100%;
    }
    .viewport {
      max-height: 264px;
      overflow-y: auto;
      overflow-anchor: none;
    }
  `,
})
export class ThreadTable {
  readonly data = input<Extract<ViewResult, { kind: 'threads' }>>();
  readonly filters = input.required<ThreadFilters>();
  readonly selected = input<number>();
  readonly offset = input(0);
  readonly filterChange = output<ThreadFilters>();
  readonly focusThread = output<number>();

  protected readonly rowHeight = 44;
  protected readonly first = linkedSignal({
    source: () => ({ offset: this.offset(), filters: this.filters() }),
    computation: () => 0,
  });
  protected readonly visible = computed(
    () => this.data()?.rows.slice(this.first(), this.first() + 16) ?? [],
  );

  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');

  constructor() {
    effect(() => {
      this.offset();
      this.filters();
      const viewport = this.viewport()?.nativeElement;
      if (viewport) viewport.scrollTop = 0;
    });
  }

  protected scroll(event: Event): void {
    const viewport = event.target as HTMLElement;
    this.first.set(Math.max(0, Math.floor(viewport.scrollTop / this.rowHeight) - 4));
  }

  protected filter(field: keyof ThreadFilters, event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    this.filterChange.emit({ ...this.filters(), [field]: target.value });
  }
}
