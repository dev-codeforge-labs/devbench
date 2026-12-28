import { describe, expect, it } from 'vitest';
import { loadFixture, loadFixtureBytes } from '../../../../../test-support/fixtures';
import { ClassFileError, parseClassFile } from './class-file';

const releases = [8, 11, 17, 21];
const root = 'fixtures/class-inspector/release-';
function bytes(file: string, release = 21) {
  return loadFixtureBytes(root + release + '/' + file + '.class');
}
function captures(release: number) {
  return loadFixture(root + release + '/javap.txt')
    .replaceAll('\r', '')
    .split(/^Classfile /m)
    .slice(1)
    .map((block) => {
      const file = block.slice(0, block.indexOf('\n')).split('/release-' + release + '/')[1];
      return { file, block, data: loadFixtureBytes(root + release + '/' + file) };
    });
}

describe('class file', () => {
  it('maps --release 8, 11, 17, 21 fixtures to 52, 55, 61, 65', () => {
    expect(
      releases.map((release) => {
        const result = parseClassFile(bytes('demo/Sample', release));
        expect(result.javaVersion).toBe('Java ' + release);
        expect(result.preview).toBe(false);
        return result.major;
      }),
    ).toEqual([52, 55, 61, 65]);
  });

  it('reads legacy, current, newer and preview versions from a bounded view', () => {
    const data = bytes('demo/Sample');
    const storage = new Uint8Array(data.length + 20);
    storage.set(data, 10);
    const input = storage.subarray(10, -10);
    const view = new DataView(storage.buffer, 10);
    for (const [major, release] of [
      [45, '1.1'],
      [48, '1.4'],
      [49, '5'],
      [69, '25'],
      [70, '26'],
    ] as const) {
      view.setUint16(6, major);
      view.setUint16(4, 65535);
      expect(parseClassFile(input)).toMatchObject({
        javaVersion: 'Java ' + release,
        preview: true,
      });
    }
  });

  it('decodes record components and permitted subclasses', () => {
    for (const release of [17, 21]) {
      const pair = parseClassFile(bytes('demo/Pair', release));
      expect(pair.attributes.record).toMatchObject([
        {
          name: 'key',
          descriptor: 'Ljava/lang/Comparable;',
          type: 'java.lang.Comparable',
          attributes: { signature: 'TK;' },
        },
        {
          name: 'values',
          type: 'java.util.List',
          attributes: { signature: 'Ljava/util/List<TV;>;' },
        },
      ]);
      expect(parseClassFile(bytes('demo/Shape', release)).attributes.permittedSubclasses).toEqual([
        'demo/Shape$Circle',
        'demo/Shape$Rectangle',
        'demo/Shape$Freeform',
      ]);
    }
  });

  it('parses module-info requires and exports', () => {
    for (const release of [11, 17, 21]) {
      const result = parseClassFile(bytes('module-info', release));
      expect(result.superClass).toBeNull();
      expect(result.attributes.module).toMatchObject({
        name: 'demo.fixture',
        requires: [
          { name: 'java.base', flags: ['ACC_MANDATED'] },
          { name: 'java.logging', flags: ['ACC_TRANSITIVE'] },
        ],
        exports: [
          { package: 'demo', to: [] },
          { package: 'demo/spi', to: [] },
        ],
        opens: [{ package: 'demo/internal', to: ['java.logging'] }],
        uses: ['demo/spi/Greeter'],
        provides: [{ service: 'demo/spi/Greeter', with: ['demo/internal/DefaultGreeter'] }],
      });
    }
  });

  it('decodes method descriptors to readable signatures', () => {
    const sample = parseClassFile(bytes('demo/Sample'));
    expect(sample.methods.find((m) => m.name === 'join')).toMatchObject({
      descriptor: '([I[Ljava/lang/String;)[Ljava/lang/String;',
      signature: 'java.lang.String[] join(int[], java.lang.String[])',
      flags: ['ACC_PUBLIC', 'ACC_STATIC', 'ACC_VARARGS'],
    });
    expect(sample.fields.find((f) => f.name === 'matrix')?.signature).toBe('int[][] matrix');
    expect(sample.methods.find((m) => m.name === 'legacy')).toMatchObject({
      signature: 'void legacy(long, double, java.lang.Object[])',
      attributes: {
        deprecated: true,
        runtimeVisibleAnnotations: ['java.lang.Deprecated'],
        methodParameters: [{ name: 'first' }, { name: 'second' }, { name: 'rest' }],
      },
    });
  });

  it('preserves double-slot constants, nesting and unknown attribute sizes', () => {
    const sample = parseClassFile(bytes('demo/Sample'));
    expect(sample.constantPool.slice(75, 77)).toEqual([{ tag: 5, value: 1234567890123n }, null]);
    expect(sample.constantPool.slice(79, 81)).toEqual([{ tag: 6, value: Math.E }, null]);
    expect(sample.attributes.bootstrapMethodsCount).toBeGreaterThan(0);
    expect(sample.attributes.sourceFile).toBe('Sample.java');
    expect(sample.attributes.nestMembers).toContain('demo/Sample$1');
    expect(sample.fields.find((f) => f.name === 'RATIO')?.attributes.unknown).toContainEqual({
      name: 'ConstantValue',
      length: 2,
    });
    const nested = parseClassFile(bytes('demo/Sample$1')).attributes;
    expect(nested.nestHost).toBe('demo/Sample');
    expect(nested.enclosingMethod).toEqual({
      className: 'demo/Sample',
      method: { name: 'run', descriptor: '()V' },
    });
    expect(nested.innerClasses).toContainEqual(
      expect.objectContaining({ className: 'demo/Sample$1', innerName: null, outerClass: null }),
    );
  });

  it('reads modified UTF-8 null and surrogate pairs and locates malformed sequences', () => {
    const data = bytes('demo/Sample');
    const offset = Buffer.from(data).indexOf('Sample.java');
    expect(offset).toBeGreaterThan(0);
    data.set([0xc0, 0x80, 0xed, 0xa0, 0xbd, 0xed, 0xb8, 0x80, 97, 98, 99], offset);
    expect(parseClassFile(data).attributes.sourceFile).toBe('\u0000😀abc');
    data[offset + 4] = 0xff;
    expect(() => parseClassFile(data)).toThrowError(
      expect.objectContaining({ offset: offset + 4 }),
    );
  });

  it('truncated file gives an offset error, not a crash', () => {
    const data = bytes('demo/Sample');
    for (const end of [0, 1, 7, 9, 20, data.length - 1]) {
      expect(() => parseClassFile(data.subarray(0, end))).toThrowError(
        expect.objectContaining({ name: 'ClassFileError', offset: end }),
      );
    }
    data[10] = 2;
    expect(() => parseClassFile(data)).toThrowError(expect.objectContaining({ offset: 10 }));
  });

  it.each(releases)(
    'output matches javap -v on the fixtures for this/super/interfaces/flags (release %i)',
    (release) => {
      const fixtures = captures(release);
      expect(fixtures.length).toBe(release === 8 ? 8 : release === 11 ? 9 : 14);
      for (const { file, data, block } of fixtures) {
        const result = parseClassFile(data);
        const header = block.split('Constant pool:')[0];
        const flags = header.match(/flags: \(0x([0-9a-f]+)\) (.*)/i)!;
        const ref = (label: string) =>
          header.match(new RegExp(label + ': #\\d+ +// "?([^"\\s]+)'))?.[1] ?? null;
        const implemented = header.match(/ implements (.+)/)?.[1];
        expect(result.thisClass, file).toBe(ref('this_class'));
        expect(result.superClass, file).toBe(ref('super_class'));
        expect(result.accessFlags, file).toBe(parseInt(flags[1], 16));
        expect(result.flags, file).toEqual(flags[2].split(', '));
        expect(result.interfaces, file).toHaveLength(Number(header.match(/interfaces: (\d+)/)![1]));
        expect(result.interfaces, file).toEqual(
          implemented?.replaceAll('.', '/').split(', ') ?? [],
        );
      }
    },
  );

  it('handles 1,000 deterministic fixture truncations and bit flips', () => {
    const fixtures = releases.flatMap(captures);
    let state = 0xcafe;
    function random(limit: number) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return Math.floor((state / 2 ** 32) * limit);
    }
    for (let i = 0; i < 1000; i++) {
      const original = fixtures[random(fixtures.length)].data;
      const truncated = i % 2 === 0;
      const input = truncated ? original.subarray(0, random(original.length)) : original.slice();
      if (!truncated) input[random(input.length)] ^= 1 << random(8);
      try {
        parseClassFile(input);
      } catch (error) {
        expect(error).toBeInstanceOf(ClassFileError);
        const { offset } = error as ClassFileError;
        expect(offset).toBeGreaterThanOrEqual(0);
        expect(offset).toBeLessThanOrEqual(input.length);
        continue;
      }
      expect(truncated).toBe(false);
    }
  });
});
