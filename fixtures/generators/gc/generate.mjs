// Captures GC logs from every collector and JDK with the eclipse-temurin Docker images.
// Usage (from the repository root): node fixtures/generators/gc/generate.mjs [jdk ...]
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve('fixtures/generators/gc');
const destination = resolve('fixtures/gc-log');
const resources = ['--cpus=4', '--memory=2g'];
const heap = ['-Xms64m', '-Xmx256m'];
const legacyDecorations = [
  '-XX:+PrintGCDetails',
  '-XX:+PrintGCDateStamps',
  '-XX:+PrintGCTimeStamps',
  '-XX:+PrintTenuringDistribution',
];

const g1 = ['-XX:+UseG1GC'];
const parallel = ['-XX:+UseParallelGC'];
const serial = ['-XX:+UseSerialGC'];
const shenandoah = ['-XX:+UseShenandoahGC'];
const unlock = ['-XX:+UnlockExperimentalVMOptions'];

/** Collectors that stop the world for a Full GC also get a `<name>-full` run. */
const stopTheWorld = new Set(['g1', 'parallel', 'serial', 'cms']);

const collectors = {
  8: { g1, parallel, cms: ['-XX:+UseConcMarkSweepGC'] },
  11: { g1, parallel, serial, zgc: [...unlock, '-XX:+UseZGC'], shenandoah },
  17: { g1, parallel, serial, zgc: ['-XX:+UseZGC'], shenandoah },
  21: {
    g1,
    parallel,
    serial,
    zgc: ['-XX:+UseZGC', '-XX:-ZGenerational'],
    'zgc-generational': ['-XX:+UseZGC', '-XX:+ZGenerational'],
    shenandoah,
  },
  25: {
    g1,
    parallel,
    serial,
    zgc: ['-XX:+UseZGC', '-XX:-ZGenerational'],
    'zgc-generational': ['-XX:+UseZGC'],
    shenandoah,
  },
};

/** JVM messages that mean the requested collector does not exist in this image. */
const unsupported =
  /Unrecognized VM option|Ignoring option ZGenerational|not supported|Option -XX:\+Use\w+ not/i;

function docker(args) {
  const result = spawnSync('docker', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

function inImage(jdk, script, args = [], mounts = []) {
  return docker([
    'run',
    '--rm',
    ...resources,
    ...mounts.flatMap((mount) => ['-v', mount]),
    `eclipse-temurin:${jdk}-jdk`,
    'sh',
    '-c',
    script,
    'sh',
    ...args,
  ]);
}

function writeMeta(path, meta) {
  writeFileSync(
    `${path}.meta.json`,
    `${JSON.stringify({ ...meta, producedAt: new Date().toISOString(), synthetic: false }, null, 2)}\n`,
  );
}

const requested = process.argv.slice(2);
for (const jdk of requested.length ? requested : Object.keys(collectors)) {
  const directory = resolve(destination, `jdk${jdk}`);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });

  const versionOutput = inImage(jdk, 'java -version 2>&1').output;
  const toolVersion = versionOutput.match(/version "([^"]+)"/)?.[1];
  if (!toolVersion) throw new Error(`Cannot read the JDK ${jdk} version:\n${versionOutput}`);

  const runs = [];
  for (const [name, flags] of Object.entries(collectors[jdk])) {
    runs.push({ name, flags, args: [] });
    if (stopTheWorld.has(name)) runs.push({ name: `${name}-full`, flags, args: ['full'] });
    // The default decorations (`-Xlog:gc`) are captured on JDK 21 only.
    if (jdk === '21') runs.push({ name: `${name}-default`, flags, args: [], selector: 'gc' });
  }

  for (const { name, flags, args, selector } of runs) {
    const file = `${name}.log`;
    const path = resolve(directory, file);
    const logging =
      jdk === '8'
        ? [...legacyDecorations, `-Xloggc:/out/${file}`]
        : [
            selector
              ? `-Xlog:${selector}:file=/out/${file}`
              : `-Xlog:gc*:file=/out/${file}:time,uptime,level,tags`,
          ];
    const javaArgs = [...flags, ...heap, ...logging];
    const command = `java ${javaArgs.join(' ')} -cp /tmp/classes AllocationWorkload ${args.join(' ')}`;
    const image = `eclipse-temurin:${jdk}-jdk`;

    const probe = inImage(jdk, `java ${[...flags, '-version'].join(' ')} 2>&1`);
    if (unsupported.test(probe.output)) {
      writeMeta(path, {
        tool: 'java',
        toolVersion,
        command: `docker run ${image} ${command.trim()}`,
        skipped: true,
        reason: probe.output.split(/\r?\n/)[0].trim(),
      });
      console.log(`jdk${jdk} ${name}: skipped (not supported)`);
      continue;
    }
    if (probe.status !== 0) throw new Error(`jdk${jdk} ${name}:\n${probe.output}`);

    const run = inImage(
      jdk,
      `mkdir /tmp/classes && javac -d /tmp/classes /src/AllocationWorkload.java && ${command} "$@"`,
      [],
      [`${source}:/src:ro`, `${directory}:/out`],
    );
    if (run.status !== 0) throw new Error(`jdk${jdk} ${name}:\n${run.output}`);
    writeMeta(path, {
      tool: 'java',
      toolVersion,
      command: `docker run ${resources.join(' ')} ${image} ${command.trim()}`,
    });
    console.log(`jdk${jdk} ${name}: ${statSync(path).size} bytes`);
  }
}
