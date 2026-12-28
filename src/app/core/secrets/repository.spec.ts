import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { scanSecrets } from './scan';

it('finds no live-looking secrets under src or fixtures', () => {
  // Include new files, but not ignored ones: the fixture generators keep downloaded Maven and
  // Gradle caches beside them, and those never reach the repository.
  const files = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'src', 'fixtures'],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  )
    .split('\0')
    // A tracked file can be deleted in the working tree.
    .filter((path) => path && existsSync(path));
  expect(files).toContain('src/app/core/secrets/scan.ts');
  expect(files.some((path) => path.startsWith('fixtures/'))).toBe(true);

  const violations: string[] = [];
  for (const path of files) {
    for (const { ruleId, line } of scanSecrets(readFileSync(path, 'utf8'))) {
      violations.push(path + ':' + line + ' ' + ruleId);
    }
  }
  expect(violations).toEqual([]);
});
