import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import { convert } from './engine/convert';
import { explain } from './engine/explain';
import { nextRuns } from './engine/next-runs';
import { CronError, dialects, parseCron, type Dialect } from './engine/parse';

function inferDialect(input: string): Dialect {
  const tokens = input.trim().split(/\s+/);
  if (input.trim().startsWith('@')) return 'spring';
  if (tokens.length === 7) return 'quartz';
  if (tokens.length === 6 && tokens.includes('?')) {
    try {
      parseCron(input, 'quartz');
      return 'quartz';
    } catch (error) {
      if (!(error instanceof CronError)) throw error;
    }
  }
  return tokens.length === 6 ? 'spring' : 'unix';
}

@Component({
  selector: 'app-cron',
  imports: [SendToMenu, ToolPage, FormsModule, TranslocoPipe, CopyButton],
  providers: [provideTranslocoScope('cron')],
  templateUrl: './cron.component.html',
  styles: [
    `
      label {
        display: grid;
        gap: 0.3rem;
        margin-block: 0 1rem;
      }
      input,
      select {
        font: inherit;
        padding: 0.5rem;
        min-width: 0;
      }
      .expression,
      code {
        font-family: monospace;
        overflow-wrap: anywhere;
      }
      dt {
        font-weight: 600;
      }
      dd {
        margin: 0.2rem 0 0.7rem;
      }
      ol {
        padding-inline-start: 1.8rem;
      }
      li {
        margin-block: 0.3rem;
      }
    `,
  ],
})
export class CronTool {
  private readonly locale = inject(LocaleService).intlLocale;
  protected readonly text = signal(
    inject(PendingInputService).consume('cron') ?? '0 9 * * MON-FRI',
  );
  protected readonly dialect = signal<Dialect>(inferDialect(this.text()));
  protected readonly dialects = dialects;
  protected readonly zone = signal('UTC');
  protected readonly zones = Intl.supportedValuesOf('timeZone');
  protected readonly count = signal<number | null>(5);

  protected readonly parsed = computed(() => {
    try {
      return { ast: parseCron(this.text(), this.dialect()) };
    } catch (error) {
      if (!(error instanceof CronError)) throw error;
      return { error };
    }
  });
  protected readonly description = computed(() => {
    const ast = this.parsed().ast;
    return ast && explain(ast, this.locale());
  });
  protected readonly conversions = computed(() => {
    const ast = this.parsed().ast;
    return ast
      ? dialects
          .filter((d) => d !== ast.dialect)
          .map((target) => ({ target, ...convert(ast, target) }))
      : [];
  });
  protected readonly schedule = computed(() => {
    const ast = this.parsed().ast,
      n = this.count();
    if (!ast) return undefined;
    if (n === null || !Number.isInteger(n) || n < 1 || n > 100) return { error: 'countError' };
    const zone = this.zone().trim();
    try {
      const format = new Intl.DateTimeFormat(this.locale(), {
        timeZone: zone,
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'shortOffset',
      });
      return {
        runs: nextRuns(ast, new Date(), zone, n).map((date) => ({
          iso: date.toISOString(),
          local: format.format(date),
        })),
      };
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      return { error: 'zoneError' };
    }
  });

  constructor() {
    inject(ToolStateService).register({
      getState: () => ({
        text: this.text(),
        dialect: this.dialect(),
        zone: this.zone(),
        count: this.count(),
      }),
      setState: (value) => {
        const s = value as {
          text?: unknown;
          dialect?: Dialect;
          zone?: unknown;
          count?: unknown;
        } | null;
        if (
          typeof s?.text !== 'string' ||
          !s.dialect ||
          !dialects.includes(s.dialect) ||
          typeof s.zone !== 'string' ||
          typeof s.count !== 'number' ||
          !Number.isInteger(s.count) ||
          s.count < 1 ||
          s.count > 100
        )
          throw new RangeError('Invalid cron state');
        this.text.set(s.text);
        this.dialect.set(s.dialect);
        this.zone.set(s.zone);
        this.count.set(s.count);
      },
    });
  }
}
