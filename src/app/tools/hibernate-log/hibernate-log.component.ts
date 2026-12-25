import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Clipboard } from '@angular/cdk/clipboard';
import { Component, computed, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { CodeEditor } from '../../shared/code-editor/code-editor.component';
import { parseHibernateLog } from './engine/parse';

@Component({
  selector: 'app-hibernate-log',
  imports: [SendToMenu, CodeEditor, TranslocoPipe],
  providers: [provideTranslocoScope('hibernate-log')],
  templateUrl: './hibernate-log.component.html',
  styles: `
    pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    th,
    td {
      padding: 0.5rem;
      text-align: start;
      vertical-align: top;
    }
    td:first-child {
      overflow-wrap: anywhere;
    }
    .table {
      overflow-x: auto;
    }
    .controls {
      margin-block: 0.75rem;
    }
  `,
})
export class HibernateLog {
  protected readonly input = signal('');
  protected readonly result = signal<ReturnType<typeof parseHibernateLog> | undefined>(undefined);
  protected readonly copyStatus = signal('');
  private readonly locale = inject(LocaleService);
  protected readonly numbers = computed(() => new Intl.NumberFormat(this.locale.intlLocale()));
  private readonly clipboard = inject(Clipboard);

  constructor() {
    const pending = inject(PendingInputService).consume('hibernate-log');
    if (pending !== undefined) {
      this.input.set(pending);
      this.run();
    }
  }

  protected run(): void {
    this.copyStatus.set('');
    this.result.set(parseHibernateLog(this.input()));
  }

  protected copy(sql: string): void {
    this.copyStatus.set(
      this.clipboard.copy(sql) ? 'hibernate-log.copied' : 'hibernate-log.copyFailed',
    );
  }
}
