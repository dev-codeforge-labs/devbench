import { isPlaceholder, rules, type Severity } from './rules';

export interface Finding {
  ruleId: string;
  titleKey: string;
  severity: Severity;
  start: number;
  end: number;
  line: number;
  column: number;
}

function assignmentEnd(text: string, end: number, match: RegExpExecArray): number {
  if (!match.groups?.['bare'] || match.groups['separator'] !== '=') return end;
  // A Java properties value continues after an odd number of trailing backslashes.
  while (text[end - 1] === '\\' && /[\r\n]/.test(text.charAt(end))) {
    let slash = end - 1;
    while (text[slash - 1] === '\\') slash--;
    if ((end - slash) % 2 === 0) break;
    end += text.startsWith('\r\n', end) ? 2 : 1;
    while (end < text.length && text[end] !== '\r' && text[end] !== '\n') end++;
  }
  return end;
}

export function scanSecrets(text: string, progress?: (fraction: number) => void): Finding[] {
  const candidates: Finding[] = [];
  for (const [i, rule] of rules.entries()) {
    for (const match of text.matchAll(rule.regex)) {
      const groups = match.indices!.groups;
      const [start, matchedEnd] = groups?.['value'] ??
        groups?.['block'] ??
        groups?.['double'] ??
        groups?.['single'] ??
        groups?.['bare'] ?? [match.index, match.index + match[0].length];
      const end = assignmentEnd(text, matchedEnd, match);
      if (start === end) continue;
      const value = text.slice(start, end);
      if (isPlaceholder(value) || (rule.validate && !rule.validate(value, match))) continue;
      candidates.push({
        ruleId: rule.id,
        titleKey: rule.titleKey,
        severity: rule.severity,
        start,
        end,
        line: 0,
        column: 0,
      });
    }
    progress?.((i + 1) / rules.length);
  }

  // Cover overlapping matches once. Specific rules precede generic rules for identical spans.
  candidates.sort((a, b) => a.start - b.start || b.end - a.end);
  const findings: Finding[] = [];
  let line = 1;
  let lineStart = 0;
  const breaks = /\r\n?|\n/g;
  let nextBreak = breaks.exec(text);
  for (const finding of candidates) {
    const previous = findings.at(-1);
    if (previous && finding.start < previous.end) {
      previous.end = Math.max(previous.end, finding.end);
      if (previous.severity === 'medium' && finding.severity === 'high') {
        previous.ruleId = finding.ruleId;
        previous.titleKey = finding.titleKey;
        previous.severity = finding.severity;
      }
      continue;
    }
    while (nextBreak && nextBreak.index < finding.start) {
      line++;
      lineStart = breaks.lastIndex;
      nextBreak = breaks.exec(text);
    }
    finding.line = line;
    finding.column = finding.start - lineStart + 1;
    findings.push(finding);
  }
  return findings;
}

export const masks = ['full', 'edges', 'rule'] as const;
export type Mask = (typeof masks)[number];

export function redact(text: string, findings: readonly Finding[], mask: Mask): string {
  const parts: string[] = [];
  let cursor = 0;
  for (const { start, end, ruleId } of findings) {
    let replacement = '[REDACTED]';
    if (mask === 'rule') replacement = '[' + ruleId + ']';
    if (mask === 'edges' && end - start > 8) {
      replacement = text.slice(start, start + 4) + '****' + text.slice(end - 4, end);
    }
    parts.push(text.slice(cursor, start), replacement);
    cursor = end;
  }
  parts.push(text.slice(cursor));
  return parts.join('');
}
