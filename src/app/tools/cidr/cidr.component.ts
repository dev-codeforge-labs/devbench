import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Clipboard } from '@angular/cdk/clipboard';
import { Component, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { CidrError, formatAddress, listTokens } from './engine/address';
import {
  type Block,
  classify,
  contains,
  details,
  formatCidr,
  overlapGroups,
  overlaps,
  parseCidr,
  parseList,
  splitByCount,
  splitByPrefix,
  splitLimit,
  subtract,
  summarise,
} from './engine/cidr';
import { cloudCapacity, providers } from './engine/cloud';

type Mode = 'calculator' | 'planner' | 'checker';
const columns = ['subnet', 'firstHost', 'lastHost', 'hostCount'];

function report(block: Block) {
  const values = details(block);
  const ip = (value: bigint) => formatAddress(block.family, value);
  return {
    subnet: formatCidr(block),
    network: ip(values.network),
    broadcast: values.broadcast === undefined ? undefined : ip(values.broadcast),
    mask: ip(values.mask),
    wildcard: ip(values.wildcard),
    firstHost: ip(values.firstHost),
    lastHost: ip(values.lastHost),
    hostCount: values.hostCount.toString(),
  };
}

@Component({
  selector: 'app-cidr',
  imports: [SendToMenu, TranslocoPipe],
  providers: [provideTranslocoScope('cidr')],
  templateUrl: './cidr.component.html',
  styleUrl: './cidr.component.css',
})
export class Cidr {
  private readonly clipboard = inject(Clipboard);
  private readonly transloco = inject(TranslocoService);
  protected readonly mode = signal<Mode>('calculator');
  protected readonly modes: Mode[] = ['calculator', 'planner', 'checker'];
  protected readonly source = signal('');
  protected readonly comparison = signal('');
  protected readonly method = signal<'count' | 'prefix'>('count');
  protected readonly amount = signal('');
  protected readonly columns = columns;
  protected readonly fields = [
    'network',
    'broadcast',
    'mask',
    'wildcard',
    'firstHost',
    'lastHost',
    'hostCount',
  ] as const;
  protected readonly splitLimit = splitLimit;
  protected readonly error = signal('');
  protected readonly status = signal('');
  protected readonly calculation = signal<ReturnType<typeof this.calculate> | undefined>(undefined);
  protected readonly plan = signal<ReturnType<typeof report>[]>([]);
  protected readonly check = signal<ReturnType<typeof this.checkList> | undefined>(undefined);

  constructor() {
    const pending = inject(PendingInputService).consume('cidr');
    if (pending !== undefined) {
      this.source.set(pending);
      if (listTokens(pending).length > 1) this.mode.set('checker');
      this.run();
    }
  }

  protected clear(): void {
    this.error.set('');
    this.status.set('');
    this.calculation.set(undefined);
    this.plan.set([]);
    this.check.set(undefined);
  }

  protected run(): void {
    this.clear();
    try {
      switch (this.mode()) {
        case 'calculator':
          this.calculation.set(this.calculate());
          break;
        case 'planner': {
          const block = parseCidr(this.source());
          const text = this.amount().trim();
          if (!/^\d+$/.test(text)) throw new CidrError('splitRange');
          const split = this.method() === 'count' ? splitByCount : splitByPrefix;
          this.plan.set(split(block, Number(text)).map(report));
          break;
        }
        case 'checker':
          this.check.set(this.checkList());
          break;
      }
    } catch (error) {
      if (!(error instanceof CidrError)) throw error;
      this.error.set(error.code);
    }
  }

  private calculate() {
    const block = parseCidr(this.source());
    const comparison = parseList(this.comparison());
    const cloud =
      block.family === 4
        ? providers.map((provider) => {
            const capacity = cloudCapacity(block, provider);
            return {
              provider,
              usable: capacity.usable.toString(),
              reserved: capacity.reserved.map((value) => formatAddress(4, value)).join(', '),
            };
          })
        : [];
    return {
      report: report(block),
      classes: classify(block),
      cloud,
      comparisons: comparison.map((other) => ({
        subnet: formatCidr(other),
        relation: contains(block, other)
          ? 'contains'
          : overlaps(block, other)
            ? 'within'
            : 'disjoint',
      })),
      remainder: comparison.length ? subtract(block, comparison).map(formatCidr) : undefined,
    };
  }

  private checkList() {
    const blocks = parseList(this.source());
    if (!blocks.length) throw new CidrError('invalid');
    return {
      groups: overlapGroups(blocks).map((group) => group.map(formatCidr)),
      summary: summarise(blocks).map(formatCidr),
    };
  }

  protected planText(format: 'csv' | 'markdown'): string {
    const headers = columns.map((column) => this.transloco.translate<string>(`cidr.${column}`));
    const data = this.plan().map(({ subnet, firstHost, lastHost, hostCount }) => [
      subnet,
      firstHost,
      lastHost,
      hostCount,
    ]);
    return (
      format === 'csv'
        ? [headers, ...data]
            .map((row) =>
              row
                .map((cell) => (/[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell))
                .join(','),
            )
            .join('\r\n')
        : [headers, columns.map(() => '---'), ...data]
            .map((row) => `| ${row.join(' | ')} |`)
            .join('\n')
    );
  }

  protected async copy(format: 'csv' | 'markdown'): Promise<void> {
    const value = this.planText(format);
    this.status.set('');
    try {
      await navigator.clipboard.writeText(value);
      this.status.set('ui.copied');
    } catch {
      this.status.set(this.clipboard.copy(value) ? 'ui.copied' : 'ui.copyFailed');
    }
  }
}
