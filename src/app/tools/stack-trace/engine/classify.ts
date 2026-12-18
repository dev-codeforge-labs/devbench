import type { JavaException, StackFrame } from './parse';

export const defaultFrameworkPrefixes = [
  'java',
  'jdk',
  'sun',
  'com.sun',
  'org.springframework',
  'org.apache.catalina',
  'org.apache.coyote',
  'org.apache.tomcat',
  'net.sf.cglib',
  'org.hibernate',
];

export type FrameKind = 'user' | 'framework' | 'other';
export type ClassifyFrame = (frame: StackFrame) => FrameKind;

export function parsePrefixes(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,]+/)
        .map((part) => part.replace(/\.+$/, ''))
        .filter(Boolean),
    ),
  ];
}

function matchesPrefix(className: string, prefix: string): boolean {
  return prefix ? className.startsWith(prefix + '.') : !className.includes('.');
}

export function isFrameworkFrame(frame: StackFrame, prefixes: readonly string[]): boolean {
  return (
    frame.className.includes('$$') ||
    /(?:^|\.)\$Proxy\d+$/.test(frame.className) ||
    prefixes.some((prefix) => matchesPrefix(frame.className, prefix))
  );
}

export function frameClassifier(
  user: readonly string[],
  framework: readonly string[],
): ClassifyFrame {
  return (frame) => {
    if (isFrameworkFrame(frame, framework)) return 'framework';
    return user.some((prefix) => matchesPrefix(frame.className, prefix)) ? 'user' : 'other';
  };
}

/** Count explicit frames once. Inherited tails repeat frames already counted in the enclosing trace. */
export function guessUserPackage(
  exceptions: Iterable<JavaException>,
  framework: readonly string[] = defaultFrameworkPrefixes,
): string | undefined {
  const counts = new Map<string, number>();
  for (const exception of exceptions) {
    const pending = [exception];
    const seen = new Set<StackFrame>();
    for (let item = pending.pop(); item; item = pending.pop()) {
      for (const frame of item.frames) {
        if (seen.has(frame) || isFrameworkFrame(frame, framework)) continue;
        seen.add(frame);
        const parts = frame.className.split('.');
        const packageLength = /^(?:com|org|net|io|dev|edu|gov)$/.test(parts[0]) ? 2 : 1;
        const root = parts.slice(0, Math.min(parts.length - 1, packageLength)).join('.');
        counts.set(root, (counts.get(root) ?? 0) + 1);
      }
      for (const child of item.suppressed) pending.push(child);
      if (item.cause) pending.push(item.cause);
    }
  }

  let best: string | undefined;
  let count = 0;
  for (const [prefix, occurrences] of counts) {
    if (occurrences > count) {
      best = prefix;
      count = occurrences;
    }
  }
  return best;
}
