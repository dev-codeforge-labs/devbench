import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { appConfig } from './app.config';
import { NotFound } from './pages/not-found/not-found.component';

describe('app routes', () => {
  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    await TestBed.inject(ApplicationInitStatus).donePromise;
  });

  it('unknown tool id routes to not-found', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/tools/no-such-tool', NotFound);
    expect(TestBed.inject(Router).url).toBe('/not-found');
    expect(harness.routeNativeElement?.querySelector('input[type=search]')).toBeTruthy();
  });

  it('shows the searchable not-found page for unknown paths', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/unlisted/path', NotFound);
    expect(harness.routeNativeElement?.textContent).toContain('Page not found');
    expect(harness.routeNativeElement?.querySelector('input[type=search]')).toBeTruthy();
  });
});
