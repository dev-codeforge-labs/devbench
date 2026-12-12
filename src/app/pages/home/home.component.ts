import { Component, computed, DOCUMENT, inject, input, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { DetectionService } from '../../core/detection/detection.service';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { ToolRegistry } from '../../core/registry/tool-registry.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslocoPipe],
  host: { '(document:paste)': 'onDocumentPaste($event)' },
  template: `
    <section class="paste">
      <label for="paste-input">{{ 'paste.label' | transloco }}</label>
      <textarea
        id="paste-input"
        #pasteBox
        [value]="pasteInput()"
        (input)="pasteInput.set(pasteBox.value)"
      ></textarea>
      <div aria-live="polite">
        @if (suggestions.value().length) {
          <ol>
            @for (suggestion of suggestions.value(); track $index) {
              <li>
                <button type="button" (click)="openSuggestion(suggestion.toolId)">
                  {{ titles.value().get(suggestion.toolId) ?? suggestion.toolId }}
                </button>
                <span>{{ suggestion.reason }}</span>
              </li>
            }
          </ol>
        } @else if (pasteInput().trim() && !detections().length) {
          <p>{{ 'paste.noSuggestions' | transloco }}</p>
        }
      </div>
    </section>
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
    .paste {
      margin-bottom: 1.5rem;
    }
    textarea {
      display: block;
      box-sizing: border-box;
      min-height: 5rem;
    }
    input,
    textarea {
      width: min(100%, 30rem);
      padding: 0.6rem;
      font: inherit;
    }
    ol {
      padding-inline-start: 1.5rem;
    }
    ol li + li {
      margin-top: 0.5rem;
    }
    button {
      font: inherit;
      margin-inline-end: 0.5rem;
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
  private readonly detection = inject(DetectionService);
  private readonly pendingInput = inject(PendingInputService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly query = signal('');
  protected readonly pasteInput = signal('');
  protected readonly detections = computed(() => {
    const input = this.pasteInput();
    return input.trim() ? this.detection.detect(input) : [];
  });
  protected readonly suggestions = resource({
    defaultValue: [],
    params: () => ({ detections: this.detections(), language: this.locale.language() }),
    loader: ({ params: { detections, language } }) =>
      Promise.all(
        detections.map(async ({ toolId, reasonKey }) => ({
          toolId,
          reason: await firstValueFrom(
            this.transloco.selectTranslate<string>(
              reasonKey.slice(toolId.length + 1),
              {},
              `${toolId}/${language}`,
            ),
          ),
        })),
      ),
  });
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

  protected onDocumentPaste(event: ClipboardEvent): void {
    const isInput = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable);
    if (
      event.defaultPrevented ||
      isInput(this.document.activeElement) ||
      event.composedPath().some(isInput)
    ) {
      return;
    }

    const text = event.clipboardData?.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    this.pasteInput.set(text);
  }

  protected async openSuggestion(toolId: string): Promise<void> {
    const discard = this.pendingInput.set(toolId, this.pasteInput());
    try {
      if (!(await this.router.navigate(['/tools', toolId]))) discard();
    } catch (error) {
      discard();
      throw error;
    }
  }
}
