import { format } from 'sql-formatter';
import {
  inlineParameters,
  normalizeSql,
  placeholderCount,
  renderUntyped,
  renderValue,
} from './render';

interface Execution {
  template: string;
  sql: string;
  line: number;
  time: number | undefined;
}

interface PendingStatement {
  template: string;
  line: number;
  time: number | undefined;
  values: Map<number, string>;
  slots: number;
  emitted: boolean;
}

export interface StatementGroup {
  template: string;
  count: number;
  nPlusOne: boolean;
}

function timestamp(line: string): number | undefined {
  const date = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:\d\d)?/.exec(line)?.[0];
  if (date) {
    const time = Date.parse(date.replace(',', '.'));
    if (Number.isFinite(time)) return time;
  }
  const clock = /^(\d\d):(\d\d):(\d\d)[.,](\d{3})/.exec(line);
  if (clock) return ((+clock[1] * 60 + +clock[2]) * 60 + +clock[3]) * 1000 + +clock[4];
  return undefined;
}

function splitValues(row: string): string[] {
  // datasource-proxy prints plain Java values. Quoted and nested values can also occur.
  const values: string[] = [];
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let index = 0; index < row.length; index++) {
    const char = row[index];
    if (quote) {
      if (char === quote && row[index + 1] === quote) index++;
      else if (char === quote) quote = '';
    } else if ((char === "'" || char === '"') && !row.slice(start, index).trim()) {
      quote = char;
    } else if (char === '[' || char === '(') depth++;
    else if (char === ']' || char === ')') depth--;
    else if (char === ',' && depth === 0) {
      values.push(row.slice(start, index).trim());
      start = index + 1;
    }
  }
  values.push(row.slice(start).trim());
  return values;
}

function groupsFor(executions: Execution[]): StatementGroup[] {
  const groups = new Map<
    string,
    {
      summary: StatementGroup;
      window: Execution[];
      counts: Map<string, number>;
      start: number;
    }
  >();
  for (const execution of executions) {
    const key = normalizeSql(execution.template);
    let group = groups.get(key);
    if (!group) {
      group = {
        summary: { template: execution.template, count: 0, nPlusOne: false },
        window: [],
        counts: new Map(),
        start: 0,
      };
      groups.set(key, group);
    }
    group.summary.count++;
    // Restrict the hint to reads. Batched inserts and updates can repeat by design.
    if (group.summary.nPlusOne || !/^(?:select|with)\b/i.test(key)) continue;
    group.window.push(execution);
    group.counts.set(execution.sql, (group.counts.get(execution.sql) ?? 0) + 1);
    while (group.start < group.window.length - 1) {
      const first = group.window[group.start];
      const withinWindow =
        execution.time !== undefined && first.time !== undefined
          ? execution.time >= first.time && execution.time - first.time <= 1_000
          : execution.line - first.line <= 100;
      if (withinWindow) break;
      const count = group.counts.get(first.sql) ?? 0;
      if (count === 1) group.counts.delete(first.sql);
      else group.counts.set(first.sql, count - 1);
      group.start++;
    }
    if (group.window.length - group.start > 10 && group.counts.size > 1) {
      group.summary.nPlusOne = true;
      group.window = [];
      group.counts.clear();
    }
  }
  return Array.from(groups.values(), ({ summary }) => summary).sort((a, b) => b.count - a.count);
}

const logger = /(?:^|\s)(?:org\.hibernate\.SQL|o\.hibernate\.SQL|Hibernate)\s*[:-]\s*/i;
const bind5 = /binding parameter\s*\[(\d+)\]\s*as\s*\[([^\]]+)\]\s*-\s*\[(.*)\]\s*$/i;
const bind6 = /binding parameter\s*\((\d+):([^)]+)\)\s*(?:<-|->|=)\s*\[(.*)\]\s*$/i;
const logPrefix = /(?:^|\s)(?:TRACE|DEBUG|INFO|WARN|ERROR)(?:\s|$)/;
const spyRecord = /(?:^|\s)(\d{10,})\|\d+\|(statement|batch)\|connection\s+\d+\|(?:url [^|]*\|)?/i;
const proxyRecord = /Query:\s*\[(.*)\]\s*,\s*Params:\s*\[(.*)\]\s*$/;

export function parseHibernateLog(input: string) {
  const executions: Execution[] = [];
  const pending = new Map<string, PendingStatement>();
  let continuation: PendingStatement | undefined;
  let unassociated = 0;
  const emit = (statement: PendingStatement) => {
    executions.push({
      template: statement.template,
      sql: inlineParameters(statement.template, statement.values),
      time: statement.time,
      line: statement.line,
    });
    statement.emitted = true;
  };
  const lines = input.split(/\r?\n/);
  for (const [line, text] of lines.entries()) {
    const thread =
      /\[([^\]]+)\]\s+(?:TRACE|DEBUG|INFO|WARN|ERROR)\b/.exec(text)?.[1] ??
      /\b(?:TRACE|DEBUG|INFO|WARN|ERROR)\b.*?\[([^\]]+)\]\s+[\w.]+\s*[:-]/.exec(text)?.[1] ??
      '';
    const time = timestamp(text);
    const statement = pending.get(thread);
    const sql = logger.exec(text);
    const bind = bind5.exec(text) ?? bind6.exec(text);
    if (sql) {
      if (statement && (!statement.emitted || statement.values.size)) emit(statement);
      const template = text.slice(sql.index + sql[0].length).trim();
      continuation = {
        template,
        line,
        time,
        values: new Map(),
        slots: placeholderCount(template),
        emitted: false,
      };
      pending.set(thread, continuation);
    } else if (bind) {
      continuation = undefined;
      const position = Number(bind[1]);
      if (!statement || position < 1 || position > statement.slots) {
        unassociated++;
        continue;
      }
      if (statement.values.has(position)) {
        emit(statement);
        statement.values.clear();
      }
      if (!statement.values.size && statement.emitted) {
        statement.line = line;
        statement.time = time;
      }
      statement.values.set(position, renderValue(bind[2], bind[3]));
    } else {
      const spy = spyRecord.exec(text);
      const proxy = proxyRecord.exec(text);
      if (spy) {
        const message = text.slice(spy.index + spy[0].length);
        const boundary = message.indexOf('|');
        const template = message.slice(0, boundary).trim();
        const inlined = message.slice(boundary + 1).trim();
        if (boundary >= 0 && template && inlined) {
          executions.push({ template, sql: inlined, line, time: time ?? Number(spy[1]) });
        }
        continuation = undefined;
      } else if (proxy) {
        const templates = proxy[1]
          .trim()
          .replace(/^"|"$/g, '')
          .split(/"\s*,\s*"/);
        const rows = proxy[2].trim()
          ? proxy[2]
              .trim()
              .replace(/^\(|\)$/g, '')
              .split(/\)\s*,\s*\(/)
          : [];
        for (const [index, template] of templates.entries()) {
          const parameterRows = templates.length === 1 && rows.length ? rows : [rows[index]];
          const slots = placeholderCount(template);
          for (const row of parameterRows) {
            const values = new Map<number, string>();
            const parameters =
              row === undefined || (row === '' && slots === 0) ? [] : splitValues(row);
            if (parameters.length === slots) {
              parameters.forEach((value, slot) => values.set(slot + 1, renderUntyped(value)));
            } else {
              unassociated += parameters.length;
            }
            executions.push({ template, sql: inlineParameters(template, values), line, time });
          }
        }
        continuation = undefined;
      } else if (continuation && !logPrefix.test(text) && /^\s+\S/.test(text)) {
        continuation.template = [continuation.template, text.trim()].filter(Boolean).join('\n');
        continuation.slots = placeholderCount(continuation.template);
      } else {
        continuation = undefined;
      }
    }
  }
  for (const statement of pending.values()) {
    if (!statement.emitted || statement.values.size) emit(statement);
  }
  executions.sort((a, b) => a.line - b.line);
  return {
    groups: groupsFor(executions),
    executions: executions.map((execution) => ({ ...execution, sql: formatSql(execution.sql) })),
    unassociated,
  };
}

function formatSql(sql: string): string {
  try {
    const formatted = format(sql);
    return normalizeSql(formatted) === normalizeSql(sql) ? formatted : sql;
  } catch {
    return sql;
  }
}
