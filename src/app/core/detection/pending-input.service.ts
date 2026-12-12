import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PendingInputService {
  private pending?: { toolId: string; input: string };

  set(toolId: string, input: string): () => void {
    const pending = { toolId, input };
    this.pending = pending;

    // Cancel only this handoff if its navigation fails.
    return () => {
      if (this.pending === pending) this.pending = undefined;
    };
  }

  consume(toolId: string): string | undefined {
    if (this.pending?.toolId !== toolId) return undefined;

    const { input } = this.pending;
    this.pending = undefined;
    return input;
  }
}
