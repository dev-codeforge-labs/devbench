import { Dialog } from '@angular/cdk/dialog';
import { type Injector } from '@angular/core';
import { Palette, type PaletteItem } from './palette.component';

export function openPalette(injector: Injector, previousFocus: Element | null): void {
  const dialog = injector.get(Dialog);
  if (dialog.openDialogs.length) return;

  const palette = dialog.open<PaletteItem, unknown, Palette>(Palette, {
    ariaLabelledBy: 'palette-title',
    ariaModal: true,
    autoFocus: '#palette-query',
    restoreFocus: previousFocus instanceof HTMLElement ? previousFocus : true,
  });
  palette.closed.subscribe((item) => void item?.run());
}
