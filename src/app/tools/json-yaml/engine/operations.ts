import { dump, JSON_SCHEMA } from 'js-yaml';
import { queryJsonPath } from './jsonpath';
import { parseDocument, type Format, type InputFormat, type Warning } from './parse-any';

export const operations = [
  'format',
  'minify',
  'validate',
  'sort',
  'toJson',
  'toYaml',
  'query',
] as const;
export type Operation = (typeof operations)[number];
export type Indent = 2 | 4 | '\t';

export interface WorkbenchOptions {
  format: InputFormat;
  operation: Operation;
  indent: Indent;
  path: string;
}

export interface WorkbenchOutput {
  format: Format;
  warnings: Warning[];
  output?: string;
}

export class NonFiniteNumberError extends RangeError {}

export function formatJson(value: unknown, indent?: Indent, sort = false): string {
  return JSON.stringify(
    value,
    (_key, item: unknown) => {
      if (typeof item === 'number' && !Number.isFinite(item)) throw new NonFiniteNumberError();
      if (sort && item !== null && typeof item === 'object' && !Array.isArray(item)) {
        // JSON serialization consumes own keys in this order, including integer-like names.
        return new Proxy(item, { ownKeys: (target) => Object.keys(target).sort() });
      }
      return item;
    },
    indent,
  );
}

export function workbench(text: string, options: WorkbenchOptions): WorkbenchOutput {
  const { operation, indent } = options;
  const parsed = parseDocument(text, options.format);
  const { value, warnings } = parsed;
  if (operation === 'validate') return { format: parsed.format, warnings };

  const format =
    operation === 'toYaml'
      ? 'yaml'
      : operation === 'toJson' || operation === 'query'
        ? 'json'
        : parsed.format;
  const outputValue = operation === 'query' ? queryJsonPath(value, options.path) : value;
  const minify = operation === 'minify';
  const sort = operation === 'sort';
  const output =
    format === 'json'
      ? formatJson(outputValue, minify ? undefined : indent, sort)
      : dump(outputValue, {
          schema: JSON_SCHEMA,
          indent: indent === '\t' ? 2 : indent,
          lineWidth: -1,
          sortKeys: sort,
          flowLevel: minify ? 0 : -1,
          flowSkipCommaSpace: minify,
          flowSkipColonSpace: minify,
        });
  return { format, warnings, output };
}
