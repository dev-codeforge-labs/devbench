import { describe, expect, it } from 'vitest';
import { textDiff } from './text-diff';

describe('text diff', () => {
  it('refines changed lines to character ranges', () => {
    const diff = textDiff('first\ncolor 🐈\nlast\n', 'first\ncolour 🐕\nlast\n');
    expect(diff.changes).toEqual([1]);
    const [row] = diff.rows(1, 1);
    expect(row.left?.parts).toEqual([
      { text: 'colo', changed: false },
      { text: 'r ', changed: false },
      { text: '🐈', changed: true },
    ]);
    expect(row.right?.parts).toEqual([
      { text: 'colo', changed: false },
      { text: 'u', changed: true },
      { text: 'r ', changed: false },
      { text: '🐕', changed: true },
    ]);
  });

  it('ignore whitespace option', () => {
    const left = '  one\ttwo\nthree\n';
    const right = 'onetwo\nthree \n';
    expect(textDiff(left, right).changes).toEqual([0]);
    const diff = textDiff(left, right, { ignoreWhitespace: true });
    expect(diff.changes).toEqual([]);
    const [row] = diff.rows(0, 1);
    expect(row.left?.parts[0].text).toBe('  one\ttwo');
    expect(row.right?.parts[0].text).toBe('onetwo');
  });

  it('ignores case and blank lines while preserving source line numbers', () => {
    const diff = textDiff('a\n\nb\nold\n', 'A\nB\nNEW\n', {
      ignoreCase: true,
      ignoreBlankLines: true,
    });
    expect(diff.changes).toEqual([2]);
    const [context, change] = diff.rows(1, 2);
    expect([context.left?.number, context.right?.number]).toEqual([3, 2]);
    expect([change.left?.number, change.right?.number]).toEqual([4, 3]);
    expect(change.change).toBe(0);
  });

  it('displays the change near the end of a long line in a bounded preview', () => {
    const prefix = 'a'.repeat(10_000);
    const diff = textDiff(prefix + 'X\n', prefix + 'Y\n');
    const [row] = diff.rows(0, 1);
    expect(row.left?.parts.at(0)?.text).toBe('…' + 'a'.repeat(80));
    expect(row.left?.parts.at(-1)).toEqual({ text: 'X', changed: true });
    expect(row.right?.parts.at(-1)).toEqual({ text: 'Y', changed: true });
  });

  it('distinguishes a missing final newline', () => {
    const [row] = textDiff('last', 'last\n').rows(0, 1);
    expect(row.left?.parts.at(-1)).toEqual({ text: ' [EOF]', changed: true });
    expect(row.right?.parts.at(-1)).toEqual({ text: ' [LF]', changed: true });
  });
});
