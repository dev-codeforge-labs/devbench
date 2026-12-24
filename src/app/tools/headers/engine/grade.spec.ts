import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { finding, gradeFindings } from './findings';
import { analyzeMetaPolicy } from './rules';

describe('grade', () => {
  it("DevBench's own CSP gets an A (minus the meta-tag limitations explained)", () => {
    const html = readFileSync('src/index.html', 'utf8');
    const content = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1];
    expect(content).toBeDefined();
    const report = analyzeMetaPolicy(content!);
    expect(report).toMatchObject({ grade: 'A', score: 98 });
    expect(report.policies[0].findings).toEqual([
      { id: 'unsafeInlineStyle', severity: 'low', subject: 'style-src' },
      { id: 'metaLimits', severity: 'info', subject: '<meta>' },
    ]);
  });

  it('deducts points once per finding type and floors the score at zero', () => {
    expect(gradeFindings([finding('cookieSecure', 'one'), finding('cookieSecure', 'two')])).toEqual(
      { grade: 'A', score: 93 },
    );
    expect(
      gradeFindings([
        finding('unsafeEval'),
        finding('unsafeInlineScript'),
        finding('missingCsp'),
        finding('sensitiveCache'),
        finding('broadScript'),
        finding('noScriptPolicy'),
      ]),
    ).toEqual({ grade: 'F', score: 0 });
  });
});
