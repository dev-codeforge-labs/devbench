import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { delimiter } from 'node:path';

const [api, core] = process.argv.slice(2);
if (!api || !core) {
  throw new Error('Pass the paths to the Log4j API and Core 2.21.1 jars, in that order.');
}

const destination = 'fixtures/stacktraces/logging';
const source = 'fixtures/generators/threads/LoggingStackTraces.java';
const version = spawnSync('java', ['-version'], { encoding: 'utf8' });
const jdk = version.stderr.match(/version "([^"]+)"/)?.[1];
if (!jdk) throw new Error('Could not determine the JDK version');

mkdirSync(destination, { recursive: true });
for (const mode of ['java', 'jul', 'log4j2']) {
  const args = [
    '-Dfile.encoding=UTF-8',
    '-Duser.timezone=UTC',
    '--class-path',
    [api, core].join(delimiter),
    source,
    mode,
  ];
  const result = spawnSync('java', args);
  if (result.status !== 0) throw new Error(result.stderr?.toString() ?? String(result.error));
  // JUL's ConsoleHandler writes to stderr. The plain JVM and Log4j2 cases write to stdout.
  const path = destination + '/' + mode + '.txt';
  writeFileSync(path, Buffer.concat([result.stderr, result.stdout]));
  writeFileSync(
    path + '.meta.json',
    JSON.stringify(
      {
        tool:
          mode === 'jul'
            ? 'java.util.logging'
            : mode === 'log4j2'
              ? 'Log4j2'
              : 'Throwable.printStackTrace',
        toolVersion: mode === 'log4j2' ? '2.21.1' : jdk,
        command:
          'java -Dfile.encoding=UTF-8 -Duser.timezone=UTC --class-path <Log4j API and Core 2.21.1 jars> ' +
          source +
          ' ' +
          mode +
          ' (stdout + stderr)',
        producedAt: new Date().toISOString(),
        synthetic: false,
      },
      null,
      2,
    ) + '\n',
  );
}
