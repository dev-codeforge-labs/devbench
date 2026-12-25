import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PendingInputService {
  private pending?: { toolId: string; input: string; comparison?: string };

  set(toolId: string, input: string, comparison?: string): () => void {
    const pending = { toolId, input, comparison };
    this.pending = pending;

    // Cancel only this handoff if its navigation fails.
    return () => {
      if (this.pending === pending) this.pending = undefined;
    };
  }

  consume(toolId: string): string | undefined {
    return this.consumePair(toolId)?.input;
  }

  consumePair(toolId: string): { input: string; comparison?: string } | undefined {
    if (this.pending?.toolId !== toolId) return undefined;

    const { input, comparison } = this.pending;
    this.pending = undefined;
    return { input, comparison };
  }
}
