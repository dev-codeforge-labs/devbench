import { expect, it } from 'vitest';
import { workbench, type WorkbenchOptions } from './operations';
import { parseAny, parseDocument } from './parse-any';

const options: WorkbenchOptions = { format: 'json', operation: 'toYaml', indent: 2, path: '$' };

it('json to yaml and back is lossless for plain data', () => {
  const value = {
    text: 'true',
    strings: ['null', '012', 'on', '2020-04-04', '0o123', '1e3', 'multiline\ntext'],
    nested: { truth: true, number: -1.5, zero: 0, nil: null },
    list: [[1, 2], {}],
    ['__proto__']: { safe: true },
  };
  const yaml = workbench(JSON.stringify(value), options).output!;
  expect(parseAny(yaml)).toEqual({ format: 'yaml', value });
  const result = workbench(yaml, { ...options, format: 'yaml', operation: 'toJson' });
  expect(JSON.parse(result.output!)).toEqual(value);
  expect(parseAny('{"choice": true}')).toEqual({ format: 'json', value: { choice: true } });
  expect(parseAny('{choice: true}')).toEqual({ format: 'yaml', value: { choice: true } });
});

it('warns on yaml 1.1 booleans and octal-looking strings', () => {
  const text = 'choice: [yes, NO, on, Off, 012, 0o12, 009, true, 12]\nquoted: "yes"\nbody: |\n  on';
  expect(parseDocument(text, 'yaml')).toEqual({
    format: 'yaml',
    value: {
      choice: ['yes', 'NO', 'on', 'Off', '012', '0o12', '009', true, 12],
      quoted: 'yes',
      body: 'on\n',
    },
    warnings: ['yamlBoolean', 'yamlOctal'],
  });
  expect(parseDocument('value: \'yes\'\nnumber: "012"', 'yaml').warnings).toEqual([]);
});

it('formats with the selected JSON indentation and minifies both formats', () => {
  expect(workbench('{"a":1}', { ...options, operation: 'format', indent: '\t' }).output).toBe(
    '{\n\t"a": 1\n}',
  );
  expect(workbench('{"a":1}', { ...options, operation: 'format', indent: 4 }).output).toBe(
    '{\n    "a": 1\n}',
  );
  expect(workbench('{\n  "a": 1\n}', { ...options, operation: 'minify' }).output).toBe('{"a":1}');
  const yaml = workbench('a:\n  - 1\n  - 2', {
    ...options,
    format: 'yaml',
    operation: 'minify',
  }).output!;
  expect(yaml).toBe('{"a":[1,2]}\n');
  expect(parseDocument(yaml, 'yaml').value).toEqual({ a: [1, 2] });
});

it('rejects circular YAML aliases and accepts ordinary aliases', () => {
  expect(() => parseDocument('recursive: &a [*a]', 'yaml')).toThrow(/circular/);
  expect(parseDocument('list: &a [1, 2]\ncopy: *a', 'yaml').value).toEqual({
    list: [1, 2],
    copy: [1, 2],
  });
});
