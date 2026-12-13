import {
  constructFromEvents,
  EVENT_ID,
  getScalarValue,
  JSON_SCHEMA,
  parseEvents,
  SCALAR_STYLE,
  YAMLException,
} from 'js-yaml';
import { JsonSyntaxError, parseJsonStrict } from './parse-json-strict';

export type Format = 'json' | 'yaml';
export type InputFormat = Format | 'auto';
export type Warning = 'bom' | 'yamlBoolean' | 'yamlOctal';

interface ParsedDocument {
  format: Format;
  value: unknown;
  warnings: Warning[];
}

export function parseAny(text: string): { format: Format; value: unknown } {
  try {
    const { value } = parseJsonStrict(text);
    return { format: 'json', value };
  } catch (jsonError) {
    if (!(jsonError instanceof JsonSyntaxError)) throw jsonError;
    try {
      const { value } = parseYaml(text);
      return { format: 'yaml', value };
    } catch (yamlError) {
      throw looksLikeJson(text) ? jsonError : yamlError;
    }
  }
}

export function parseDocument(text: string, format: InputFormat): ParsedDocument {
  if (format !== 'yaml') {
    try {
      const { value, bom } = parseJsonStrict(text);
      return { format: 'json', value, warnings: bom ? ['bom'] : [] };
    } catch (error) {
      // Keep JSON diagnostics for malformed JSON-shaped input. Flow YAML is available explicitly.
      if (format === 'json' || looksLikeJson(text)) throw error;
    }
  }

  return parseYaml(text);
}

function looksLikeJson(text: string): boolean {
  return /^\uFEFF?[ \t\r\n]*[[{"]/.test(text);
}

function parseYaml(text: string): ParsedDocument {
  const events = parseEvents(text, {});
  const documents = events.filter((event) => event.type === EVENT_ID.DOCUMENT);
  if (documents.length !== 1) {
    YAMLException.throwAt(text, 0, 'Expected one YAML document');
  }
  const [value] = constructFromEvents(events, {
    source: text,
    schema: JSON_SCHEMA,
    maxAliases: 100,
  });
  if (events.some((event) => event.type === EVENT_ID.ALIAS)) assertExpandable(value);

  const warnings = new Set<Warning>();
  for (const event of events) {
    if (
      event.type !== EVENT_ID.SCALAR ||
      event.style !== SCALAR_STYLE.PLAIN ||
      event.tagEnd > event.tagStart
    )
      continue;
    const scalar = getScalarValue(text, event);
    if (/^(?:yes|no|on|off)$/i.test(scalar)) warnings.add('yamlBoolean');
    if (/^[+-]?0(?:[0-7]+|o[0-7]+)$/i.test(scalar)) warnings.add('yamlOctal');
  }
  return { format: 'yaml', value, warnings: [...warnings] };
}

// Bound the expanded tree before following aliases during JSON serialization or queries.
function assertExpandable(value: unknown): void {
  const sizes = new WeakMap<object, number>();
  function size(node: unknown, depth: number): number {
    if (node === null || typeof node !== 'object') return 1;
    const known = sizes.get(node);
    if (depth > 100 || known === 0)
      throw new YAMLException('YAML aliases create an excessive or circular structure');
    if (known !== undefined) return known;
    sizes.set(node, 0);
    let count = 1;
    for (const child of Object.values(node)) {
      count += size(child, depth + 1);
      if (count > 1_000_000) throw new YAMLException('YAML alias expansion is too large');
    }
    sizes.set(node, count);
    return count;
  }
  size(value, 0);
}
