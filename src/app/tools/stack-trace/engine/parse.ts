export interface StackFrame {
  className: string;
  methodName: string;
  location: string;
  prefix: string;
  text: string;
}

export interface JavaException {
  className: string;
  message: string;
  frames: StackFrame[];
  suppressed: JavaException[];
  cause?: JavaException;
  circular?: true;
  circularReferences?: JavaException[];
  missingFrames?: number;
}

export interface JavaTrace {
  exception: JavaException;
  timestamp?: string;
}

interface Section {
  exception: JavaException;
  indent: number;
  enclosing?: JavaException;
}

const declaration =
  /^(?:Exception in thread "[^"]*"\s+)?([$_\p{ID_Start}][$\p{ID_Continue}]*(?:\.[$_\p{ID_Start}][$\p{ID_Continue}]*)*)(?::[ \t]?([\s\S]*))?$/u;
const throwableName = /(?:Exception|Error|Throwable)(?:\$\d+)?$/;
const frameLine = /^at ([^\s(]+)\(([^)]*)\)(?:\s.*)?$/;
const omittedLine = /^\.\.\. (\d+) (?:more|common frames omitted)$/;
const relationLine = /^(Caused by|Suppressed):[ \t]+([\s\S]*)$/;
const circularStart = /^(?:(?:Caused by|Suppressed):[ \t]+)?\[CIRCULAR REFERENCE:/;
const circularLine = /^\[CIRCULAR REFERENCE:[ \t]*([\s\S]*)\]$/;
const timestampLine =
  /^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?|\d{2}:\d{2}:\d{2}[.,]\d+|[A-Za-z]{3} \d{1,2}, \d{4} \d{1,2}:\d{2}:\d{2} [AP]M)\s+/;
const levelLine =
  /^(?:TRACE|DEBUG|INFO|WARN|ERROR|FATAL|SEVERE|WARNING|CONFIG|FINE|FINER|FINEST)\b(?::[ \t]|[^\r\n]*[ \t]-[ \t])/;

function parseDeclaration(line: string, enclosed = false): JavaException | undefined {
  const circular = circularLine.exec(line);
  const match = declaration.exec(circular?.[1] ?? line);
  if (!match) return undefined;
  const [, className, message = ''] = match;
  if (!enclosed && !className.includes('.') && !/^[\p{Lu}$_]/u.test(className)) return undefined;
  return { className, message, frames: [], suppressed: [], ...(circular && { circular: true }) };
}

function parseFrame(line: string): StackFrame | undefined {
  const match = frameLine.exec(line);
  if (!match) return undefined;
  const [, callable, location] = match;
  const separator = callable.lastIndexOf('/') + 1;
  const dot = callable.lastIndexOf('.');
  if (dot <= separator) return undefined;
  return {
    className: callable.slice(separator, dot),
    methodName: callable.slice(dot + 1),
    location,
    prefix: callable.slice(0, separator),
    text: line,
  };
}

function isThrowableDeclaration(exception: JavaException): boolean {
  return (
    throwableName.test(exception.className) &&
    (exception.className.includes('.') || exception.className.length > 'Exception'.length)
  );
}

function indentation(raw: string): number {
  let width = 0;
  for (const char of raw) {
    if (char === '\t') width += 8 - (width % 8);
    else if (char === ' ') width++;
    else break;
  }
  return width;
}

class OpenTrace {
  private readonly sections: Section[];
  private messageLines: string[] = [];
  private hasStructure = false;
  private inMessage = true;

  constructor(
    readonly trace: JavaTrace,
    indent: number,
  ) {
    this.sections = [{ exception: trace.exception, indent }];
  }

  finish(): JavaTrace | undefined {
    this.finishMessage(true);
    if (this.hasStructure || isThrowableDeclaration(this.trace.exception)) return this.trace;
    return undefined;
  }

  add(raw: string, line: string): boolean {
    const section = this.sections.at(-1)!;
    const frame = line.startsWith('at ') ? parseFrame(line) : undefined;
    if (frame) {
      this.finishMessage();
      this.hasStructure = true;
      section.exception.frames.push(frame);
      return true;
    }

    const omitted = line.startsWith('... ') ? omittedLine.exec(line) : null;
    if (omitted) {
      this.finishMessage();
      this.hasStructure = true;
      const count = Number(omitted[1]);
      const enclosing = section.enclosing?.frames ?? [];
      for (let i = Math.max(0, enclosing.length - count); i < enclosing.length; i++) {
        section.exception.frames.push(enclosing[i]);
      }
      if (count > enclosing.length) section.exception.missingFrames = count - enclosing.length;
      return true;
    }

    const relation = relationLine.exec(line);
    const legacyCircular = !relation && line.startsWith('[CIRCULAR REFERENCE:');
    if (relation || legacyCircular) {
      const child = parseDeclaration(relation?.[2] ?? line, true);
      if (child) {
        const indent = indentation(raw);
        const suppressed = relation?.[1] === 'Suppressed';
        this.finishMessage();
        this.hasStructure = true;
        while (this.sections.length > 1) {
          const previous = this.sections.at(-1)!;
          if (
            previous.indent < indent ||
            (!suppressed && !legacyCircular && previous.indent === indent)
          )
            break;
          this.sections.pop();
        }
        const parent = this.sections.at(-1)!.exception;
        // JDK 8 prints bare circular markers without a cause or suppression caption.
        if (legacyCircular) (parent.circularReferences ??= []).push(child);
        else if (suppressed) parent.suppressed.push(child);
        else parent.cause = child;
        if (!child.circular) {
          this.sections.push({ exception: child, indent, enclosing: parent });
          this.inMessage = true;
        }
        return true;
      }
    }

    if (!this.inMessage) return false;
    if (this.messageLines.at(-1)?.trim() === '' && parseDeclaration(line)) return false;
    this.messageLines.push(raw);
    return true;
  }

  private finishMessage(trimEnd = false): void {
    if (!this.inMessage) return;
    const exception = this.sections.at(-1)!.exception;
    while (trimEnd && this.messageLines.at(-1)?.trim() === '') this.messageLines.pop();
    if (this.messageLines.length) {
      exception.message = [exception.message, ...this.messageLines].join('\n');
    }
    this.messageLines = [];
    this.inMessage = false;
  }
}

/** Scan one trace at a time so log analysis can discard each trace after counting it. */
export function* extractTraces(
  text: string,
  progress?: (fraction: number) => void,
): Generator<JavaTrace> {
  let current: OpenTrace | undefined;
  let timestamp: string | undefined;
  let nextProgress = 0;
  const endOfMarker = /\][ \t]*(?=\r?\n|$)/g;
  for (let offset = 0; offset < text.length;) {
    if (offset >= nextProgress) {
      progress?.(offset / text.length);
      nextProgress = offset + 64 * 1024;
    }
    const newline = text.indexOf('\n', offset);
    const end = newline === -1 ? text.length : newline;
    const raw = text.slice(offset, text[end - 1] === '\r' ? end - 1 : end);
    offset = end + 1;
    let line = raw.trim();
    if (circularStart.test(line) && !line.endsWith(']')) {
      endOfMarker.lastIndex = end;
      const closing = endOfMarker.exec(text);
      if (closing) {
        line += text.slice(end, endOfMarker.lastIndex).replace(/\r\n/g, '\n').trimEnd();
        offset = endOfMarker.lastIndex + (text[endOfMarker.lastIndex] === '\r' ? 2 : 1);
      }
    }
    const stamped = timestampLine.exec(line);
    const entry = stamped || levelLine.test(line);
    if (!entry && current?.add(raw, line)) continue;

    if (current) {
      const trace = current.finish();
      if (trace) {
        yield trace;
        timestamp = undefined;
      }
      current = undefined;
    }

    let header = line;
    if (entry) {
      if (stamped) timestamp = stamped[1];
      const start = stamped?.[0].length ?? 0;
      // JUL uses a level followed by a colon. Logback and Log4j2 use a logger separator.
      const message = /^(?:[A-Z]+:\s+)|\s(?:-|:)\s+/.exec(line.slice(start));
      if (!message) continue;
      header = line.slice(start + message.index + message[0].length);
    }
    const relation = relationLine.exec(header);
    const exception = parseDeclaration(relation?.[2] ?? header, !!relation);
    if (exception && (!entry || isThrowableDeclaration(exception))) {
      current = new OpenTrace({ exception, timestamp }, indentation(raw));
    }
  }
  const last = current?.finish();
  if (last) yield last;
  progress?.(1);
}

export function rootFirst(exception: JavaException): JavaException[] {
  const chain: JavaException[] = [];
  for (let item: JavaException | undefined = exception; item; item = item.cause) chain.push(item);
  return chain.reverse();
}
