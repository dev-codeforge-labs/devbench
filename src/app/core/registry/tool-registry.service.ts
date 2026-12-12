import { inject, Injectable, InjectionToken, isDevMode } from '@angular/core';
import { categories, payloadKinds, type ToolDefinition } from './tool-definition';
import * as definitions from './tools';

export const TOOL_DEFINITIONS = new InjectionToken<readonly ToolDefinition[]>('Tool definitions', {
  providedIn: 'root',
  factory: () => Object.values(definitions),
});

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

@Injectable({ providedIn: 'root' })
export class ToolRegistry {
  readonly tools = inject(TOOL_DEFINITIONS);
  private readonly byId = new Map(this.tools.map((tool) => [tool.id, tool]));

  constructor() {
    if (isDevMode()) {
      if (this.byId.size !== this.tools.length) {
        throw new Error('Duplicate tool id');
      }
      for (const { id, keywords, accepts, produces } of this.tools) {
        if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) {
          throw new Error(`Invalid kebab-case tool id: ${id}`);
        }
        if (!keywords.length || keywords.some((keyword) => !keyword.trim())) {
          throw new Error(`Empty keywords for tool: ${id}`);
        }
        if (![...accepts, ...produces].every((kind) => payloadKinds.includes(kind))) {
          throw new Error(`Invalid payload kind for tool: ${id}`);
        }
      }
    }
  }

  get(id: string): ToolDefinition | undefined {
    return this.byId.get(id);
  }

  groups(query: string, titles: ReadonlyMap<string, string>) {
    const term = normalize(query);
    const matches = this.tools.filter((tool) =>
      [titles.get(tool.id) ?? tool.id, ...tool.keywords].some((text) =>
        normalize(text).includes(term),
      ),
    );
    return categories
      .map((category) => ({
        category,
        tools: matches.filter((tool) => tool.category === category),
      }))
      .filter((group) => group.tools.length > 0);
  }
}
