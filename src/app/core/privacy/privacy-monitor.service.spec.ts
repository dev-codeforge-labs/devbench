import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { PrivacyMonitor } from './privacy-monitor.service';

afterEach(() => {
  TestBed.resetTestingModule();
  vi.unstubAllGlobals();
});

it('counts violations', () => {
  const monitor = TestBed.inject(PrivacyMonitor);
  expect(monitor.violationCount()).toBe(0);
  document.dispatchEvent(new Event('securitypolicyviolation'));
  document.dispatchEvent(new Event('securitypolicyviolation'));
  expect(monitor.violationCount()).toBe(2);
  expect(monitor.crossOriginCount()).toBe(0);

  TestBed.resetTestingModule();
  document.dispatchEvent(new Event('securitypolicyviolation'));
  expect(monitor.violationCount()).toBe(2);
});

it('counts only cross-origin resources', () => {
  const observe = vi.fn();
  const disconnect = vi.fn();
  let deliverEntries!: (urls: string[]) => void;
  vi.stubGlobal(
    'PerformanceObserver',
    class {
      readonly observe = observe;
      readonly disconnect = disconnect;

      constructor(callback: (entries: { getEntries: () => { name: string }[] }) => void) {
        deliverEntries = (urls) => callback({ getEntries: () => urls.map((name) => ({ name })) });
      }
    },
  );

  const monitor = TestBed.inject(PrivacyMonitor);
  expect(observe).toHaveBeenCalledWith({ type: 'resource', buffered: true });
  const sameOrigin = new URL('/chunk.js', document.location.href).href;
  deliverEntries([sameOrigin]);
  expect(monitor.crossOriginCount()).toBe(0);
  deliverEntries([sameOrigin, 'https://other.example/chunk.js']);
  deliverEntries(['https://other.example/styles.css']);
  expect(monitor.crossOriginCount()).toBe(2);
  expect(monitor.violationCount()).toBe(0);

  TestBed.resetTestingModule();
  expect(disconnect).toHaveBeenCalledOnce();
});
