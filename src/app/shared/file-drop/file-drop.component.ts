import { Component, input, output, signal } from '@angular/core';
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
        <input type="file" [multiple]="multiple()" (change)="pick($event)" />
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
  readonly multiple = input(false);
  readonly fileSelected = output<File>();
  readonly filesSelected = output<File[]>();
  protected readonly dragging = signal(false);
  protected readonly tooLarge = signal(false);

  protected dragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.select(event.dataTransfer?.files);
  }

  protected pick(event: Event): void {
    const picker = event.target as HTMLInputElement;
    this.select(picker.files);
    picker.value = '';
  }

  private select(files?: FileList | null): void {
    if (!files?.length) return;
    if (this.multiple()) {
      const batch = Array.from(files);
      this.tooLarge.set(batch.some((file) => file.size > MAX_FILE_BYTES));
      if (!this.tooLarge()) this.filesSelected.emit(batch);
    } else {
      const file = files[0];
      this.tooLarge.set(file.size > MAX_FILE_BYTES);
      if (!this.tooLarge()) this.fileSelected.emit(file);
    }
  }
}
