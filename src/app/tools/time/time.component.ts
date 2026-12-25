import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, computed, DOCUMENT, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import {
  epochMilliseconds,
  epochUnits,
  formatEpoch,
  formatIsoInstant,
  type EpochUnit,
} from '../../shared/time/epoch';
import { canonicalTimeZone } from '../../shared/time/zoned';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import {
  formatHumanAmount,
  formatIsoAmount,
  formatJavaAmount,
  parseAmount,
  type AmountMode,
  type TimeAmount,
} from './engine/duration';
import { parseInstant } from './engine/instant';

const storageKey = 'devbench.time.zones';
const epochOptions = ['auto', ...epochUnits] as const;
const amountModes = ['auto', 'duration', 'period'] as const;

function evaluate<T>(input: string, parse: (text: string) => T) {
  if (!input.trim()) return { status: 'empty' } as const;
  try {
    return { status: 'valid', value: parse(input) } as const;
  } catch {
    return { status: 'invalid' } as const;
  }
}

function readZones(storage: Storage | undefined): string[] {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(storageKey) ?? 'null');
    if (Array.isArray(saved)) {
      return [
        ...new Set(
          saved
            .filter((item) => typeof item === 'string')
            .flatMap((zone: string) => {
              try {
                return [canonicalTimeZone(zone)];
              } catch {
                return [];
              }
            }),
        ),
      ];
    }
  } catch {
    // Use UTC when stored preferences are unavailable.
  }
  return ['UTC'];
}

@Component({
  selector: 'app-time',
  imports: [SendToMenu, ToolPage, FormsModule, TranslocoPipe, CopyButton],
  providers: [provideTranslocoScope('time')],
  templateUrl: './time.component.html',
  styleUrl: './time.component.css',
})
export class Time {
  private readonly browser = inject(DOCUMENT).defaultView;
  private readonly locale = inject(LocaleService).intlLocale;

  protected readonly text = signal(inject(PendingInputService).consume('time') ?? '');
  protected readonly otherText = signal('');
  protected readonly unit = signal<EpochUnit | 'auto'>('auto');
  protected readonly otherUnit = signal<EpochUnit | 'auto'>('auto');
  protected readonly inputZone = signal('UTC');
  protected readonly zoneToPin = signal('');
  protected readonly zoneError = signal(false);
  protected readonly amount = signal('');
  protected readonly amountMode = signal<AmountMode>('auto');
  protected readonly zones = signal(this.loadZones());
  protected readonly zoneSuggestions = Intl.supportedValuesOf('timeZone');
  protected readonly epochOptions = epochOptions;
  protected readonly amountModes = amountModes;

  protected readonly parsed = computed(() => this.parseTimestamp(this.text(), this.unit()));
  protected readonly other = computed(() =>
    this.parseTimestamp(this.otherText(), this.otherUnit()),
  );
  protected readonly converted = computed(() => {
    const result = this.parsed();
    if (result.status !== 'valid') return null;
    const { nanoseconds, kind } = result.value;
    const locale = this.locale();
    const number = new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 9 });
    return {
      iso: formatIsoInstant(nanoseconds),
      kind,
      epoch: epochUnits.map((unit) => ({
        unit,
        value: number.format(formatEpoch(nanoseconds, unit)),
      })),
      zones: this.zones().map((zone) => ({
        zone,
        value: new Intl.DateTimeFormat(locale, {
          timeZone: zone,
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          timeZoneName: 'longOffset',
        }).format(epochMilliseconds(nanoseconds)),
      })),
    };
  });

  protected readonly difference = computed(() => {
    const start = this.parsed();
    const end = this.other();
    return start.status === 'valid' && end.status === 'valid'
      ? this.describe({
          kind: 'duration',
          nanoseconds: end.value.nanoseconds - start.value.nanoseconds,
        })
      : null;
  });

  protected readonly duration = computed(() => {
    const value = evaluate(this.amount(), (text) =>
      parseAmount(text, this.locale(), this.amountMode()),
    );
    return value.status === 'valid' ? { ...value, value: this.describe(value.value) } : value;
  });

  constructor() {
    inject(ToolStateService).register({
      getState: () => ({
        text: this.text(),
        otherText: this.otherText(),
        unit: this.unit(),
        otherUnit: this.otherUnit(),
        inputZone: this.inputZone(),
        amount: this.amount(),
        amountMode: this.amountMode(),
      }),
      setState: (value) => {
        const state = value as {
          text?: unknown;
          otherText?: unknown;
          unit?: (typeof epochOptions)[number];
          otherUnit?: (typeof epochOptions)[number];
          inputZone?: unknown;
          amount?: unknown;
          amountMode?: AmountMode;
        } | null;
        if (
          typeof state?.text !== 'string' ||
          typeof state.otherText !== 'string' ||
          typeof state.inputZone !== 'string' ||
          typeof state.amount !== 'string' ||
          state.unit === undefined ||
          !epochOptions.includes(state.unit) ||
          state.otherUnit === undefined ||
          !epochOptions.includes(state.otherUnit) ||
          state.amountMode === undefined ||
          !amountModes.includes(state.amountMode)
        ) {
          throw new RangeError('Invalid time state');
        }
        this.text.set(state.text);
        this.otherText.set(state.otherText);
        this.unit.set(state.unit);
        this.otherUnit.set(state.otherUnit);
        this.inputZone.set(state.inputZone);
        this.amount.set(state.amount);
        this.amountMode.set(state.amountMode);
      },
    });
  }

  protected pinZone(): void {
    try {
      const zone = canonicalTimeZone(this.zoneToPin().trim());
      if (!this.zones().includes(zone)) this.saveZones([...this.zones(), zone]);
      this.zoneToPin.set('');
      this.zoneError.set(false);
    } catch {
      this.zoneError.set(true);
    }
  }

  protected unpinZone(zone: string): void {
    this.saveZones(this.zones().filter((item) => item !== zone));
  }

  private describe(amount: TimeAmount) {
    return {
      kind: amount.kind,
      iso: formatIsoAmount(amount),
      java: formatJavaAmount(amount),
      human: formatHumanAmount(amount, this.locale()),
    };
  }

  private parseTimestamp(text: string, unit: EpochUnit | 'auto') {
    return evaluate(text, (value) => parseInstant(value, this.inputZone().trim(), unit));
  }

  private loadZones(): string[] {
    try {
      return readZones(this.browser?.localStorage);
    } catch {
      return ['UTC'];
    }
  }

  private saveZones(zones: string[]): void {
    this.zones.set(zones);
    try {
      this.browser?.localStorage.setItem(storageKey, JSON.stringify(zones));
    } catch {
      // Pins remain active for this session.
    }
  }
}
