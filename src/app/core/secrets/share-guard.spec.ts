import { randomBytes } from 'node:crypto';
import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { expect, it, vi } from 'vitest';
import { appConfig } from '../../app.config';
import { scanSnapshot } from './share-scanner';

it('share dialog lists findings from the real scanner', async () => {
  TestBed.configureTestingModule({ providers: appConfig.providers });
  await TestBed.inject(ApplicationInitStatus).donePromise;
  const harness = await RouterTestingHarness.create('/tools/decoder');
  const page = harness.routeNativeElement!;
  const dialog = page.querySelector('dialog')!;
  dialog.showModal = () => {
    dialog.open = true;
  };
  const secret = randomBytes(6).toString('hex');
  const key = 'ghp_' + randomBytes(18).toString('hex');
  const input = page.querySelector('textarea')!;
  input.value = 'first line\n' + JSON.stringify({ password: secret, nested: [key] });
  input.dispatchEvent(new Event('input'));
  page.querySelector<HTMLButtonElement>('app-share-dialog > button')!.click();
  await vi.waitFor(() => {
    harness.detectChanges();
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Credential assignment');
    expect(dialog.textContent).toContain('GitHub token');
    expect(dialog.textContent).not.toContain(key);
    expect(dialog.textContent).not.toContain(secret);
    expect(dialog.querySelector('input')).toBeNull();
  });
});

it('scans nested snapshot fields and decoded configuration text', () => {
  const value = randomBytes(5).toString('hex');
  expect(scanSnapshot(JSON.stringify({ options: [{ password: value }] }))).toEqual([
    { ruleId: 'assignment' },
  ]);
  expect(scanSnapshot(JSON.stringify({ text: 'port=80\npwd=' + value }))).toEqual([
    { ruleId: 'assignment' },
  ]);
  expect(scanSnapshot(JSON.stringify({ text: 'port=80\npwd=changeme' }))).toEqual([]);
});
