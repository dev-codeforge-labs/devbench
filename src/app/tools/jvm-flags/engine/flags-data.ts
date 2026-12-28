import type { JavaVersion } from './calculator';

type Category = 'memory' | 'gc' | 'runtime' | 'diagnostics' | 'compiler' | 'launcher';
type FlagType = 'bool' | 'size' | 'number' | 'string';

interface Lifecycle {
  since8Update?: number;
  deprecated?: number;
  obsolete?: number;
  expired?: number;
  linuxOnly?: boolean;
}

export interface FlagDefinition extends Lifecycle {
  name: string;
  descriptionKey: string;
  category: Category;
  type: FlagType;
  introduced: number;
}

const container = { since8Update: 191 };
const containerLinux = { ...container, linuxOnly: true };
const perm = { obsolete: 8, expired: 17 };
const parallelOld = { deprecated: 14, obsolete: 15, expired: 16 };
const cmsMain = { deprecated: 9, obsolete: 14, expired: 15 };
const cms = { obsolete: 14, expired: 15 };
const zgen = { deprecated: 23, obsolete: 24 };
const scavenge = { obsolete: 23, expired: 24 };
const cgroup = { since8Update: 131, deprecated: 10, expired: 11 };
const biased = { deprecated: 15, obsolete: 18, expired: 19 };
const jfr = { since8Update: 262 };
const compressedClasses = { deprecated: 25 };
const oom = { since8Update: 92 };
const legacyGc = { deprecated: 9 };
const oldGcLogging = { expired: 9 };

function flag(
  name: string,
  category: Category,
  type: FlagType,
  introduced = 8,
  lifecycle: Lifecycle = {},
): FlagDefinition {
  return { name, descriptionKey: `jvm-flags.flag.${name}`, category, type, introduced, ...lifecycle };
}

// Java 8 is the catalogue baseline. Entries already present then use 8 as their lower bound.
export const flagsData: readonly FlagDefinition[] = [
  // Memory
  flag('InitialHeapSize', 'memory', 'size'),
  flag('MaxHeapSize', 'memory', 'size'),
  flag('MinHeapSize', 'memory', 'size', 13),
  flag('SoftMaxHeapSize', 'memory', 'size', 13),
  flag('MaxRAM', 'memory', 'size'),
  // JDK-8146115; backported to 8u191.
  flag('InitialRAMPercentage', 'memory', 'number', 10, container),
  // JDK-8146115; backported to 8u191.
  flag('MinRAMPercentage', 'memory', 'number', 10, container),
  // JDK-8146115; backported to 8u191.
  flag('MaxRAMPercentage', 'memory', 'number', 10, container),
  flag('NewSize', 'memory', 'size'),
  flag('MaxNewSize', 'memory', 'size'),
  flag('NewRatio', 'memory', 'number'),
  flag('SurvivorRatio', 'memory', 'number'),
  flag('TargetSurvivorRatio', 'memory', 'number'),
  flag('MaxTenuringThreshold', 'memory', 'number'),
  flag('AlwaysPreTouch', 'memory', 'bool'),
  flag('UseCompressedOops', 'memory', 'bool'),
  // JDK-8350753: deprecated in 25.
  flag('UseCompressedClassPointers', 'memory', 'bool', 8, compressedClasses),
  flag('ObjectAlignmentInBytes', 'memory', 'number'),
  flag('MetaspaceSize', 'memory', 'size'),
  flag('MaxMetaspaceSize', 'memory', 'size'),
  flag('CompressedClassSpaceSize', 'memory', 'size'),
  flag('MaxDirectMemorySize', 'memory', 'size'),
  flag('ThreadStackSize', 'memory', 'number'),
  flag('MinHeapFreeRatio', 'memory', 'number'),
  flag('MaxHeapFreeRatio', 'memory', 'number'),
  flag('UseLargePages', 'memory', 'bool'),
  // JEP 122 removed the permanent generation in 8. JDK-8236225 expired the ignored options in 17.
  flag('PermSize', 'memory', 'size', 1, perm),
  // JEP 122 removed the permanent generation in 8. JDK-8236225 expired the ignored options in 17.
  flag('MaxPermSize', 'memory', 'size', 1, perm),
  // Gc
  flag('UseSerialGC', 'gc', 'bool'),
  flag('UseParallelGC', 'gc', 'bool'),
  // JEP 366 and JDK-8235860: deprecated in 14, obsolete in 15, expired in 16.
  flag('UseParallelOldGC', 'gc', 'bool', 8, parallelOld),
  flag('UseG1GC', 'gc', 'bool'),
  // JEP 291 and JEP 363 (JDK-8229049): deprecated in 9, obsolete in 14, expired in 15.
  flag('UseConcMarkSweepGC', 'gc', 'bool', 8, cmsMain),
  // JEP 363 (JDK-8229049): CMS tuning flags were obsolete in 14 and expired in 15.
  flag('CMSInitiatingOccupancyFraction', 'gc', 'number', 8, cms),
  // JEP 363 (JDK-8229049): CMS tuning flags were obsolete in 14 and expired in 15.
  flag('UseCMSInitiatingOccupancyOnly', 'gc', 'bool', 8, cms),
  // JEP 363 (JDK-8229049): CMS tuning flags were obsolete in 14 and expired in 15.
  flag('CMSClassUnloadingEnabled', 'gc', 'bool', 8, cms),
  flag('UseZGC', 'gc', 'bool', 11),
  // JEP 474 and JEP 490: deprecated in 23, obsolete in 24, accepted and ignored afterward.
  flag('ZGenerational', 'gc', 'bool', 21, zgen),
  flag('ZUncommit', 'gc', 'bool', 13),
  flag('ZUncommitDelay', 'gc', 'number', 13),
  flag('UseShenandoahGC', 'gc', 'bool', 12),
  flag('ParallelGCThreads', 'gc', 'number'),
  flag('ConcGCThreads', 'gc', 'number'),
  flag('MaxGCPauseMillis', 'gc', 'number'),
  flag('GCTimeRatio', 'gc', 'number'),
  flag('DisableExplicitGC', 'gc', 'bool'),
  flag('ExplicitGCInvokesConcurrent', 'gc', 'bool'),
  flag('UseStringDeduplication', 'gc', 'bool'),
  flag('StringDeduplicationAgeThreshold', 'gc', 'number'),
  flag('ParallelRefProcEnabled', 'gc', 'bool'),
  flag('G1HeapRegionSize', 'gc', 'size'),
  flag('G1ReservePercent', 'gc', 'number'),
  flag('G1HeapWastePercent', 'gc', 'number'),
  flag('G1NewSizePercent', 'gc', 'number'),
  flag('G1MaxNewSizePercent', 'gc', 'number'),
  flag('InitiatingHeapOccupancyPercent', 'gc', 'number'),
  flag('G1UseAdaptiveIHOP', 'gc', 'bool', 9),
  flag('G1MixedGCCountTarget', 'gc', 'number'),
  flag('G1MixedGCLiveThresholdPercent', 'gc', 'number'),
  flag('UseNUMA', 'gc', 'bool'),
  // JDK-8330670: obsolete in 23 and expired in 24.
  flag('ScavengeBeforeFullGC', 'gc', 'bool', 8, scavenge),
  // Runtime
  // JDK-8146115; backported to 8u191.
  flag('ActiveProcessorCount', 'runtime', 'number', 10, container),
  // JDK-8146115; backported to 8u191. The flag is compiled only on Linux.
  flag('UseContainerSupport', 'runtime', 'bool', 10, containerLinux),
  // JDK-8170888 (8u131 / 9); JDK-8146115 deprecated it in 10; JDK-8194086 removed it in 11.
  flag('UseCGroupMemoryLimitForHeap', 'runtime', 'bool', 8, cgroup),
  flag('AlwaysActAsServerClassMachine', 'runtime', 'bool'),
  // JEP 374 and JDK-8256425: deprecated in 15, obsolete in 18, expired in 19.
  flag('UseBiasedLocking', 'runtime', 'bool', 8, biased),
  // JEP 374 and JDK-8256425: deprecated in 15, obsolete in 18, expired in 19.
  flag('BiasedLockingStartupDelay', 'runtime', 'number', 8, biased),
  flag('ClassUnloading', 'runtime', 'bool'),
  flag('ClassUnloadingWithConcurrentMark', 'runtime', 'bool'),
  flag('MaxJavaStackTraceDepth', 'runtime', 'number'),
  flag('OmitStackTraceInFastThrow', 'runtime', 'bool'),
  flag('UsePerfData', 'runtime', 'bool'),
  flag('UseTLAB', 'runtime', 'bool'),
  flag('ResizeTLAB', 'runtime', 'bool'),
  flag('TLABSize', 'runtime', 'size'),
  flag('PerfDisableSharedMem', 'runtime', 'bool'),
  flag('SafepointTimeout', 'runtime', 'bool'),
  flag('SafepointTimeoutDelay', 'runtime', 'number'),
  flag('NativeMemoryTracking', 'runtime', 'string'),
  // Diagnostics
  flag('HeapDumpOnOutOfMemoryError', 'diagnostics', 'bool'),
  flag('HeapDumpPath', 'diagnostics', 'string'),
  // JDK-8138745: backported to 8u92.
  flag('ExitOnOutOfMemoryError', 'diagnostics', 'bool', 8, oom),
  // JDK-8138745: backported to 8u92.
  flag('CrashOnOutOfMemoryError', 'diagnostics', 'bool', 8, oom),
  flag('OnOutOfMemoryError', 'diagnostics', 'string'),
  flag('OnError', 'diagnostics', 'string'),
  flag('ErrorFile', 'diagnostics', 'string'),
  flag('CreateCoredumpOnCrash', 'diagnostics', 'bool', 9),
  flag('ShowCodeDetailsInExceptionMessages', 'diagnostics', 'bool', 14),
  // JEP 271: deprecated in 9 and mapped to unified logging.
  flag('PrintGC', 'diagnostics', 'bool', 8, legacyGc),
  // JEP 271: deprecated in 9 and mapped to unified logging.
  flag('PrintGCDetails', 'diagnostics', 'bool', 8, legacyGc),
  // JEP 271: standalone logging options were removed in 9.
  flag('PrintGCTimeStamps', 'diagnostics', 'bool', 8, oldGcLogging),
  // JEP 271: standalone logging options were removed in 9.
  flag('PrintGCDateStamps', 'diagnostics', 'bool', 8, oldGcLogging),
  // JEP 271: standalone logging options were removed in 9.
  flag('PrintTenuringDistribution', 'diagnostics', 'bool', 8, oldGcLogging),
  // JEP 271: standalone logging options were removed in 9.
  flag('UseGCLogFileRotation', 'diagnostics', 'bool', 8, oldGcLogging),
  // JEP 271: standalone logging options were removed in 9.
  flag('NumberOfGCLogFiles', 'diagnostics', 'number', 8, oldGcLogging),
  // JEP 271: standalone logging options were removed in 9.
  flag('GCLogFileSize', 'diagnostics', 'size', 8, oldGcLogging),
  flag('PrintFlagsFinal', 'diagnostics', 'bool'),
  flag('UnlockDiagnosticVMOptions', 'diagnostics', 'bool'),
  flag('UnlockExperimentalVMOptions', 'diagnostics', 'bool'),
  // JEP 328; JDK-8223147 backported Flight Recorder to 8u262.
  flag('StartFlightRecording', 'diagnostics', 'string', 11, jfr),
  flag('FlightRecorderOptions', 'diagnostics', 'string'),
  // Compiler
  flag('TieredCompilation', 'compiler', 'bool'),
  flag('TieredStopAtLevel', 'compiler', 'number'),
  flag('CompileThreshold', 'compiler', 'number'),
  flag('CompileThresholdScaling', 'compiler', 'number', 9),
  flag('CICompilerCount', 'compiler', 'number'),
  flag('UseCodeCacheFlushing', 'compiler', 'bool'),
  flag('ReservedCodeCacheSize', 'compiler', 'size'),
  flag('InitialCodeCacheSize', 'compiler', 'size'),
  flag('PrintCompilation', 'compiler', 'bool'),
  flag('PrintInlining', 'compiler', 'bool'),
  flag('LogCompilation', 'compiler', 'bool'),
  flag('SegmentedCodeCache', 'compiler', 'bool', 9),
  flag('BackgroundCompilation', 'compiler', 'bool'),
  flag('MaxInlineSize', 'compiler', 'number'),
  flag('DoEscapeAnalysis', 'compiler', 'bool'),
  // Launcher
  flag('property', 'launcher', 'string'),
  flag('Xss', 'launcher', 'size'),
  flag('Xlog', 'launcher', 'string', 9),
  // JEP 271: deprecated in 9 and mapped to unified logging.
  flag('Xloggc', 'launcher', 'string', 8, legacyGc),
  flag('classpath', 'launcher', 'string'),
  flag('modulePath', 'launcher', 'string', 9),
  flag('jar', 'launcher', 'string'),
  flag('module', 'launcher', 'string', 9),
  flag('javaAgent', 'launcher', 'string'),
  flag('agentLib', 'launcher', 'string'),
  flag('agentPath', 'launcher', 'string'),
  flag('addOpens', 'launcher', 'string', 9),
  flag('addExports', 'launcher', 'string', 9),
  flag('enablePreview', 'launcher', 'bool', 12),
  flag('argfile', 'launcher', 'string', 9),
  flag('assertions', 'launcher', 'bool'),
  flag('version', 'launcher', 'bool'),
];

export const flagsByName = new Map(flagsData.map((entry) => [entry.name, entry]));

export function flagStatus(flag: FlagDefinition, { major, update }: JavaVersion) {
  if (major === 8 && flag.since8Update !== undefined) {
    if ((update ?? Number.POSITIVE_INFINITY) < flag.since8Update) return 'unavailable';
  } else if (major < flag.introduced) {
    return 'unavailable';
  }
  if (flag.expired !== undefined && major >= flag.expired) return 'expired';
  if (flag.obsolete !== undefined && major >= flag.obsolete) return 'obsolete';
  if (flag.deprecated !== undefined && major >= flag.deprecated) return 'deprecated';
  return 'available';
}
