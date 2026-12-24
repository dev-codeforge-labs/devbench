import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { effectiveSource, fetchDirectives } from './engine/csp';
import { gradeBands, weights } from './engine/findings';
import { analyzeHeaders, analyzeMetaPolicy } from './engine/rules';

@Component({
  selector: 'app-headers',
  imports: [NgTemplateOutlet, TranslocoPipe],
  providers: [provideTranslocoScope('headers')],
  templateUrl: './headers.component.html',
  styleUrl: './headers.component.css',
})
export class Headers {
  protected readonly text = signal('');
  protected readonly meta = signal(false);
  protected readonly sensitive = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<
    ReturnType<typeof analyzeHeaders> | ReturnType<typeof analyzeMetaPolicy> | undefined
  >(undefined);
  protected readonly weights = weights;
  protected readonly gradeBands = gradeBands
    .map(({ grade, min }, index) => {
      const max = index === 0 ? 100 : gradeBands[index - 1].min - 1;
      return `${grade} ${min}–${max}`;
    })
    .join(' · ');
  protected readonly fetchDirectives = fetchDirectives;
  protected readonly effectiveSource = effectiveSource;

  constructor() {
    const pending = inject(PendingInputService).consume('headers');
    if (pending !== undefined) {
      this.text.set(pending);
      this.run();
    }
  }

  protected clear(): void {
    this.error.set('');
    this.result.set(undefined);
  }

  protected run(): void {
    this.clear();
    const input = this.text();
    if (this.meta()) {
      if (!input.trim()) this.error.set('headers.emptyPolicy');
      else this.result.set(analyzeMetaPolicy(input));
      return;
    }
    const report = analyzeHeaders(input, this.sensitive());
    if (!report.response.fields.size) this.error.set('headers.emptyHeaders');
    else this.result.set(report);
  }
}
