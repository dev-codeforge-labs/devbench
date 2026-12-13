import type { Detection } from '../../core/registry/tool-definition';
import { parseIsoDateTime } from '../../shared/time/calendar';
import { nanosecondsPerMillisecond, parseEpoch } from '../../shared/time/epoch';

const plausibleStart = BigInt(Date.UTC(1900, 0, 1)) * nanosecondsPerMillisecond;
const plausibleEnd = BigInt(Date.UTC(2200, 0, 1)) * nanosecondsPerMillisecond;

export function detectTime(text: string): Detection | null {
  const value = text.trim();
  if (value.length > 40) return null;
  try {
    if (/^[+-]?(?:[1-9]\d{9}|[1-9]\d{12}|[1-9]\d{15}|[1-9]\d{18})$/.test(value)) {
      const { nanoseconds } = parseEpoch(value);
      if (nanoseconds >= plausibleStart && nanoseconds < plausibleEnd) {
        return { toolId: 'time', confidence: 0.85, reasonKey: 'time.matchEpoch' };
      }
    }
    if (parseIsoDateTime(value)) {
      return { toolId: 'time', confidence: 0.95, reasonKey: 'time.matchIso' };
    }
  } catch {
    // Invalid calendar dates and out-of-range epochs are not paste suggestions.
  }
  return null;
}
