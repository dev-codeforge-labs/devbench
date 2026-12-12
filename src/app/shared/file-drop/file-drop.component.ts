import { Component, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

export const MAX_FILE_BYTES = 200_000_000;

@Component({
  selector: 'app-file-drop',
  imports: [TranslocoPipe],
  template: `
    <div
      class="drop-area"
      [class.dragging]="dragging()"
      (dragover)="dragOver($event)"
      (dragleave)="dragging.set(false)"
      (drop)="drop($event)"
    >
      <label>
        {{ 'ui.chooseFile' | transloco }}
        <input type="file" (change)="pick($event)" />
      </label>
      <p>{{ 'ui.dropFile' | transloco }}</p>
    </div>
    @if (tooLarge()) {
      <p role="alert">{{ 'ui.fileTooLarge' | transloco }}</p>
    }
  `,
  styles: `
    .drop-area {
      border: 1px dashed var(--mat-sys-outline);
      padding: 0.75rem;
      border-radius: 0.375rem;
    }
    .dragging {
      border-color: var(--mat-sys-primary);
      background: var(--mat-sys-primary-container);
    }
    input {
      display: block;
      box-sizing: border-box;
      width: 100%;
      margin-top: 0.25rem;
    }
    p {
      margin: 0.5rem 0 0;
    }
  `,
})
export class FileDrop {
  readonly fileSelected = output<File>();
  protected readonly dragging = signal(false);
  protected readonly tooLarge = signal(false);

  protected dragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.select(event.dataTransfer?.files[0]);
  }

  protected pick(event: Event): void {
    const picker = event.target as HTMLInputElement;
    this.select(picker.files?.[0]);
    picker.value = '';
  }

  private select(file?: File): void {
    if (!file) return;
    this.tooLarge.set(file.size > MAX_FILE_BYTES);
    if (!this.tooLarge()) this.fileSelected.emit(file);
  }
}
