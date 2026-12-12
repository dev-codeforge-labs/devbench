import { Component, computed, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import labels from '../../../i18n/en.json';
import { ToolRegistry } from '../../core/registry/tool-registry.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <label for="catalogue-search">{{ labels.search }}</label>
    <input id="catalogue-search" type="search" #search (input)="query.set(search.value)" />
    @for (group of groups(); track group.category) {
      <section>
        <h2>{{ labels.categories[group.category] }}</h2>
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
        <p role="status">{{ labels.noMatches }}</p>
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
      border: 1px solid #aeb8c4;
      border-radius: 0.4rem;
    }
  `,
})
export class Home {
  private readonly registry = inject(ToolRegistry);
  protected readonly labels = labels.catalogue;
  protected readonly query = signal('');
  protected readonly titles = resource({
    defaultValue: new Map<string, string>(),
    loader: async () =>
      new Map(
        await Promise.all(
          this.registry.tools.map(async (tool) => {
            const { title } = await tool.loadTranslations('en');
            return [tool.id, typeof title === 'string' ? title : tool.id] as const;
          }),
        ),
      ),
  });
  protected readonly groups = computed(() =>
    this.registry.groups(this.query(), this.titles.value()),
  );
}
