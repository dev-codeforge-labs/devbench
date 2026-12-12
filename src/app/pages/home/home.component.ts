import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { LocaleService } from '../../core/i18n/locale.service';
import { ToolRegistry } from '../../core/registry/tool-registry.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslocoPipe],
  template: `
    <label for="catalogue-search">{{ 'catalogue.search' | transloco }}</label>
    <input id="catalogue-search" type="search" #search (input)="query.set(search.value)" />
    @for (group of groups(); track group.category) {
      <section>
        <h2>{{ 'catalogue.categories.' + group.category | transloco }}</h2>
        <ul>
          @for (tool of group.tools; track tool.id) {
            <li>
              <a [routerLink]="['/tools', tool.id]">{{ titles.value().get(tool.id) ?? tool.id }}</a>
            </li>
          }
        </ul>
      </section>
    } @empty {
      @if (!titles.isLoading()) {
        <p role="status">{{ 'catalogue.noMatches' | transloco }}</p>
      }
    }
  `,
  styles: `
    label {
      display: block;
      margin-bottom: 0.4rem;
      font-weight: 600;
    }
    input {
      width: min(100%, 30rem);
      padding: 0.6rem;
      font: inherit;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
      gap: 0.75rem;
      padding: 0;
      list-style: none;
    }
    li a {
      display: block;
      padding: 1rem;
      border: 1px solid var(--mat-sys-outline);
      border-radius: 0.4rem;
    }
  `,
})
export class Home {
  readonly category = input<string>();
  private readonly registry = inject(ToolRegistry);
  private readonly transloco = inject(TranslocoService);
  private readonly locale = inject(LocaleService);
  protected readonly query = signal('');
  protected readonly titles = resource({
    defaultValue: new Map<string, string>(),
    params: () => this.locale.language(),
    loader: async ({ params: language }) =>
      new Map(
        await Promise.all(
          this.registry.tools.map(async (tool) => {
            const title = await firstValueFrom(
              this.transloco.selectTranslate<string>('title', {}, `${tool.id}/${language}`),
            );
            return [tool.id, title] as const;
          }),
        ),
      ),
  });
  protected readonly groups = computed(() =>
    this.registry
      .groups(this.query(), this.titles.value())
      .filter((group) => !this.category() || group.category === this.category()),
  );
}
