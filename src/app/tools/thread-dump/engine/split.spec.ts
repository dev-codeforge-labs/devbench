import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import { parseText } from './parse-text';
import { parseThreadDumps, splitDumps } from './split';

it('splits three concatenated dumps with their timestamps and jcmd PID lines', () => {
  const inputs = [1, 2, 3].map(n => loadFixture('fixtures/threads/jdk21/stuck-loop.' + n + '.jcmd.txt'));
  expect(parseThreadDumps(inputs.join('\n'))).toEqual(inputs.map(parseText));
  const withLog = 'before capture\n' + inputs[0] + 'between captures\n' + inputs[1] + inputs[2] + 'after capture\n2026-12-17 23:59:59';
  const dumps = parseThreadDumps(withLog);
  expect(dumps.map(d => d.unparsed)).toEqual([['before capture', 'between captures'], [], ['after capture', '2026-12-17 23:59:59']]);
  expect(dumps.map(d => d.timestamp)).toEqual(inputs.map(input => parseText(input).timestamp));
  expect(splitDumps(withLog).join('')).toBe(withLog);
});

it('splits concatenated JSON dump objects', () => {
  const inputs = [1, 2, 3].map(n => loadFixture('fixtures/threads/jdk25/stuck-loop.' + n + '.json'));
  expect(parseThreadDumps(inputs.join('\n')).map(d => d.timestamp)).toEqual(
    inputs.map(input => JSON.parse(input).threadDump.time));
  expect(parseThreadDumps(' \r\n')).toEqual([]);
});
