// From the repository root: node fixtures/generators/threads/generate.mjs [jdk ...]
// Runs the scenarios on the local JDK 21 and on eclipse-temurin:8, 11, 17 and 25 (Docker),
// and captures jstack -l, jcmd Thread.print -l and (JDK 21+) jcmd Thread.dump_to_file -format=json.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SRC = resolve('fixtures/generators/threads');
const OUT = 'fixtures/threads';
const JDKS = ['8', '11', '17', '21', '25'];
const selected = process.argv.slice(2).length ? process.argv.slice(2) : JDKS;
const SCENARIOS = ['deadlock-sync', 'deadlock-lock', 'busy-pool', 'blocking-queue', 'stuck-loop'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed: ${r.stderr || r.error}`);
  return r.stdout;
};

function startDocker(jdk, program, arg) {
  const name = `devbench-threads-${jdk}-${Date.now()}`;
  const extra = Number(jdk) >= 21 ? ' /src/VirtualThreads.java' : '';
  run('docker', ['run', '-d', '--rm', '--name', name, '-v', `${SRC}:/src:ro`, `eclipse-temurin:${jdk}-jdk`, 'sh', '-c',
    `mkdir /tmp/c && javac -d /tmp/c /src/Scenarios.java /src/StackTraces.java${extra} && exec java -cp /tmp/c ${program} ${arg}`]);
  return {
    name,
    exec: (cmd, args) => run('docker', ['exec', name, cmd, ...args]),
    logs: () => spawnSync('docker', ['logs', name], { encoding: 'utf8' }).stdout ?? '',
    readFile: (file) => run('docker', ['exec', name, 'cat', file]),
    stop: () => spawnSync('docker', ['rm', '-f', name]),
    pid: '1',
  };
}

let localClasses;
function startLocal(program, arg) {
  if (!localClasses) {
    localClasses = mkdtempSync(join(tmpdir(), 'devbench-threads-'));
    run('javac', ['-d', localClasses, ...['Scenarios', 'StackTraces', 'VirtualThreads'].map((f) => join(SRC, f + '.java'))]);
  }
  const child = spawn('java', ['-cp', localClasses, program, arg], { stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  return {
    exec: (cmd, args) => run(cmd, args),
    logs: () => out,
    readFile: (file) => readFileSync(file, 'utf8'),
    stop: () => child.kill(),
    pid: String(child.pid),
  };
}

async function launch(jdk, program, arg) {
  const target = jdk === '21' ? startLocal(program, arg) : startDocker(jdk, program, arg);
  for (let i = 0; i < 120 && !target.logs().includes('READY'); i++) await sleep(500);
  if (!target.logs().includes('READY')) throw new Error(`${program} ${arg} on JDK ${jdk} did not become ready`);
  return target;
}

function version(jdk) {
  const r = jdk === '21' ? spawnSync('java', ['-version'], { encoding: 'utf8' }) : spawnSync('docker', ['run', '--rm', `eclipse-temurin:${jdk}-jdk`, 'java', '-version'], { encoding: 'utf8' });
  return r.stderr;
}

function write(name, content, command, toolVersion, tool) {
  writeFileSync(name, content);
  writeFileSync(name + '.meta.json', JSON.stringify({ tool, toolVersion, command, producedAt: new Date().toISOString(), synthetic: false }, null, 2) + '\n');
}

async function capture(jdk, dir, base, target, toolVersion, count) {
  for (let i = 1; i <= count; i++) {
    const suffix = count > 1 ? `.${i}` : '';
    const pid = target.pid;
    const where = jdk === '21' ? 'local JDK 21' : `eclipse-temurin:${jdk}-jdk`;
    const js = target.exec('jstack', ['-l', pid]);
    write(`${dir}/${base}${suffix}.jstack.txt`, js, `jstack -l <pid> (${where})`, toolVersion, 'jstack');
    const jc = target.exec('jcmd', [pid, 'Thread.print', '-l']);
    write(`${dir}/${base}${suffix}.jcmd.txt`, jc, `jcmd <pid> Thread.print -l (${where})`, toolVersion, 'jcmd');
    if (Number(jdk) >= 21) {
      const file = jdk === '21' ? join(tmpdir(), `devbench-dump-${Date.now()}-${i}.json`) : `/tmp/dump${i}.json`;
      target.exec('jcmd', [pid, 'Thread.dump_to_file', '-format=json', file]);
      write(`${dir}/${base}${suffix}.json`, target.readFile(file), `jcmd <pid> Thread.dump_to_file -format=json <file> (${where})`, toolVersion, 'jcmd');
      if (jdk === '21') rmSync(file, { force: true });
    }
    if (i < count) await sleep(2000);
  }
}

for (const jdk of selected) {
  const dir = `${OUT}/jdk${jdk}`;
  mkdirSync(dir, { recursive: true });
  const scenarios = SCENARIOS.map((s) => ['Scenarios', s, s]);
  if (Number(jdk) >= 21) scenarios.push(['VirtualThreads', '', 'virtual-threads']);
  for (const [program, arg, base] of scenarios) {
    const target = await launch(jdk, program, arg);
    try {
      const v = /version "([^"]+)"/.exec(version(jdk));
      const toolVersion = v ? v[1] : jdk;
      await capture(jdk, dir, base, target, toolVersion, base === 'stuck-loop' ? 3 : 1);
    } finally {
      target.stop();
    }
    console.log(`jdk${jdk} ${base} done`);
  }
}
localClasses && rmSync(localClasses, { recursive: true, force: true });
