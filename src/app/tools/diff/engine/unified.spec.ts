import { applyPatch, parsePatch } from 'diff';
import { describe, expect, it } from 'vitest';
import { unifiedDiff } from './unified';

describe('unified diff', () => {
  it('output applies cleanly with jsdiff applyPatch', () => {
    const before = 'same\nold\nnear1\nnear2\nnear3\nlast';
    const after = 'same\nnew\nnear1\nnear2\nnear3\nlast\nadded\n';
    const noContext = unifiedDiff(before, after, 0);
    const withContext = unifiedDiff(before, after, 2, 'old.txt', 'new.txt');
    expect(parsePatch(noContext)[0].hunks).toHaveLength(2);
    const [patch] = parsePatch(withContext);
    expect(patch.oldFileName).toBe('old.txt');
    expect(patch.newFileName).toBe('new.txt');
    expect(patch.hunks).toHaveLength(1);
    expect(applyPatch(before, noContext)).toBe(after);
    expect(applyPatch(before, withContext)).toBe(after);
  });

  it.each([
    ['', 'added\n'],
    ['removed', ''],
    ['same\r\nold\r\n', 'same\r\nnew\r\n'],
    ['Case\n\n', 'case\n'],
    ['unchanged', 'unchanged'],
  ])('round-trips exact bytes from %j to %j', (before, after) => {
    expect(applyPatch(before, unifiedDiff(before, after))).toBe(after);
  });
});
