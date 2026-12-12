import { expect, it } from 'vitest';
import { trustedWorkerURL } from './trusted-worker-url';

it('accepts a JavaScript bundle from the application directory', () => {
  const bundle = new URL('./worker-123.js', document.baseURI);
  expect(String(trustedWorkerURL(bundle))).toBe(bundle.href);
});

it('rejects external URLs, blob URLs and non-bundle paths', () => {
  for (const input of [
    'https://other.invalid/worker.js',
    `blob:${location.origin}/worker.js`,
    './assets/data.json',
    './worker.js?source=other',
  ]) {
    expect(() => trustedWorkerURL(new URL(input, document.baseURI))).toThrow(TypeError);
  }
});
