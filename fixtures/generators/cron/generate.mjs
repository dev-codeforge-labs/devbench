// From the repository root, resolve the POM dependencies first:
// mvn -f fixtures/generators/cron/pom.xml dependency:copy-dependencies
// node fixtures/generators/cron/generate.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('fixtures/cron', { recursive: true });
for (const dialect of ['spring', 'quartz']) {
  const args = ['-cp', 'tmp/cron-libs/*', 'fixtures/generators/cron/CronReference.java', dialect];
  const result = spawnSync('java', args);
  if (result.status !== 0) throw new Error(String(result.error ?? result.stderr));
  const jar = /^(spring-context|quartz)-([\d.]+)\.jar$/.exec(result.stderr.toString().trim());
  if (!jar) throw new Error('Expected the reference JAR and version');
  const path = 'fixtures/cron/' + dialect + '.tsv';
  writeFileSync(path, result.stdout);
  writeFileSync(
    path + '.meta.json',
    JSON.stringify(
      {
        tool: jar[1],
        toolVersion: jar[2],
        command: 'java -cp "tmp/cron-libs/*" ' + args.slice(2).join(' '),
        producedAt: new Date().toISOString(),
        synthetic: false,
      },
      null,
      2,
    ) + '\n',
  );
}
