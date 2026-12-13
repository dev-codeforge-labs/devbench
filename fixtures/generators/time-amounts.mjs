import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const source = 'fixtures/generators/TimeAmounts.java';
const directory = 'fixtures/time';
const file = directory + '/java-time-amounts.tsv';
const version = spawnSync('java', ['-version'], { encoding: 'utf8' });
const capture = spawnSync('java', [source]);
if (version.status !== 0 || capture.status !== 0 || capture.stderr.length) {
  throw new Error(String(capture.error ?? version.error ?? capture.stderr ?? version.stderr));
}
const toolVersion = /version "([^"]+)"/.exec(version.stderr)?.[1];
if (!toolVersion) throw new Error('Java version missing');

mkdirSync(directory, { recursive: true });
writeFileSync(file, capture.stdout);
writeFileSync(
  file + '.meta.json',
  JSON.stringify(
    {
      command: 'java ' + source,
      tool: 'java',
      toolVersion,
      producedAt: new Date().toISOString(),
      synthetic: false,
    },
    null,
    2,
  ) + '\n',
);
