export const collectors = ['auto', 'G1', 'ZGC', 'Parallel', 'Serial'] as const;
export const workloads = ['web', 'batch', 'lowLatency'] as const;
export type Collector = (typeof collectors)[number];
export type Workload = (typeof workloads)[number];

export interface JavaVersion {
  major: number;
  update?: number;
}

export interface SizingInput {
  memory: number;
  cpus: number;
  threads: number;
  java: JavaVersion;
  gc: Collector;
  workload: Workload;
}

export const budgetParts = ['heap', 'metaspace', 'codeCache', 'threads', 'direct', 'native'] as const;
type Budget = Record<(typeof budgetParts)[number], number>;
type Warning = 'smallContainer' | 'legacyContainer' | 'zgcUnavailable' | 'zgcExperimental'
  | 'insufficientMemory' | 'invalidInput';

export interface SizingResult {
  budget?: Budget;
  flags: string[];
  warnings: Warning[];
  stackKiB?: number;
}

// Each profile sets a starting share of the container budget and a floor in MiB.
const profiles = {
  web: { metaspace: [0.09, 64], codeCache: [0.06, 32], direct: [0.08, 16], native: [0.12, 32] },
  batch: { metaspace: [0.06, 48], codeCache: [0.04, 32], direct: [0.05, 16], native: [0.1, 32] },
  lowLatency: { metaspace: [0.08, 64], codeCache: [0.06, 32], direct: [0.1, 24], native: [0.16, 48] },
} as const;

export function validJavaVersion(java: JavaVersion): boolean {
  return Number.isInteger(java.major) && java.major >= 8 && java.major <= 25
    && (java.update === undefined || (Number.isSafeInteger(java.update) && java.update >= 0));
}

export function calculateSizing(input: SizingInput): SizingResult {
  const { memory, cpus, threads, java, workload } = input;
  let { gc } = input;
  const flags: string[] = [];
  const warnings: Warning[] = [];
  if (!Number.isSafeInteger(memory) || memory <= 0 || !Number.isFinite(cpus) || cpus <= 0
    || cpus > 2_147_483_647 || !Number.isSafeInteger(threads) || threads < 1
    || !validJavaVersion(java) || !collectors.includes(gc) || !workloads.includes(workload)) {
    return { flags, warnings: ['invalidInput'] };
  }
  const old8 = java.major === 8 && (java.update ?? 191) < 191;
  const containerAware = !old8 && java.major !== 9;
  if (!containerAware) warnings.push('legacyContainer');
  if (memory < 512) warnings.push('smallContainer');
  if (gc === 'ZGC' && java.major < 11) {
    warnings.push('zgcUnavailable');
    gc = 'G1';
  }

  const profile = profiles[workload];
  const reserve = ([ratio, floor]: readonly [number, number]) =>
    Math.max(floor, Math.ceil(memory * ratio));
  const stackKiB = memory < 512 ? 512 : 1024;
  const threadMemory = Math.ceil(threads / (1024 / stackKiB));
  const metaspace = reserve(profile.metaspace);
  const codeCache = reserve(profile.codeCache);
  const direct = reserve(profile.direct);
  const native = reserve(profile.native) + (gc === 'ZGC' ? Math.ceil(memory * 0.03) : 0);
  const heap = memory - metaspace - codeCache - direct - threadMemory - native;
  if (heap < 64 || (gc === 'ZGC' && heap < 128)) {
    return { flags, warnings: [...warnings, 'insufficientMemory'] };
  }

  const budget = { heap, metaspace, codeCache, threads: threadMemory, direct, native };
  // Avoid the small-heap ergonomics and the explicit size/percentage conflict.
  const percentage = Math.floor((heap / memory) * 10_000) / 100;
  flags.push(containerAware && memory >= 512 && percentage > 0
    ? `-XX:MaxRAMPercentage=${percentage.toFixed(2)}`
    : `-Xmx${heap}m`);
  flags.push(
    `-XX:MaxMetaspaceSize=${metaspace}m`,
    `-XX:ReservedCodeCacheSize=${codeCache}m`,
    `-XX:MaxDirectMemorySize=${direct}m`,
    `-Xss${stackKiB}k`,
  );
  // The processor-count override was added with the container-awareness changes.
  if (containerAware && !Number.isInteger(cpus)) {
    flags.push(`-XX:ActiveProcessorCount=${Math.ceil(cpus)}`);
  }
  if (gc === 'ZGC' && java.major < 15) {
    warnings.push('zgcExperimental');
    flags.push('-XX:+UnlockExperimentalVMOptions');
  }
  if (gc !== 'auto') flags.push(`-XX:+Use${gc}GC`.replace('UseZGCGC', 'UseZGC'));
  if (gc === 'ZGC' && java.major >= 21 && java.major < 23) flags.push('-XX:+ZGenerational');
  return { budget, flags, warnings, stackKiB };
}
