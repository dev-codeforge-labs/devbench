import type { Detection } from '../../core/registry/tool-definition';

export function detectThreadDump(text: string): Detection | null {
  const reason = /^Full thread dump\b/m.test(text)
    ? 'matchText'
    : /^\s*\{\s*"threadDump"\s*:\s*\{/.test(text) ||
        (/^\s*\{/.test(text) && /"threadContainers"\s*:\s*\[/.test(text))
      ? 'matchJson'
      : undefined;
  return reason
    ? { toolId: 'thread-dump', confidence: 1, reasonKey: `thread-dump.${reason}` }
    : null;
}
