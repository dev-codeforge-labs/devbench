// Builds the class file and JAR fixtures. Needs Docker (eclipse-temurin:21-jdk), a local Maven and
// a JDK 21 for the Spring Boot fat JAR.
// Usage (from the repository root): node fixtures/generators/classes/generate.mjs
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const source = resolve('fixtures/generators/classes/src');
const destination = resolve('fixtures/class-inspector');
const image = 'eclipse-temurin:21-jdk';
const releases = [8, 11, 17, 21];

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')}:\n${result.stdout}${result.stderr}`);
  }
  return result.stdout + result.stderr;
}

/** Sources per release: modules need Java 9, records and sealed types need Java 17. */
function sources(release) {
  const dirs = release >= 17 ? '/src/common /src/modern' : '/src/common';
  const module = release >= 9 ? ' /src/module/module-info.java' : '';
  return `$(find ${dirs} -name '*.java' | sort)${module}`;
}

const javacCommand = (release) =>
  `javac --release ${release} -encoding UTF-8 -parameters -d /out/release-${release}`;
const signCommand =
  'jarsigner -keystore <throw-away keystore> -storepass <random> signed.jar fixture';

const script = [
  'set -e',
  'cd /tmp',
  ...releases.flatMap((release) => [
    `${javacCommand(release)} ${sources(release)}`,
    `(cd /out/release-${release} && javap -v -p $(find . -name '*.class' | sort | sed 's|^./||') > javap.txt)`,
  ]),
  'mkdir -p /out/jars mr-base mr-17 mr-21',
  "printf 'Implementation-Title: DevBench class inspector fixture with a manifest line long enough to be continued\\nImplementation-Version: 1.0.0\\n\\nName: demo/\\nSealed: false\\n' > manifest.txt",
  'jar --create --file /out/jars/plain.jar --manifest manifest.txt -C /out/release-17 demo -C /out/release-17 module-info.class',
  'javac --release 8 -d mr-base /src/mr/base/demo/Platform.java',
  'javac --release 17 -d mr-17 /src/mr/17/demo/Platform.java',
  'javac --release 21 -d mr-21 /src/mr/21/demo/Platform.java',
  'cp -r /out/release-8/demo/. mr-base/demo/',
  'jar --create --file /out/jars/multi-release.jar -C mr-base demo --release 17 -C mr-17 demo --release 21 -C mr-21 demo',
  'cp /out/jars/plain.jar /out/jars/signed.jar',
  'keytool -genkeypair -keystore throwaway.p12 -storetype PKCS12 -storepass "$STORE_PASSWORD" -alias fixture -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=DevBench Fixture"',
  'jarsigner -keystore throwaway.p12 -storepass "$STORE_PASSWORD" /out/jars/signed.jar fixture',
  'jarsigner -verify /out/jars/signed.jar',
].join('\n');

function files(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

function writeMeta(path, tool, toolVersion, command) {
  const meta = {
    tool,
    toolVersion,
    command,
    producedAt: new Date().toISOString(),
    synthetic: false,
  };
  writeFileSync(`${path}.meta.json`, `${JSON.stringify(meta, null, 2)}\n`);
}

const jdkVersion = run('docker', ['run', '--rm', image, 'java', '-version']).match(
  /version "([^"]+)"/,
)?.[1];
if (!jdkVersion) throw new Error('Cannot read the JDK version');

rmSync(destination, { recursive: true, force: true });
mkdirSync(destination, { recursive: true });
run(
  'docker',
  [
    'run',
    '--rm',
    '-e',
    'STORE_PASSWORD',
    '-v',
    `${source}:/src:ro`,
    '-v',
    `${destination}:/out`,
    image,
    'sh',
    '-c',
    script,
  ],
  { env: { ...process.env, STORE_PASSWORD: randomBytes(24).toString('base64url') } },
);

for (const release of releases) {
  for (const path of files(join(destination, `release-${release}`))) {
    const javap = path.endsWith('javap.txt');
    writeMeta(
      path,
      javap ? 'javap' : 'javac',
      jdkVersion,
      javap
        ? `docker run ${image} javap -v -p <every class of release-${release}>`
        : `docker run ${image} ${javacCommand(release)} <sources in fixtures/generators/classes/src>`,
    );
  }
}
const jars = join(destination, 'jars');
writeMeta(
  join(jars, 'plain.jar'),
  'jar',
  jdkVersion,
  `docker run ${image} jar --create (release-17)`,
);
writeMeta(
  join(jars, 'multi-release.jar'),
  'jar',
  jdkVersion,
  `docker run ${image} jar --create -C mr-base demo --release 17 -C mr-17 demo --release 21 -C mr-21 demo`,
);
writeMeta(join(jars, 'signed.jar'), 'jarsigner', jdkVersion, `docker run ${image} ${signCommand}`);

// The Spring Boot fat JAR is built from a copy of the thread fixtures project (no target/ here).
const work = mkdtempSync(join(tmpdir(), 'devbench-fatjar-'));
try {
  cpSync(resolve('fixtures/generators/threads/springboot'), work, {
    recursive: true,
    filter: (path) => !path.endsWith('target'),
  });
  // `mvn` is a batch file on Windows, so it needs a shell. The arguments are constants.
  const windows = process.platform === 'win32';
  const maven = (args) => run(`mvn ${args}`, [], { cwd: work, shell: windows || '/bin/sh' });
  maven('-B -q clean package -DskipTests');
  const mavenVersion = maven('-v').match(/Apache Maven (\S+)/)?.[1];
  const fatJar = join(jars, 'spring-boot-fat.jar');
  copyFileSync(join(work, 'target', 'stacktrace-log-1.0.0.jar'), fatJar);
  writeMeta(
    fatJar,
    'spring-boot-maven-plugin',
    '3.5.0',
    `mvn -B clean package -DskipTests (fixtures/generators/threads/springboot, Maven ${mavenVersion})`,
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
