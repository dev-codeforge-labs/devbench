import { DialogRef } from '@angular/cdk/dialog';
import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  resource,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { LocaleService } from '../i18n/locale.service';
import { ToolRegistry } from '../registry/tool-registry.service';
import { fuzzyScore } from './fuzzy';
import { PaletteActions } from './palette-actions';

export interface PaletteItem {
  readonly id: string;
  readonly title: string;
  readonly keywords: readonly string[];
  readonly run: () => void | Promise<unknown>;
}

@Component({
  selector: 'app-palette',
  imports: [TranslocoPipe],
  templateUrl: './palette.component.html',
  styleUrl: './palette.component.scss',
})
export class Palette {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = inject<DialogRef<PaletteItem>>(DialogRef);
  private readonly registry = inject(ToolRegistry);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly locale = inject(LocaleService);
  private readonly actions = inject(PaletteActions);

  protected readonly query = signal('');
  protected readonly selectedIndex = signal(0);

  private readonly tools = resource({
    defaultValue: [] as PaletteItem[],
    params: () => this.locale.language(),
    loader: ({ params: language }) =>
      Promise.all(
        this.registry.tools.map(async (tool): Promise<PaletteItem> => {
          const scope = `${tool.id}/${language}`;
          const dictionary = await firstValueFrom(this.transloco.load(scope));
          const title = this.transloco.translate<string>('title', {}, scope);
          const localizedKeywords = dictionary['keywords'];
          return {
            id: 'tool-' + tool.id,
            title,
            keywords: [
              tool.id,
              ...tool.keywords,
              ...(typeof localizedKeywords === 'string' ? localizedKeywords.split(',') : []),
            ],
            run: () => this.router.navigate(['/tools', tool.id]),
          };
        }),
      ),
  });

  protected readonly results = computed(() => {
    const language = this.locale.language();
    const actions = this.actions.entries.map((action): PaletteItem => {
      const title = this.transloco.translate<string>(action.titleKey, {}, language);
      return {
        id: 'action-' + action.id,
        title: action.name ? title + ' → ' + action.name : title,
        keywords: (action.keywords ?? []).map((key) =>
          this.transloco.translate<string>(key, {}, language),
        ),
        run: action.run,
      };
    });
    const query = this.query();
    return [...this.tools.value(), ...actions]
      .map((item) => ({
        item,
        score: Math.max(
          fuzzyScore(query, item.title) * 2,
          ...item.keywords.map((keyword) => fuzzyScore(query, keyword)),
        ),
      }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item);
  });

  protected readonly selected = computed(
    () => this.results()[this.selectedIndex()] ?? this.results()[0],
  );

  constructor() {
    afterRenderEffect({
      write: () => {
        const item = this.selected();
        if (item)
          this.host.nativeElement
            .querySelector('#palette-' + item.id)
            ?.scrollIntoView?.({ block: 'nearest' });
      },
    });
  }

  protected search(query: string): void {
    this.query.set(query);
    this.selectedIndex.set(0);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (event.key === 'Enter' && this.selected()) {
      event.preventDefault();
      this.choose(this.selected()!);
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && this.results().length) {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const index = this.results().indexOf(this.selected()!);
      this.selectedIndex.set((index + direction + this.results().length) % this.results().length);
    }
  }

  protected choose(item: PaletteItem): void {
    this.dialog.close(item);
  }

  protected close(): void {
    this.dialog.close();
  }
}
