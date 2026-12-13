import { createHash } from 'node:crypto';
import { ApplicationInitStatus, DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '../../app.config';
import { decodeState, encodeState, MAX_SHARE_LENGTH } from './state-codec';
import { ToolStateService } from './tool-state.service';

describe('ToolStateService', () => {
  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    await TestBed.inject(ApplicationInitStatus).donePromise;
  });

  it('restores state from route query on load', async () => {
    const state = { text: 'Café 🌱', useEditor: true };
    const payload = await encodeState(JSON.stringify(state));
    const harness = await RouterTestingHarness.create(`/tools/decoder?s=${payload}`);
    const service = harness.routeDebugElement!.injector.get(ToolStateService);
    await vi.waitFor(() => {
      harness.detectChanges();
      const page = harness.routeNativeElement!;
      expect(page.querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(true);
      expect(page.querySelector('.final-output .cm-content')?.textContent).toBe(state.text);
    });

    const currentUrl = new URL(TestBed.inject(DOCUMENT).location.href);
    const link = new URL(await service.prepareShare().createLink());
    expect(link.pathname).toBe(currentUrl.pathname);
    expect(link.search).toBe('');
    expect(link.hash).toMatch(/^#\/tools\/decoder\?s=1\./);
    await expect(decodeState(link.hash.split('?s=')[1])).resolves.toEqual(state);

    const nextState = { text: 'New state on the same tool route', useEditor: false };
    await harness.navigateByUrl(`/tools/decoder?s=${await encodeState(JSON.stringify(nextState))}`);
    await vi.waitFor(() => {
      harness.detectChanges();
      const page = harness.routeNativeElement!;
      expect(page.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(nextState.text);
      expect(page.querySelector('.final-output .cm-content')?.textContent).toBe(nextState.text);
    });
  });

  it('refuses a complete link over 32 KB even when the payload fits', async () => {
    const text = createHash('shake256', { outputLength: 24_400 })
      .update('share URL limit')
      .digest('base64url');
    const payload = await encodeState(JSON.stringify({ text, useEditor: false }));
    expect(payload.length).toBeLessThanOrEqual(MAX_SHARE_LENGTH);

    const harness = await RouterTestingHarness.create('/tools/decoder');
    const document = TestBed.inject(DOCUMENT);
    const history = document.defaultView!.history;
    const previousUrl = document.location.href;
    history.replaceState(null, '', '/devbench/' + 'a'.repeat(100));
    try {
      const input = harness.routeNativeElement!.querySelector('textarea')!;
      input.value = text;
      input.dispatchEvent(new Event('input'));
      const service = harness.routeDebugElement!.injector.get(ToolStateService);
      await expect(service.prepareShare().createLink()).rejects.toMatchObject({
        code: 'too-large',
      });
    } finally {
      history.replaceState(null, '', previousUrl);
    }
  });

  it('reports an invalid shared state and leaves the tool usable', async () => {
    const harness = await RouterTestingHarness.create('/tools/decoder?s=unsupported');
    const page = harness.routeNativeElement!;
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.querySelector('[role=alert]')?.textContent).toContain(
        'The shared state could not be restored.',
      );
    });
    const input = page.querySelector('textarea')!;
    input.value = 'Still editable';
    input.dispatchEvent(new Event('input'));
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.querySelector('.final-output .cm-content')?.textContent).toBe('Still editable');
    });
  });
});
