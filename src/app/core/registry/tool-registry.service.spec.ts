import { readFileSync } from 'node:fs';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { PayloadKind, ToolDefinition } from './tool-definition';
import { TOOL_DEFINITIONS, ToolRegistry } from './tool-registry.service';

function tool(id: string, overrides: Partial<ToolDefinition> = {}): ToolDefinition {
  return {
    id,
    category: 'everyday',
    icon: 'search',
    keywords: ['find'],
    sensitive: false,
    accepts: ['text'],
    produces: ['text'],
    loadComponent: vi.fn(),
    loadTranslations: vi.fn(),
    ...overrides,
  };
}

function registry(...tools: ToolDefinition[]) {
  TestBed.configureTestingModule({ providers: [{ provide: TOOL_DEFINITIONS, useValue: tools }] });
  return TestBed.inject(ToolRegistry);
}

describe('ToolRegistry', () => {
  it('registers a Send to menu in every component that produces textual output', () => {
    const { tools } = TestBed.inject(ToolRegistry);
    const textOutputs = tools.filter((tool) => tool.produces.some((kind) => kind !== 'binary'));
    expect(textOutputs.length).toBeGreaterThan(0);
    for (const { id } of textOutputs) {
      const component = `src/app/tools/${id}/${id}.component`;
      const metadata = readFileSync(component + '.ts', 'utf8');
      const templateUrl = /templateUrl:\s*['"]\.\/(.+?)['"]/.exec(metadata)?.[1];
      const template = templateUrl
        ? readFileSync(`src/app/tools/${id}/${templateUrl}`, 'utf8')
        : metadata;
      expect(metadata, id).toMatch(/imports:\s*\[[^\]]*\bSendToMenu\b/);
      expect(template, id).toMatch(/<app-send-to-menu\s+[^>]*\[value\]=/);
    }
  });

  it('rejects duplicate ids', () => {
    expect(() => registry(tool('one'), tool('one'))).toThrow(/duplicate/i);
  });

  it.each(['CamelCase', 'two_words', '-leading', 'trailing-', 'double--dash', ''])(
    'rejects non kebab-case ids (%s)',
    (id) => {
      expect(() => registry(tool(id))).toThrow(/kebab-case/);
    },
  );

  it.each([{ keywords: [] }, { keywords: ['ok', ' '] }])(
    'rejects empty keywords ($keywords)',
    ({ keywords }) => {
      expect(() => registry(tool('one', { keywords }))).toThrow(/keywords/);
    },
  );

  it.each(['accepts', 'produces'] as const)('rejects unknown payload kinds in %s', (field) => {
    expect(() => registry(tool('one', { [field]: ['typo' as PayloadKind] }))).toThrow(
      /payload kind/,
    );
  });

  it('groups tools by category in declared order', () => {
    const data = tool('data-view', { category: 'data' });
    const first = tool('first');
    const second = tool('second');
    const java = tool('class-view', { category: 'java' });
    expect(registry(data, first, java, second).groups('', new Map())).toEqual([
      { category: 'everyday', tools: [first, second] },
      { category: 'java', tools: [java] },
      { category: 'data', tools: [data] },
    ]);
  });

  it('search matches keywords case and accent insensitively', () => {
    const match = tool('one', { keywords: ['Résumé'] });
    const service = registry(tool('two'), match);
    expect(service.groups('  eSuMÉ ', new Map())).toEqual([
      { category: 'everyday', tools: [match] },
    ]);
    expect(match.loadComponent).not.toHaveBeenCalled();
  });

  it('matches the displayed title and omits groups without matches', () => {
    const match = tool('example');
    const service = registry(match);
    const titles = new Map([['example', 'Décodeur']]);
    expect(service.groups('DECO', titles)).toEqual([{ category: 'everyday', tools: [match] }]);
    expect(service.groups('unrelated', titles)).toEqual([]);
  });
});
