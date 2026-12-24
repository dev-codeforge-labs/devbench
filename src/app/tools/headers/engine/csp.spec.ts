import { describe, expect, it } from 'vitest';
import { effectiveSource, parseCsp, sourceKind } from './csp';
import { analyzeCsp } from './csp-rules';

describe('CSP', () => {
  it('default-src fallback per directive', () => {
    const policy = parseCsp(
      "default-src 'none'; script-src 'self'; child-src https://frame.example",
    );
    const name = (directive: string) => effectiveSource(policy, directive)?.name;
    expect(name('img-src')).toBe('default-src');
    expect(name('object-src')).toBe('default-src');
    expect(name('script-src-elem')).toBe('script-src');
    expect(name('script-src-attr')).toBe('script-src');
    expect(name('style-src-attr')).toBe('default-src');
    expect(name('worker-src')).toBe('child-src');
    expect(name('frame-src')).toBe('child-src');
    for (const directive of ['frame-ancestors', 'base-uri', 'form-action']) {
      expect(name(directive)).toBeUndefined();
    }
    expect(effectiveSource(parseCsp("default-src 'none'; img-src"), 'img-src')).toEqual({
      name: 'img-src',
      sources: [],
    });
    expect(effectiveSource(parseCsp("script-src 'self'"), 'worker-src')?.name).toBe('script-src');
  });

  it('unsafe-inline ignored note when a nonce is present', () => {
    const policy = parseCsp("SCRIPT-SRC 'unsafe-inline' 'nonce-YWJj'; style-src 'unsafe-inline'");
    const results = analyzeCsp(policy, false);
    expect(results).toContainEqual({
      id: 'ignoredInline',
      severity: 'info',
      subject: 'script-src',
    });
    expect(results).toContainEqual({
      id: 'unsafeInlineStyle',
      severity: 'low',
      subject: 'style-src',
    });
    expect(results.map(({ id }) => id)).not.toContain('unsafeInlineScript');
    expect(policy.directives.get('script-src')).toEqual(["'unsafe-inline'", "'nonce-YWJj'"]);
  });

  it('classifies CSP sources and honors the first duplicate directive', () => {
    const sources = ["'self'", "'nonce-Ab+/x_-'", "'sha256-YWJj='", 'https:', '*.example.test'];
    const policy = parseCsp(`script-src ${sources.join(' ')}; Script-Src 'none'; broken=name`);
    expect(policy.duplicates).toEqual(['script-src']);
    expect(policy.invalidDirectives).toEqual(['broken=name']);
    expect(policy.directives.get('script-src')?.map(sourceKind)).toEqual([
      'keyword',
      'nonce',
      'hash',
      'scheme',
      'host',
    ]);
    expect(analyzeCsp(policy, false).map(({ id }) => id)).toEqual(
      expect.arrayContaining(['cspDuplicate', 'cspSyntax', 'broadScript', 'broadSource']),
    );
  });

  it('explains strict-dynamic, deprecated directives and report-uri', () => {
    const report = (script: string) =>
      analyzeCsp(
        parseCsp(
          `default-src 'none'; script-src ${script}; report-uri /reports; plugin-types application/pdf; block-all-mixed-content`,
        ),
        false,
      );
    const results = report("'strict-dynamic' 'sha256-YWJj=' https: 'unsafe-eval'");
    expect(results.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        'strictDynamic',
        'nonceOrHash',
        'unsafeEval',
        'deprecated',
        'reportUri',
      ]),
    );
    expect(results.map(({ id }) => id)).not.toContain('broadScript');
    expect(report("'strict-dynamic' https:")).toContainEqual(
      expect.objectContaining({
        id: 'strictDynamicAnchor',
        subject: 'script-src',
      }),
    );
  });
});
