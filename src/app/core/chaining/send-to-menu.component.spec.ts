import { OverlayContainer } from '@angular/cdk/overlay';
import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { appConfig } from '../../app.config';
import { LocaleService } from '../i18n/locale.service';
import { TOOL_DEFINITIONS } from '../registry/tool-registry.service';
import { decoder, diff, jsonYaml } from '../registry/tools';
import { SendToMenu } from './send-to-menu.component';

describe('SendToMenu', () => {
  it('lists compatible tools by translated title', async () => {
    TestBed.configureTestingModule({
      imports: [SendToMenu],
      providers: [
        appConfig.providers,
        { provide: TOOL_DEFINITIONS, useValue: [decoder, diff, jsonYaml] },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'decoder' }) } },
        },
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;
    await TestBed.inject(LocaleService).setLanguage('fr');
    const fixture = TestBed.createComponent(SendToMenu);
    fixture.componentRef.setInput('kind', 'json');
    fixture.componentRef.setInput('value', '{"message":"local"}');
    fixture.detectChanges();
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    try {
      const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
      trigger.click();
      const titles = await Promise.all(
        [diff, jsonYaml].map(async (tool) => (await tool.loadTranslations('fr'))['title']),
      );
      await vi.waitFor(() => {
        fixture.detectChanges();
        const items = [...overlay.querySelectorAll('[role="menuitem"]')];
        expect(items.map((item) => item.textContent?.trim())).toEqual([
          ...titles,
          'Comparer dans Diff',
        ]);
      });
    } finally {
      await TestBed.inject(LocaleService).setLanguage('en');
      localStorage.removeItem('devbench.language');
    }
  });
});
