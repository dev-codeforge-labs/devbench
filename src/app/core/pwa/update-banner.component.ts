import { Component, DOCUMENT, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, map } from 'rxjs';

@Component({
  selector: 'app-update-banner',
  imports: [TranslocoPipe],
  template: `
    <div [class.update]="updateReady()">
      <span aria-live="polite" aria-atomic="true">
        @if (updateReady()) {
          {{ 'update.available' | transloco }}
        }
      </span>
      @if (updateReady()) {
        <button type="button" (click)="reload()">{{ 'update.reload' | transloco }}</button>
      }
    </div>
  `,
  styles: `
    .update {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
    }
  `,
})
export class UpdateBanner {
  private readonly document = inject(DOCUMENT);
  protected readonly updateReady = toSignal(
    inject(SwUpdate).versionUpdates.pipe(
      filter((event) => event.type === 'VERSION_READY'),
      map(() => true),
    ),
    { initialValue: false },
  );

  protected reload(): void {
    this.document.defaultView?.location.reload();
  }
}
