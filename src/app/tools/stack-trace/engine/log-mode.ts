import { frameClassifier, guessUserPackage } from './classify';
import { extractTraces, type JavaException } from './parse';

export interface TraceGroup {
  className: string;
  frames: string[];
  count: number;
  firstTimestamp?: string;
  lastTimestamp?: string;
}

export interface ClassificationOptions {
  userPrefixes: readonly string[];
  frameworkPrefixes: readonly string[];
}

export interface LogAnalysis {
  total: number;
  groups: TraceGroup[];
  inferredPackage?: string;
}

function* exceptionsIn(
  text: string,
  progress: (fraction: number) => void,
): Generator<JavaException> {
  for (const { exception } of extractTraces(text, progress)) yield exception;
}

export function analyzeLog(
  text: string,
  { userPrefixes, frameworkPrefixes }: ClassificationOptions,
  frameCount: number,
  progress: (fraction: number) => void = () => {},
): LogAnalysis {
  const auto = !userPrefixes.length;
  const inferredPackage = auto
    ? guessUserPackage(
        exceptionsIn(text, (fraction) => progress(fraction / 2)),
        frameworkPrefixes,
      )
    : undefined;
  const user = inferredPackage === undefined ? userPrefixes : [inferredPackage];
  const classify = frameClassifier(user, frameworkPrefixes);
  const groups = new Map<string, TraceGroup>();
  let total = 0;
  for (const { exception, timestamp } of extractTraces(text, (fraction) =>
    progress(auto ? (1 + fraction) / 2 : fraction),
  )) {
    total++;
    const frames: string[] = [];
    for (const frame of exception.frames) {
      if (classify(frame) !== 'user') continue;
      frames.push(frame.className + '.' + frame.methodName + '(' + frame.location + ')');
      if (frames.length === frameCount) break;
    }
    const key = JSON.stringify([exception.className, ...frames]);
    let group = groups.get(key);
    if (!group) {
      group = { className: exception.className, frames, count: 0 };
      groups.set(key, group);
    }
    group.count++;
    if (timestamp !== undefined) {
      group.firstTimestamp ??= timestamp;
      group.lastTimestamp = timestamp;
    }
  }

  return { total, groups: [...groups.values()].sort((a, b) => b.count - a.count), inferredPackage };
}
