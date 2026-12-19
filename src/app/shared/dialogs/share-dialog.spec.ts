import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';
import { appConfig } from '../../app.config';
import { TOOL_DEFINITIONS } from '../../core/registry/tool-registry.service';
import { decodeState, encodeState } from '../../core/state/state-codec';
import { SECRET_SCANNER } from '../../core/state/tool-state.service';
import { decoder } from '../../tools/decoder/tool';

describe('ShareDialog', () => {
  it.each([
    { sensitive: true, findings: [] },
    { sensitive: false, findings: [{ ruleId: 'github' }] },
  ])(
    'warns for sensitive tools and for scanner findings ($sensitive, $findings)',
    async ({ sensitive, findings }) => {
      const scan = vi.fn(() => findings);
      TestBed.configureTestingModule({ providers: appConfig.providers });
      TestBed.overrideProvider(TOOL_DEFINITIONS, { useValue: [{ ...decoder, sensitive }] });
      TestBed.overrideProvider(SECRET_SCANNER, { useValue: { scan } });
      await TestBed.inject(ApplicationInitStatus).donePromise;

      const state = { text: 'Original input', useEditor: false };
      const payload = await encodeState(JSON.stringify(state));
      const harness = await RouterTestingHarness.create(`/tools/decoder?s=${payload}`);
      const page = harness.routeNativeElement!;
      const dialog = page.querySelector('dialog')!;
      // jsdom does not implement modal dialog methods.
      dialog.showModal = () => {
        dialog.open = true;
      };
      dialog.close = () => {
        dialog.open = false;
        dialog.dispatchEvent(new Event('close'));
      };

      const trigger = page.querySelector<HTMLButtonElement>('app-share-dialog > button')!;
      const input = page.querySelector('textarea')!;
      await vi.waitFor(() => {
        harness.detectChanges();
        expect(input.value).toBe(state.text);
      });
      trigger.click();
      harness.detectChanges();
      expect(scan).toHaveBeenCalledWith(JSON.stringify(state));
      expect(dialog.open).toBe(true);
      expect(Array.from(dialog.querySelectorAll('li'), (item) => item.textContent?.trim())).toEqual(
        findings.length ? ['GitHub token'] : [],
      );
      expect(dialog.querySelector('[role=alert]')?.textContent).toContain('sensitive information');
      expect(dialog.querySelector('input')).toBeNull();

      dialog.querySelector<HTMLButtonElement>('button:last-child')!.click();
      harness.detectChanges();
      expect(dialog.open).toBe(false);
      expect(dialog.querySelector('input')).toBeNull();

      trigger.click();
      harness.detectChanges();
      input.value = 'Changed after the scan';
      input.dispatchEvent(new Event('input'));
      dialog.querySelector('button')!.click();

      await vi.waitFor(() => {
        harness.detectChanges();
        expect(dialog.querySelector('input')?.value).toContain('#/tools/decoder?s=1.');
      });
      const url = new URL(dialog.querySelector('input')!.value);
      expect(url.search).toBe('');
      await expect(decodeState(url.hash.split('?s=')[1])).resolves.toEqual(state);
    },
  );
});
