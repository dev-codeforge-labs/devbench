import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { loadFixture, loadFixtureBytes } from './fixtures';

const ROOT = 'fixtures/class-inspector';
const MAJOR: Record<number, number> = { 8: 52, 11: 55, 17: 61, 21: 65 };

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function classFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.class'))
    .map((name) => join(directory, name));
}

/** Read every entry through the central directory, checking sizes and checksums. */
function unzip(bytes: Uint8Array): Map<string, Uint8Array> {
  const data = view(bytes);
  let end = bytes.length - 22;
  while (end >= 0 && data.getUint32(end, true) !== 0x06054b50) end--;
  expect(end).toBeGreaterThanOrEqual(0);

  const entries = new Map<string, Uint8Array>();
  let offset = data.getUint32(end + 16, true);
  for (let index = 0; index < data.getUint16(end + 10, true); index++) {
    expect(data.getUint32(offset, true)).toBe(0x02014b50);
    const method = data.getUint16(offset + 10, true);
    const checksum = data.getUint32(offset + 16, true);
    const compressedSize = data.getUint32(offset + 20, true);
    const size = data.getUint32(offset + 24, true);
    const nameLength = data.getUint16(offset + 28, true);
    const local = data.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));

    expect(data.getUint32(local, true), name).toBe(0x04034b50);
    const start = local + 30 + data.getUint16(local + 26, true) + data.getUint16(local + 28, true);
    const stored = bytes.subarray(start, start + compressedSize);
    expect([0, 8], name).toContain(method);
    const content = method === 0 ? stored : new Uint8Array(inflateRawSync(stored));
    expect(content.length, name).toBe(size);
    expect(crc32(content), name).toBe(checksum);
    entries.set(name, content);

    offset +=
      46 + nameLength + data.getUint16(offset + 30, true) + data.getUint16(offset + 32, true);
  }
  return entries;
}

describe('class and JAR fixtures', () => {
  it('class files start with CAFEBABE and jars are valid zips', () => {
    for (const [release, major] of Object.entries(MAJOR)) {
      const files = classFiles(`${ROOT}/release-${release}`);
      expect(files.length).toBeGreaterThanOrEqual(8);
      for (const file of files) {
        const data = view(loadFixtureBytes(file));
        expect(data.getUint32(0), file).toBe(0xcafebabe);
        expect(data.getUint16(6), file).toBe(major);
      }
    }

    for (const name of ['plain', 'multi-release', 'signed', 'spring-boot-fat']) {
      const entries = unzip(loadFixtureBytes(`${ROOT}/jars/${name}.jar`));
      expect(entries.has('META-INF/MANIFEST.MF'), name).toBe(true);
      const classes = [...entries].filter(([entry]) => entry.endsWith('.class'));
      expect(classes.length, name).toBeGreaterThan(0);
      for (const [entry, content] of classes) {
        expect(view(content).getUint32(0), `${name}: ${entry}`).toBe(0xcafebabe);
      }
    }
  });

  it('module-info and the Java 17 language features are present', () => {
    for (const release of [11, 17, 21]) {
      expect(classFiles(`${ROOT}/release-${release}`)).toContain(
        join(`${ROOT}/release-${release}`, 'module-info.class'),
      );
    }
    for (const release of [17, 21]) {
      const javap = loadFixture(`${ROOT}/release-${release}/javap.txt`);
      expect(javap).toContain('PermittedSubclasses:');
      expect(javap).toContain('Record:');
      expect(javap).toContain('NestMembers:');
      expect(javap).toContain('BootstrapMethods:');
    }
  });

  it('the multi-release, signed and Spring Boot JARs have their layouts', () => {
    const multiRelease = unzip(loadFixtureBytes(`${ROOT}/jars/multi-release.jar`));
    expect(new TextDecoder().decode(multiRelease.get('META-INF/MANIFEST.MF'))).toContain(
      'Multi-Release: true',
    );
    expect(multiRelease.has('META-INF/versions/17/demo/Platform.class')).toBe(true);
    expect(multiRelease.has('META-INF/versions/21/demo/Platform.class')).toBe(true);

    const signed = [...unzip(loadFixtureBytes(`${ROOT}/jars/signed.jar`)).keys()];
    expect(signed).toContain('META-INF/FIXTURE.SF');
    expect(signed).toContain('META-INF/FIXTURE.RSA');

    const fat = [...unzip(loadFixtureBytes(`${ROOT}/jars/spring-boot-fat.jar`)).keys()];
    expect(fat).toContain('BOOT-INF/classes/demo/Application.class');
    expect(fat.some((entry) => /^BOOT-INF\/lib\/spring-boot-.+\.jar$/.test(entry))).toBe(true);
  });
});
