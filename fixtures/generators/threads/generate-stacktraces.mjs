// From the repository root: node fixtures/generators/threads/generate-stacktraces.mjs
// 1. StackTraces.java on JDK 8 (Docker) and the local JDK 21 -> fixtures/stacktraces/jdk<N>/nested.txt
// 2. A Spring Boot app (Maven project in ./springboot) -> fixtures/stacktraces/spring-boot.log
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SRC = resolve('fixtures/generators/threads');
const OUT = 'fixtures/stacktraces';
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed: ${r.stderr || r.error}`);
  return r;
};
const meta = (file, tool, toolVersion, command) =>
  writeFileSync(file + '.meta.json', JSON.stringify({ tool, toolVersion, command, producedAt: new Date().toISOString(), synthetic: false }, null, 2) + '\n');
const jdkVersion = (r) => /version "([^"]+)"/.exec(r.stderr)[1];

mkdirSync(`${OUT}/jdk8`, { recursive: true });
mkdirSync(`${OUT}/jdk21`, { recursive: true });

const out8 = run('docker', ['run', '--rm', '-v', `${SRC}:/src:ro`, 'eclipse-temurin:8-jdk', 'sh', '-c',
  'mkdir /tmp/c && javac -d /tmp/c /src/StackTraces.java && java -cp /tmp/c StackTraces']).stdout;
writeFileSync(`${OUT}/jdk8/nested.txt`, out8);
meta(`${OUT}/jdk8/nested.txt`, 'java', jdkVersion(run('docker', ['run', '--rm', 'eclipse-temurin:8-jdk', 'java', '-version'])), 'java StackTraces (eclipse-temurin:8-jdk)');

const classes = mkdtempSync(join(tmpdir(), 'devbench-st-'));
run('javac', ['-d', classes, join(SRC, 'StackTraces.java')]);
writeFileSync(`${OUT}/jdk21/nested.txt`, run('java', ['-cp', classes, 'StackTraces']).stdout);
meta(`${OUT}/jdk21/nested.txt`, 'java', jdkVersion(run('java', ['-version'])), 'java StackTraces (local JDK 21)');
rmSync(classes, { recursive: true, force: true });

const pom = join(SRC, 'springboot/pom.xml');
run('mvn', ['-q', '-B', '-f', pom, 'package'], { shell: process.platform === 'win32' });
const jar = join(SRC, 'springboot/target/stacktrace-log-1.0.0.jar');
const app = run('docker', ['run', '--rm', '-v', `${jar}:/app/app.jar:ro`, 'eclipse-temurin:17-jdk', 'java', '-jar', '/app/app.jar']);
writeFileSync(`${OUT}/spring-boot.log`, app.stdout + app.stderr);
meta(`${OUT}/spring-boot.log`, 'spring-boot', '3.5.0', 'java -jar app.jar (springboot/ Maven project, eclipse-temurin:17-jdk, stdout + stderr)');
rmSync(join(SRC, 'springboot/target'), { recursive: true, force: true });
