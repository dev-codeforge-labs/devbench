import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('CSP meta contains connect-src none and trusted types', () => {
  const source = readFileSync('src/index.html', 'utf8');
  const head = new DOMParser().parseFromString(source, 'text/html').head;
  const policies = head.querySelectorAll<HTMLMetaElement>(
    'meta[http-equiv="Content-Security-Policy" i]',
  );
  expect(policies).toHaveLength(1);
  const directives = policies[0].content.split(';').map((part) => part.trim().split(/\s+/));
  expect(directives.sort()).toEqual(
    [
      ['default-src', "'self'"],
      ['script-src', "'self'"],
      ['style-src', "'self'", "'unsafe-inline'"],
      ['img-src', "'self'", 'data:', 'blob:'],
      ['font-src', "'self'"],
      ['connect-src', "'none'"],
      ['worker-src', "'self'", 'blob:'],
      ['object-src', "'none'"],
      ['base-uri', "'self'"],
      ['form-action', "'none'"],
      ['require-trusted-types-for', "'script'"],
      ['trusted-types', 'angular', 'angular#bundler', 'devbench-worker'],
    ].sort(),
  );
});
