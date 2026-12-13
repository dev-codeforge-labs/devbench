import { Dialog } from '@angular/cdk/dialog';
import { ApplicationInitStatus, ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '../../app.config';
import { PaletteActions } from './palette-actions';
import { Palette, type PaletteItem } from './palette.component';

describe('Palette', () => {
  const home = vi.fn();
  const settings = vi.fn();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        {
          provide: PaletteActions,
          useValue: {
            entries: [
              { id: 'home', titleKey: 'palette.home', run: home },
              { id: 'settings', titleKey: 'shell.settings', run: settings },
            ],
          },
        },
      ],
    });
  });

  it('arrow keys and enter run the selected item', async () => {
    await TestBed.inject(ApplicationInitStatus).donePromise;
    const dialog = TestBed.inject(Dialog);
    const ref = dialog.open<PaletteItem>(Palette);
    ref.closed.subscribe((item) => void item?.run());
    await TestBed.inject(ApplicationRef).whenStable();
    const search = document.querySelector<HTMLInputElement>('#palette-query')!;

    const key = (key: string) =>
      search.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-decoder');
    key('ArrowDown');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-hash');
    key('ArrowDown');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-json-yaml');
    key('ArrowDown');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-jwt');
    key('ArrowDown');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-action-home');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-jwt');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-json-yaml');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-hash');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(search.getAttribute('aria-activedescendant')).toBe('palette-tool-decoder');
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    key('Enter');

    expect(home).toHaveBeenCalledOnce();
    expect(settings).not.toHaveBeenCalled();
    expect(dialog.openDialogs).toHaveLength(0);
  });
});
