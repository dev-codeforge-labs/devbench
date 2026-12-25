import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ChainService } from './chain.service';
import { chainTitles } from './chain-titles';

@Component({
  selector: 'app-chain-breadcrumb',
  imports: [RouterLink, TranslocoPipe],
  template: `
    @if (trail().length > 1) {
      <nav [attr.aria-label]="'chain.trail' | transloco">
        <ol>
          @for (id of trail(); track $index; let last = $last; let index = $index) {
            <li>
              @if (last) {
                <span aria-current="page">{{ titles.value().get(id) ?? id }}</span>
              } @else {
                <a
                  [routerLink]="['/tools', id]"
                  [state]="{ devbenchChain: trail().slice(0, index + 1) }"
                >
                  {{ titles.value().get(id) ?? id }}
                </a>
                <span aria-hidden="true"> › </span>
              }
            </li>
          }
        </ol>
      </nav>
    }
  `,
  styles: `
    ol {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      padding: 0;
      list-style: none;
    }
  `,
})
export class ChainBreadcrumb {
  private readonly chain = inject(ChainService);
  protected readonly trail = computed(() => this.chain.trail());
  protected readonly titles = chainTitles(this.trail);
}
