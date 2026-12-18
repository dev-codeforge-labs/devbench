import type { Detection } from '../../core/registry/tool-definition';

export function detectStackTrace(text: string): Detection | null {
  const match =
    /^[ \t]*Caused by:[ \t]+\S/m.test(text) ||
    /^[ \t]*(?:Exception in thread "[^"\r\n]+" +)?(?:[\w$]+\.)*[\w$]*(?:Exception|Error|Throwable)[\w$]*(?::[^\r\n]*)?\r?\n[ \t]*at [^\s(]+\(/m.test(
      text,
    );
  return match
    ? { toolId: 'stack-trace', confidence: 0.99, reasonKey: 'stack-trace.matchTrace' }
    : null;
}
