// Pass MAJOR=PATH to capture with an equivalent local HotSpot runtime.
// Without overrides, use local Java 21 and the Temurin Docker images for the other releases.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const overrides = new Map(process.argv.slice(2).map((arg) => {
  const [major, ...path] = arg.split('=');
  return [Number(major), path.join('=')];
}));
const output = new URL('../../jvm-flags/', import.meta.url);
mkdirSync(output, { recursive: true });

for (const major of [8, 11, 17, 21, 25]) {
  const local = overrides.get(major);
  const executable = local || (major === 21 ? 'java' : 'docker');
  const prefix = local || major === 21 ? [] : ['run', '--rm', `eclipse-temurin:${major}-jdk`, 'java'];
  const args = [...prefix, '-XX:+UnlockDiagnosticVMOptions', '-XX:+UnlockExperimentalVMOptions',
    '-XX:+PrintFlagsFinal', '-version'];
  const { status, error, stdout, stderr } = spawnSync(executable, args, { encoding: 'utf8' });
  if (status !== 0) throw error ?? new Error(stderr);

  const version = stderr.match(/version "([^"]+)"/)?.[1];
  if (!version || Number(version.replace(/^1\./, '').split(/[._]/)[0]) !== major) {
    throw new Error(`Expected Java ${major}, received ${stderr}`);
  }
  const path = `jdk${major}.txt`;
  writeFileSync(new URL(path, output), (stdout + stderr).replaceAll('\r\n', '\n'));
  writeFileSync(new URL(`${path}.meta.json`, output), JSON.stringify({
    command: [local ? 'java' : executable, ...args].join(' '),
    tool: 'java',
    toolVersion: version,
    producedAt: new Date().toISOString(),
    synthetic: false,
    platform: prefix.length ? 'linux' : process.platform,
  }, null, 2) + '\n');
}
