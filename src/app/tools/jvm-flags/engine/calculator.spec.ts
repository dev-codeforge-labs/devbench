import { describe, expect, it } from 'vitest';
import {
  calculateSizing, collectors, workloads, type SizingInput, type SizingResult,
} from './calculator';
import { lintCommand } from './lint';

const base: SizingInput = {
  memory: 2048, cpus: 2, threads: 200, java: { major: 21 }, gc: 'auto', workload: 'web',
};
const total = ({ budget }: SizingResult) =>
  Object.values(budget!).reduce((sum, value) => sum + value, 0);

describe('JVM memory calculator', () => {
  it('2 GiB container web workload yields a heap within the expected bounds and a budget summing to the limit', () => {
    const result = calculateSizing(base);
    expect(result.budget!.heap).toBeGreaterThanOrEqual(1024);
    expect(result.budget!.heap).toBeLessThanOrEqual(1536);
    expect(result.budget!.threads).toBe(200);
    expect(total(result)).toBe(2048);
    expect(result.warnings).toEqual([]);
    expect(result.flags).toContainEqual(expect.stringMatching(/^-XX:MaxRAMPercentage=\d+\.\d\d$/));
  });

  it('sets the heap explicitly on small containers and on Java without container support', () => {
    const small = calculateSizing({ ...base, memory: 384, threads: 20 });
    expect(small.warnings).toEqual(['smallContainer']);
    expect(small.flags[0]).toBe(`-Xmx${small.budget!.heap}m`);
    const legacy = calculateSizing({ ...base, java: { major: 8, update: 181 } });
    expect(legacy.warnings).toEqual(['legacyContainer']);
    expect(legacy.flags[0]).toMatch(/^-Xmx/);
    expect(calculateSizing({ ...base, java: { major: 8, update: 191 } }).warnings).toEqual([]);
  });

  it('adjusts processors and rejects impossible input', () => {
    expect(calculateSizing({ ...base, cpus: 1.5 }).flags).toContain('-XX:ActiveProcessorCount=2');
    expect(calculateSizing({ ...base, threads: 5000 }).warnings).toEqual(['insufficientMemory']);
    expect(calculateSizing({ ...base, memory: Number.NaN }).warnings).toEqual(['invalidInput']);
  });

  it('only recommends flags the linter accepts, within the memory limit', () => {
    for (const major of [8, 11, 17, 21, 22, 23, 25]) {
      for (const gc of collectors) {
        for (const workload of workloads) {
          const result = calculateSizing({ ...base, cpus: 1.5, java: { major }, gc, workload });
          const label = `${major} ${gc} ${workload}`;
          expect(total(result), label).toBe(2048);
          const { rows } = lintCommand(result.flags.join(' '), { major });
          expect(rows, label).toHaveLength(result.flags.length);
          expect(rows.flatMap((row) => row.issues), label).toEqual([]);
        }
      }
    }
  });
});
