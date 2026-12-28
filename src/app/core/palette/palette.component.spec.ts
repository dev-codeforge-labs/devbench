import { Dialog } from '@angular/cdk/dialog';
import { ApplicationInitStatus, ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '../../app.config';
import { PaletteActions } from './palette-actions';
import { Palette, type PaletteItem } from './palette.component';

describe('Palette', () => {
  const home = vi.fn(),
    settings = vi.fn();
  beforeEach(() =>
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
    }),
  );
  it('arrow keys and enter run the selected item', async () => {
    await TestBed.inject(ApplicationInitStatus).donePromise;
    const dialog = TestBed.inject(Dialog);
    const ref = dialog.open<PaletteItem>(Palette);
    ref.closed.subscribe((item) => void item?.run());
    await TestBed.inject(ApplicationRef).whenStable();
    const search = document.querySelector<HTMLInputElement>('#palette-query')!;
    const key = (key: string) =>
      search.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    const selected = () => search.getAttribute('aria-activedescendant');
    expect(selected()).toBe('palette-tool-cidr');
    const down = async (id: string) => {
      key('ArrowDown');
      await TestBed.inject(ApplicationRef).whenStable();
      expect(selected()).toBe(id);
    };
    await down('palette-tool-cron');
    await down('palette-tool-curl');
    await down('palette-tool-decoder');
    await down('palette-tool-diff');
    await down('palette-tool-hash');
    await down('palette-tool-headers');
    await down('palette-tool-hibernate-log');
    await down('palette-tool-jakarta');
    await down('palette-tool-java-escape');
    await down('palette-tool-json-yaml');
    await down('palette-tool-jvm-flags');
    await down('palette-tool-jwt');
    await down('palette-tool-secrets');
    await down('palette-tool-spring-config');
    await down('palette-tool-stack-trace');
    await down('palette-tool-thread-dump');
    await down('palette-tool-time');
    await down('palette-tool-uuid');
    await down('palette-action-home');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-uuid');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-time');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-thread-dump');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-stack-trace');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-spring-config');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-secrets');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-jwt');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-jvm-flags');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-json-yaml');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-java-escape');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-jakarta');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-hibernate-log');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-headers');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-hash');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-diff');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-decoder');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-curl');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-cron');
    key('ArrowUp');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(selected()).toBe('palette-tool-cidr');
    for (let i = 0; i < 19; i++) key('ArrowDown');
    key('Enter');
    expect(home).toHaveBeenCalledOnce();
    expect(settings).not.toHaveBeenCalled();
    expect(dialog.openDialogs).toHaveLength(0);
  });
});
