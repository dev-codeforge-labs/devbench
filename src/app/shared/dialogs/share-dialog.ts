import { Component, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { StateCodecError } from '../../core/state/state-codec';
import { ToolStateService, type PreparedShare } from '../../core/state/tool-state.service';
import { CopyButton } from '../copy-button/copy-button.component';

type ShareView =
  | { kind: 'warning'; share: PreparedShare }
  | { kind: 'working' }
  | { kind: 'link'; url: string }
  | { kind: 'error'; key: string };

@Component({
  selector: 'app-share-dialog',
  imports: [CopyButton, TranslocoPipe],
  template: `
    <button type="button" (click)="open(dialog)">{{ 'share.action' | transloco }}</button>
    <dialog #dialog aria-labelledby="share-dialog-title" (close)="reset(dialog)">
      <h3 id="share-dialog-title">{{ 'share.action' | transloco }}</h3>
      @if (view(); as current) {
        @switch (current.kind) {
          @case ('warning') {
            <p role="alert">{{ 'share.warning' | transloco }}</p>
            @if (current.share.findings.length) {
              <ul>
                @for (finding of current.share.findings; track $index) {
                  <li>{{ 'secretRules.' + finding.ruleId | transloco }}</li>
                }
              </ul>
            }
            <button type="button" (click)="createLink(current.share)">
              {{ 'share.confirm' | transloco }}
            </button>
          }
          @case ('working') {
            <p role="status">{{ 'share.working' | transloco }}</p>
          }
          @case ('link') {
            <label for="share-url">{{ 'share.url' | transloco }}</label>
            <input id="share-url" type="text" readonly [value]="current.url" />
            <app-copy-button [value]="current.url" />
          }
          @case ('error') {
            <p role="alert">{{ current.key | transloco }}</p>
          }
        }
      }
      <button type="button" (click)="dialog.close()">
        {{ (view()?.kind === 'warning' ? 'share.cancel' : 'share.close') | transloco }}
      </button>
    </dialog>
  `,
  styles: `
    dialog {
      max-width: min(28rem, calc(100vw - 3rem));
      border: 1px solid var(--mat-sys-outline);
      border-radius: 0.75rem;
      background: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
    }
    input {
      display: block;
      box-sizing: border-box;
      width: 100%;
      margin-block: 0.5rem;
    }
  `,
})
export class ShareDialog {
  private readonly state = inject(ToolStateService);
  protected readonly view = signal<ShareView | undefined>(undefined);

  protected open(dialog: HTMLDialogElement): void {
    dialog.showModal();
    try {
      const share = this.state.prepareShare();
      if (share.requiresWarning) {
        this.view.set({ kind: 'warning', share });
      } else {
        void this.createLink(share);
      }
    } catch {
      this.view.set({ kind: 'error', key: 'share.createFailed' });
    }
  }

  protected reset(dialog: HTMLDialogElement): void {
    if (!dialog.open) this.view.set(undefined);
  }

  protected async createLink(share: PreparedShare): Promise<void> {
    const working: ShareView = { kind: 'working' };
    this.view.set(working);
    let result: ShareView;
    try {
      result = { kind: 'link', url: await share.createLink() };
    } catch (error) {
      const key =
        error instanceof StateCodecError && error.code === 'too-large'
          ? 'share.tooLarge'
          : 'share.createFailed';
      result = { kind: 'error', key };
    }
    if (this.view() === working) this.view.set(result);
  }
}
