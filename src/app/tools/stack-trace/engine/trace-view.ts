import { frameClassifier, guessUserPackage } from './classify';
import { collapseFrames, type FrameRow } from './collapse';
import type { ClassificationOptions } from './log-mode';
import { extractTraces, rootFirst, type JavaException } from './parse';

export interface ExceptionView {
  className: string;
  message: string;
  frames: FrameRow[];
  depth: number;
  relation: 'root' | 'wrapper' | 'suppressed' | 'circular';
  missingFrames?: number;
}

export function analyzeTrace(
  text: string,
  { userPrefixes, frameworkPrefixes }: ClassificationOptions,
  progress?: (fraction: number) => void,
): { exceptions: ExceptionView[]; inferredPackage?: string } {
  const trace = extractTraces(text, progress).next().value;
  if (!trace) return { exceptions: [] };
  const inferredPackage = userPrefixes.length
    ? undefined
    : guessUserPackage([trace.exception], frameworkPrefixes);
  const user = inferredPackage === undefined ? userPrefixes : [inferredPackage];
  const classify = frameClassifier(user, frameworkPrefixes);
  const exceptions: ExceptionView[] = [];
  const pending: { exception: JavaException; depth: number; isRoot: boolean }[] = [];
  const push = (exception: JavaException, depth: number) => {
    const chain = rootFirst(exception);
    for (let i = chain.length - 1; i >= 0; i--) {
      pending.push({ exception: chain[i], depth, isRoot: i === 0 });
    }
  };
  push(trace.exception, 0);
  while (pending.length) {
    const { exception, depth, isRoot } = pending.pop()!;
    exceptions.push({
      className: exception.className,
      message: exception.message,
      frames: collapseFrames(exception.frames, classify),
      depth,
      relation: exception.circular
        ? 'circular'
        : depth
          ? 'suppressed'
          : isRoot
            ? 'root'
            : 'wrapper',
      missingFrames: exception.missingFrames,
    });
    const children = [...exception.suppressed, ...(exception.circularReferences ?? [])];
    for (let i = children.length - 1; i >= 0; i--) push(children[i], depth + 1);
  }
  return { exceptions, inferredPackage };
}
