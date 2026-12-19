import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadFixture } from './fixtures';

interface GcMetadata {
  command: string;
  toolVersion: string;
  skipped?: boolean;
  reason?: string;
}

const STOP_THE_WORLD = ['g1', 'g1-full', 'parallel', 'parallel-full'];
const UNIFIED = [...STOP_THE_WORLD, 'serial', 'serial-full', 'zgc', 'shenandoah'];
const DEFAULT_DECORATIONS = ['g1', 'parallel', 'serial', 'zgc', 'zgc-generational', 'shenandoah'];

const EXPECTED: Record<string, string[]> = {
  '8': [...STOP_THE_WORLD, 'cms', 'cms-full'],
  '11': UNIFIED,
  '17': UNIFIED,
  '21': [...UNIFIED, 'zgc-generational', ...DEFAULT_DECORATIONS.map((name) => `${name}-default`)],
  '25': [...UNIFIED, 'zgc-generational'],
};

/** Combinations the JDK image cannot run; they have a meta file and no log. */
const SKIPPED = new Set(['25/zgc']);

const BANNERS: Record<string, string> = {
  g1: 'Using G1',
  parallel: 'Using Parallel',
  serial: 'Using Serial',
  zgc: 'Using The Z Garbage Collector',
  shenandoah: 'Using Shenandoah',
};

const LEGACY_FLAGS: Record<string, string> = {
  g1: '-XX:+UseG1GC',
  parallel: '-XX:+UseParallelGC',
  cms: '-XX:+UseConcMarkSweepGC',
};

describe('GC log fixtures', () => {
  for (const [jdk, names] of Object.entries(EXPECTED)) {
    it(`each expected collector/JDK combination exists (jdk${jdk})`, () => {
      for (const name of names) {
        const path = `fixtures/gc-log/jdk${jdk}/${name}.log`;
        const meta = JSON.parse(loadFixture(`${path}.meta.json`)) as GcMetadata;
        expect(meta.toolVersion, path).toMatch(
          jdk === '8' ? /^1\.8\./ : new RegExp(`^${jdk}[."]?`),
        );

        if (SKIPPED.has(`${jdk}/${name}`)) {
          expect(meta.skipped, path).toBe(true);
          expect(meta.reason, path).toBeTruthy();
          expect(existsSync(path), path).toBe(false);
          continue;
        }
        expect(meta.skipped, path).toBeUndefined();
        const log = loadFixture(path);
        const collector = name.replace(/-(full|default|generational)/g, '');

        if (jdk === '8') {
          expect(log, path).toContain(LEGACY_FLAGS[collector]);
          expect(log, path).toContain('[Times: user=');
          expect(log, path).toContain('Desired survivor size');
        } else {
          expect(log, path).toContain(BANNERS[collector]);
          if (name.endsWith('-default')) {
            expect(log, path).toMatch(/^\[\d+\.\d+s\]\[info\]\[gc\s*\]/m);
          } else {
            expect(log, path).toMatch(/^\[\d{4}-\d\d-\d\dT[^\]]+\]\[\d+\.\d+s\]\[info\]\[gc/m);
          }
        }
        if (name.endsWith('-full')) {
          expect(log, path).toMatch(/Pause Full|\[Full GC|concurrent mode failure/);
        }
      }
    });
  }
});
