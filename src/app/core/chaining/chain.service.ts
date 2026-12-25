import { Location } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { PendingInputService } from '../detection/pending-input.service';
import type { PayloadKind } from '../registry/tool-definition';
import { ToolRegistry } from '../registry/tool-registry.service';

@Injectable({ providedIn: 'root' })
export class ChainService {
  private readonly registry = inject(ToolRegistry);
  private readonly pending = inject(PendingInputService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly navigation = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
  );
  private readonly sending = signal(false);
  private readonly comparison = signal<string | undefined>(undefined);
  readonly busy = this.sending.asReadonly();
  readonly comparisonReady = () => this.comparison() !== undefined;

  trail(): string[] {
    this.navigation();
    const state = this.location.getState() as { devbenchChain?: unknown } | null;
    const trail = state?.devbenchChain;
    return Array.isArray(trail)
      ? trail.filter((id): id is string => typeof id === 'string' && !!this.registry.get(id))
      : [];
  }

  targets(source: string, kind: PayloadKind) {
    if (kind === 'binary' || !this.registry.get(source)?.produces.includes(kind)) return [];
    return this.registry.tools
      .filter(
        (tool) =>
          tool.id !== source && (tool.accepts.includes(kind) || tool.accepts.includes('text')),
      )
      .sort((a, b) => Number(b.accepts.includes(kind)) - Number(a.accepts.includes(kind)));
  }

  send(source: string, kind: PayloadKind, target: string, value: string | Blob): Promise<boolean> {
    if (!this.targets(source, kind).some((tool) => tool.id === target))
      return Promise.resolve(false);
    return this.transfer(source, target, value);
  }

  compare(source: string, kind: PayloadKind, value: string | Blob): Promise<boolean> {
    if (!this.targets(source, kind).some((tool) => tool.id === 'diff'))
      return Promise.resolve(false);
    return this.transfer(source, 'diff', value, true);
  }

  clearComparison(): void {
    this.comparison.set(undefined);
  }

  private async transfer(
    source: string,
    target: string,
    value: string | Blob,
    compare = false,
  ): Promise<boolean> {
    if (this.busy()) return false;
    this.sending.set(true);
    const url = this.router.url;
    let discard: (() => void) | undefined;
    try {
      const text = typeof value === 'string' ? value : await value.text();
      if (this.router.url !== url) return false;
      const first = compare ? this.comparison() : undefined;
      if (compare && first === undefined) {
        this.comparison.set(text);
        return true;
      }

      const trail = this.trail();
      const chain = trail.at(-1) === source ? trail : [source];
      discard = this.pending.set(target, first ?? text, first === undefined ? undefined : text);
      const navigated = await this.router.navigate(['/tools', target], {
        state: { devbenchChain: [...chain, target] },
      });
      if (navigated) {
        discard = undefined;
        if (compare) this.clearComparison();
      }
      return navigated;
    } catch {
      return false;
    } finally {
      discard?.();
      this.sending.set(false);
    }
  }
}
