export const headerLine = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+):[ \t]*(.*)$/;
const statusLine = /^(?:HTTP\/\d(?:\.\d)?[ \t]+|:status:[ \t]*)([1-5]\d\d)(?:[ \t]|$)/i;

export interface ResponseHeaders {
  status?: number;
  fields: ReadonlyMap<string, readonly string[]>;
  invalidLines: number[];
}

export function parseHeaders(text: string): ResponseHeaders {
  const fields = new Map<string, string[]>();
  const invalidLines: number[] = [];
  let status: number | undefined;
  let previous: string[] | undefined;

  for (const [index, raw] of text.split(/\r\n|\n|\r/).entries()) {
    const line = raw.trim();
    if (!line) {
      if (fields.size > 0) break;
      continue;
    }
    if (!fields.size) {
      if (/^response headers:?$/i.test(line)) continue;
      const match = statusLine.exec(line);
      if (match) {
        status = Number(match[1]);
        continue;
      }
    }
    if (previous && /^[ \t]/.test(raw)) {
      previous[previous.length - 1] += ' ' + line;
      continue;
    }
    const match = headerLine.exec(line);
    if (!match) {
      invalidLines.push(index + 1);
      previous = undefined;
      continue;
    }
    const name = match[1].toLowerCase();
    previous = fields.get(name) ?? [];
    previous.push(match[2]);
    fields.set(name, previous);
  }
  return { status, fields, invalidLines };
}
