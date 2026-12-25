import { Component, computed, inject, input, signal } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import type { PayloadKind } from '../registry/tool-definition';
import { ChainService } from './chain.service';
import { chainTitles } from './chain-titles';

@Component({
  selector: 'app-send-to-menu',
  imports: [MatMenuModule, TranslocoPipe],
  template: `
    @if (value() && targets().length) {
      <button
        type="button"
        [matMenuTriggerFor]="menu"
        [disabled]="chain.busy()"
        (menuOpened)="opened.set(true)"
      >
        {{ 'chain.sendTo' | transloco }}
      </button>
      <mat-menu #menu="matMenu">
        <ng-template matMenuContent>
          @for (tool of targets(); track tool.id) {
            <button type="button" mat-menu-item (click)="send(tool.id)">
              {{ titles.value().get(tool.id) ?? tool.id }}
            </button>
          }
          @if (canCompare()) {
            <button type="button" mat-menu-item (click)="send('diff', true)">
              {{ (chain.comparisonReady() ? 'chain.finishCompare' : 'chain.compare') | transloco }}
            </button>
            @if (chain.comparisonReady()) {
              <button type="button" mat-menu-item (click)="chain.clearComparison()">
                {{ 'chain.cancelCompare' | transloco }}
              </button>
            }
          }
        </ng-template>
      </mat-menu>
      @if (staged() && chain.comparisonReady()) {
        <span role="status">{{ 'chain.firstSaved' | transloco }}</span>
      }
      @if (failed()) {
        <span role="alert">{{ 'chain.failed' | transloco }}</span>
      }
    }
  `,
})
export class SendToMenu {
  readonly value = input.required<string | Blob | undefined>();
  readonly kind = input<PayloadKind>('text');
  protected readonly chain = inject(ChainService);
  private readonly source = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  protected readonly opened = signal(false);
  protected readonly failed = signal(false);
  protected readonly staged = signal(false);
  protected readonly targets = computed(() => this.chain.targets(this.source, this.kind()));
  protected readonly canCompare = computed(() => this.targets().some((tool) => tool.id === 'diff'));
  protected readonly titles = chainTitles(() =>
    this.opened() ? this.targets().map((tool) => tool.id) : [],
  );

  protected async send(target: string, compare = false): Promise<void> {
    const value = this.value();
    if (!value) return;
    this.failed.set(false);
    const first = compare && !this.chain.comparisonReady();
    const success = await (compare
      ? this.chain.compare(this.source, this.kind(), value)
      : this.chain.send(this.source, this.kind(), target, value));
    this.staged.set(first && success);
    this.failed.set(!success);
  }
}
