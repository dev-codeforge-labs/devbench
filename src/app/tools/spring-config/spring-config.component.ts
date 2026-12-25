import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, computed, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { activation, effective, readConfig } from './engine/effective';
import { compare, masked } from './engine/compare';
import { toYaml, toProperties } from './engine/convert';
import { resolvePlaceholders } from './engine/placeholders';
import { springFormat } from './tool';

interface Source {
  name: string;
  text: string;
  local?: boolean;
}

@Component({
  selector: 'app-spring-config',
  imports: [SendToMenu, ToolPage, TranslocoPipe],
  providers: [provideTranslocoScope('spring-config')],
  templateUrl: './spring-config.component.html',
  styleUrl: './spring-config.component.css',
})
export class SpringConfig {
  private readonly paste = inject(PendingInputService).consume('spring-config') ?? '';
  protected readonly sources = signal<Source[]>([
    { name: 'application.' + springFormat(this.paste), text: this.paste },
  ]);
  protected readonly profiles = signal('');
  protected readonly hide = signal(true);
  protected readonly fileError = signal(false);
  protected readonly parsed = computed(() =>
    this.sources().map((source) => {
      try {
        return readConfig(source.name, source.text);
      } catch {
        return undefined;
      }
    }),
  );
  protected readonly result = computed(() => {
    const files = this.parsed().filter((file) => file !== undefined);
    if (files.length !== this.sources().length) return;
    try {
      const documents = files.flatMap((file) =>
        file.documents.map((doc, i) => ({
          ...doc,
          name:
            file.name +
            (file.documents.length > 1 || activation(doc)
              ? ' · ' + (activation(doc) || '#' + (i + 1))
              : ''),
          format: /\.ya?ml$/i.test(file.name) ? ('properties' as const) : ('yaml' as const),
        })),
      );
      const columns = documents.map((doc) => doc.values);
      const rows = compare(columns);
      const displayed = compare(this.hide() ? columns.map(masked) : columns);
      const merged = effective(
        files,
        this.profiles()
          .trim()
          .split(/[,\s]+/)
          .filter(Boolean),
      );
      const resolved = resolvePlaceholders(merged);
      let safe = resolved.values;
      if (this.hide()) {
        const protectedValues = masked(merged);
        // A secret may only become recognizable after its placeholder is resolved.
        // Protect that property before resolving any references to it for display.
        for (const [key, value] of masked(resolved.values)) {
          if (value === '[REDACTED]') protectedValues.set(key, value);
        }
        safe = resolvePlaceholders(protectedValues).values;
      }
      return {
        documents: documents.map((doc, i) => {
          const values = this.hide() ? masked(columns[i]) : columns[i];
          return {
            ...doc,
            converted: doc.format === 'yaml' ? toYaml(values) : toProperties(values),
          };
        }),
        rows: rows.map((row, i) => ({ ...row, cells: displayed[i].cells })),
        resolved: [...safe],
        cycles: resolved.cycles,
      };
    } catch {
      return undefined;
    }
  });

  constructor() {
    inject(ToolStateService).register({
      getState: () => ({
        sources: this.sources()
          .filter((x) => !x.local)
          .map(({ name, text }) => ({ name, text })),
        profiles: this.profiles(),
      }),
      setState: (value) => {
        const state = value as { sources?: Source[]; profiles?: string };
        if (
          !Array.isArray(state?.sources) ||
          typeof state.profiles !== 'string' ||
          !state.sources.every((x) => x && typeof x.name === 'string' && typeof x.text === 'string')
        )
          throw Error('Invalid inputs');
        this.sources.set(state.sources.map(({ name, text }) => ({ name, text })));
        this.profiles.set(state.profiles);
        this.hide.set(true);
      },
    });
  }
  protected edit(index: number, changes: Partial<Source>) {
    this.sources.update((sources) =>
      sources.map((item, i) => (i === index ? { ...item, ...changes } : item)),
    );
  }
  protected add() {
    this.sources.update((items) => [...items, { name: 'application.properties', text: '' }]);
  }
  protected remove(index: number) {
    this.sources.update((items) => items.filter((_, i) => i !== index));
  }
  protected async open(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.fileError.set(false);
    try {
      const added = await Promise.all(
        files.map(async (file) => ({ name: file.name, text: await file.text(), local: true })),
      );
      this.sources.update((items) => [
        ...items.filter((item) => item.text || item.local),
        ...added,
      ]);
    } catch {
      this.fileError.set(true);
    }
  }
}
