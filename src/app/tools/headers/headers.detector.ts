import type { Detection } from '../../core/registry/tool-definition';
import { headerLine } from './engine/headers-parser';

const responseNames =
  /^(?:content-(?:type|length|encoding|security-policy(?:-report-only)?|disposition)|date|age|etag|last-modified|set-cookie|server|location|vary|cache-control|strict-transport-security|x-frame-options|x-content-type-options|x-powered-by|referrer-policy|permissions-policy|cross-origin-(?:opener|embedder|resource)-policy|access-control-allow-(?:origin|credentials))$/i;

export function detectHeaders(input: string): Detection | null {
  let fields = 0;
  let known = false;
  for (const raw of input.split(/\r\n|\n|\r/)) {
    const line = raw.trim();
    if (!line && fields) break;
    if (/^[ \t]/.test(raw) && fields) continue;
    const match = headerLine.exec(line);
    if (!match || !match[2]) continue;
    fields++;
    known ||= responseNames.test(match[1]);
    if (fields >= 3 && known) {
      return { toolId: 'headers', confidence: 0.9, reasonKey: 'headers.match' };
    }
  }
  return null;
}
