import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { LockRow } from './engine/session';

@Component({
  selector: 'app-lock-graph',
  imports: [TranslocoPipe],
  template: `
    @if (rows().length) {
      <div class="layers headings" aria-hidden="true">
        <strong>{{ 'thread-dump.waiter' | transloco }}</strong>
        <strong>{{ 'thread-dump.lock' | transloco }}</strong>
        <strong>{{ 'thread-dump.owner' | transloco }}</strong>
      </div>
      <ul [attr.aria-label]="'thread-dump.locks' | transloco">
        @for (row of rows(); track $index) {
          <li class="layers">
            <svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
              @if (row.waiter) {
                <path [class.deadlock]="row.deadlock" d="M50 10H150 M104 6L110 10L104 14" />
              }
              @if (row.owner) {
                <path [class.deadlock]="row.deadlock" d="M250 10H150 M196 6L190 10L196 14" />
              }
            </svg>
            <div class="node">
              <span class="sr-only">{{ 'thread-dump.waiter' | transloco }} </span>
              @if (row.waiter?.index !== undefined) {
                <button type="button" (click)="focusThread.emit(row.waiter!.index!)">
                  {{ row.waiter!.name }}
                </button>
              } @else {
                {{ row.waiter?.name ?? '—' }}
              }
            </div>
            <div class="node">
              <span class="sr-only">{{ 'thread-dump.lock' | transloco }} </span>
              <code [title]="row.lock.className || row.lock.id">{{ row.lock.id }}</code>
              @if (row.deadlock) {
                <strong class="cycle">{{ 'thread-dump.deadlock' | transloco }}</strong>
              }
            </div>
            <div class="node">
              <span class="sr-only">{{ 'thread-dump.owner' | transloco }} </span>
              @if (row.owner?.index !== undefined) {
                <button type="button" (click)="focusThread.emit(row.owner!.index!)">
                  {{ row.owner!.name }}
                </button>
              } @else {
                {{ row.owner?.name ?? '—' }}
              }
            </div>
          </li>
        }
      </ul>
    } @else {
      <p>{{ 'thread-dump.noLocks' | transloco }}</p>
    }
  `,
  styles: `
    .layers {
      position: relative;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6%;
      text-align: center;
    }
    ul {
      list-style: none;
      padding: 0;
      margin: 0.4rem 0;
    }
    li {
      align-items: center;
      margin-block: 0.6rem;
    }
    svg {
      position: absolute;
      width: 100%;
      height: 1.25rem;
      pointer-events: none;
    }
    path {
      stroke: var(--mat-sys-outline);
      stroke-width: 1.5;
      fill: none;
      vector-effect: non-scaling-stroke;
    }
    .deadlock {
      stroke: var(--mat-sys-error);
      stroke-width: 2.5;
    }
    .node {
      position: relative;
      padding: 0.3rem;
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 0.25rem;
      overflow-wrap: anywhere;
    }
    .cycle {
      display: block;
      color: var(--mat-sys-error);
    }
    button {
      font: inherit;
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  `,
})
export class LockGraph {
  readonly rows = input.required<LockRow[]>();
  readonly focusThread = output<number>();
}
