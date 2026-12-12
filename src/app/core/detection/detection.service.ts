import { inject, Injectable, isDevMode } from '@angular/core';
import type { Detection } from '../registry/tool-definition';
import { ToolRegistry } from '../registry/tool-registry.service';

const MAX_PREVIEW_BYTES = 64 * 1024;
const MAX_SUGGESTIONS = 5;
const DETECTOR_BUDGET_MS = 5;

@Injectable({ providedIn: 'root' })
export class DetectionService {
  private readonly registry = inject(ToolRegistry);

  detect(input: string): Detection[] {
    // A UTF-16 code unit needs at most three UTF-8 bytes.
    const preview =
      input.length * 3 <= MAX_PREVIEW_BYTES
        ? input
        : input.slice(
            0,
            new TextEncoder().encodeInto(input, new Uint8Array(MAX_PREVIEW_BYTES)).read,
          );
    const matches: Detection[] = [];
    const measure = isDevMode();

    for (const tool of this.registry.tools) {
      if (!tool.detect) continue;

      const start = measure ? performance.now() : 0;
      try {
        const match = tool.detect(preview);
        if (match) matches.push(match);
      } catch {
        // A broken detector must not stop detection for the other tools.
      } finally {
        if (measure && performance.now() - start > DETECTOR_BUDGET_MS) {
          console.warn(`Detector for "${tool.id}" exceeded ${DETECTOR_BUDGET_MS} ms.`);
        }
      }
    }

    // Stable sort preserves registry order for equal confidence.
    return matches.sort((a, b) => b.confidence - a.confidence).slice(0, MAX_SUGGESTIONS);
  }
}
