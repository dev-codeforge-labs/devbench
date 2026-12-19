import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, it } from 'vitest';
import { scanSecrets } from './scan';

it('finds no live-looking secrets under src or fixtures', () => {
  const violations: string[] = [];
  for (const root of ['src', 'fixtures']) {
    const dir = join(process.cwd(), root);
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const path = join(entry.parentPath, entry.name);
      for (const { ruleId, line } of scanSecrets(readFileSync(path, 'utf8'))) {
        violations.push(relative(process.cwd(), path) + ':' + line + ' ' + ruleId);
      }
    }
  }
  expect(violations).toEqual([]);
});
