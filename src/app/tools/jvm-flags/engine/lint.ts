import type { JavaVersion } from './calculator';
import { flagsByName, flagStatus } from './flags-data';
import { tokenize, type Token } from './tokenize';

type IssueKind = 'duplicate' | 'conflict' | 'unknown' | 'invalid' | 'unavailable'
  | 'deprecated' | 'obsolete' | 'expired' | 'platform';

export interface Issue {
  kind: IssueKind;
  version?: number;
  update?: number;
  other?: string;
}

export interface FlagRow {
  text: string;
  descriptionKey?: string;
  issues: Issue[];
}

export interface LintResult {
  rows: FlagRow[];
  unclosedQuote: boolean;
}

interface Option {
  name: string;
  key?: string;
  value?: string;
  type?: 'size' | 'bool';
  separate?: boolean;
  repeatable?: boolean;
  launches?: boolean;
}

const startTarget = { separate: true, launches: true };
const exactOptions = new Map<string, Option>([
  ['-cp', { name: 'classpath', separate: true }],
  ['-classpath', { name: 'classpath', separate: true }],
  ['--class-path', { name: 'classpath', separate: true }],
  ['-p', { name: 'modulePath', separate: true }],
  ['--module-path', { name: 'modulePath', separate: true }],
  ['-jar', { name: 'jar', ...startTarget }],
  ['-m', { name: 'module', ...startTarget }],
  ['--module', { name: 'module', ...startTarget }],
  ['--add-opens', { name: 'addOpens', separate: true, repeatable: true }],
  ['--add-exports', { name: 'addExports', separate: true, repeatable: true }],
  ['--enable-preview', { name: 'enablePreview' }],
  ['-version', { name: 'version' }],
  ['--version', { name: 'version' }],
  ['-showversion', { name: 'version', repeatable: true }],
  ['--show-version', { name: 'version', repeatable: true }],
  ['-Xlog', { name: 'Xlog', repeatable: true }],
  ['-Xlog:disable', { name: 'Xlog', repeatable: true }],
  ['-verbose:gc', { name: 'PrintGC', value: 'true' }],
]);

const gcOptions = new Set([
  'UseSerialGC', 'UseParallelGC', 'UseParallelOldGC', 'UseG1GC', 'UseConcMarkSweepGC',
  'UseZGC', 'UseShenandoahGC',
]);
const xMemory = { Xmx: 'MaxHeapSize', Xms: 'InitialHeapSize', Xss: 'Xss', Xmn: 'NewSize' } as const;
const colonOptions = { Xlog: 'Xlog', Xloggc: 'Xloggc', javaagent: 'javaAgent',
  agentlib: 'agentLib', agentpath: 'agentPath' } as const;

function optionFor(token: string): Option {
  const xx = /^-XX:(?:([+-])([A-Za-z]\w*)|([A-Za-z]\w*)(?:=(.*))?)$/s.exec(token);
  if (xx) {
    const [, polarity, toggle, name, value] = xx;
    return toggle
      ? { name: toggle, type: 'bool', value: polarity === '+' ? 'true' : 'false' }
      : { name, value };
  }
  const property = /^-D([^=]+)(?:=.*)?$/s.exec(token);
  if (property) return { name: 'property', key: `-D${property[1]}` };
  const size = /^-(Xmx|Xms|Xss|Xmn)(.*)$/s.exec(token);
  if (size) {
    const name = xMemory[size[1] as keyof typeof xMemory];
    return { name, key: name === 'Xss' ? 'ThreadStackSize' : name, type: 'size', value: size[2] };
  }
  const colon = /^-(Xlog|Xloggc|javaagent|agentlib|agentpath):(.*)$/s.exec(token);
  if (colon) {
    const name = colonOptions[colon[1] as keyof typeof colonOptions];
    return { name, value: colon[2], repeatable: name !== 'Xloggc' };
  }
  const [head, ...parts] = token.split('=');
  const exact = exactOptions.get(head);
  if (exact) {
    return parts.length && head.startsWith('--') && exact.separate
      ? { ...exact, separate: false, value: parts.join('=') }
      : head === token ? exact : { name: token };
  }
  if (/^-(?:ea|da|enableassertions|disableassertions)(?::.*)?$/.test(token)) {
    return { name: 'assertions', repeatable: true };
  }
  if (token.startsWith('@')) return { name: 'argfile', repeatable: true };
  return { name: token };
}

function invalidValue(option: Option, expected: ReturnType<typeof flagsByName.get>): boolean {
  if (!expected || option.name === 'property') return false;
  if (option.separate || option.value !== undefined && expected.category === 'launcher' && !option.type) {
    return !option.value;
  }
  if (expected.category === 'launcher' && !option.type) return false;
  const value = option.value;
  if (value === undefined) return true;
  if (option.type === 'bool' && expected.type !== 'bool') return true;
  switch (option.type ?? expected.type) {
    case 'bool': return option.type !== 'bool' && !/^(?:true|false)$/.test(value);
    case 'size': return !/^\d+[kKmMgGtT]?$/.test(value);
    case 'number': return !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value);
    case 'string': return false;
  }
}

const assignment = /^(?:JAVA_OPTS|JAVA_TOOL_OPTIONS|JDK_JAVA_OPTIONS|_JAVA_OPTIONS)=/;
const launcher = /(?:^|[/\\])javaw?(?:\.exe)?$/i;

export function lintCommand(source: string, java: JavaVersion): LintResult {
  let tokens = tokenize(source);
  let next = tokens.next();
  if (!next.done && /^(?:export|env|set)$/.test(next.value.value)) next = tokens.next();
  if (!next.done && assignment.test(next.value.value)) {
    const outer = next.value;
    const value = outer.value.replace(assignment, '');
    const tail = tokens.next();
    if (tail.done) {
      if (tail.value) return { rows: [], unclosedQuote: true };
      tokens = tokenize(value);
    } else {
      // Also accept an unquoted JAVA_OPTS=-Xmx... followed by more options.
      const original = tokens;
      tokens = (function* (): Generator<Token, boolean> {
        if (value) yield { raw: outer.raw.replace(assignment, ''), value };
        yield tail.value;
        return yield* original;
      })();
    }
    next = tokens.next();
  }
  if (!next.done && launcher.test(next.value.value)) next = tokens.next();

  const rows: FlagRow[] = [];
  const seen = new Map<string, FlagRow>();
  const enabledGc = new Map<string, FlagRow>();
  const conflict = (left: FlagRow, right: FlagRow) => {
    left.issues.push({ kind: 'conflict', other: right.text });
    right.issues.push({ kind: 'conflict', other: left.text });
  };
  while (!next.done) {
    const token = next.value;
    if (/^(?:--|[;&|]+)$/.test(token.value) || !/^[-@]/.test(token.value)) break;
    const option = optionFor(token.value);
    const definition = flagsByName.get(option.name);
    const row: FlagRow = { text: token.raw, descriptionKey: definition?.descriptionKey, issues: [] };
    rows.push(row);
    next = tokens.next();
    if (option.separate && !next.done && !next.value.value.startsWith('-')) {
      option.value = next.value.value;
      row.text += ' ' + next.value.raw;
      next = tokens.next();
    }
    if (!definition) row.issues.push({ kind: 'unknown' });
    else {
      const status = flagStatus(definition, java);
      if (status === 'unavailable') {
        const update = java.major === 8 ? definition.since8Update : undefined;
        row.issues.push({ kind: status, version: update ? 8 : definition.introduced, update });
      } else if (status !== 'available') {
        row.issues.push({ kind: status, version: definition[status] });
      }
      if (definition.linuxOnly) row.issues.push({ kind: 'platform' });
      const invalid = invalidValue(option, definition);
      if (invalid) row.issues.push({ kind: 'invalid' });
      if (!invalid && (status === 'available' || status === 'deprecated') && gcOptions.has(option.name)) {
        if (option.value === 'true') enabledGc.set(option.name, row);
        else enabledGc.delete(option.name);
      }
    }
    const key = option.key ?? option.name;
    if (!option.repeatable) {
      if (seen.has(key)) row.issues.push({ kind: 'duplicate' });
      seen.set(key, row);
    }
    if (option.launches) break;
  }
  const maxHeap = seen.get('MaxHeapSize');
  const maxPercentage = seen.get('MaxRAMPercentage');
  if (maxHeap && maxPercentage) conflict(maxHeap, maxPercentage);
  const selections = [...enabledGc.entries()];
  for (const [index, [name, row]] of selections.entries()) {
    for (const [otherName, other] of selections.slice(index + 1)) {
      // These switches describe the young and old parts of the same Parallel collector.
      if ([name, otherName].includes('UseParallelGC') && [name, otherName].includes('UseParallelOldGC')) continue;
      conflict(row, other);
    }
  }
  return { rows, unclosedQuote: next.done ? Boolean(next.value) : false };
}
