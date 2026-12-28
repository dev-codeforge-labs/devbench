import { describe, expect, it } from 'vitest';
import { lintCommand } from './lint';

const kinds = (source: string, major: number, update?: number) =>
  lintCommand(source, { major, update }).rows.map((row) => row.issues.map((issue) => issue.kind));

describe('JVM flag linter', () => {
  it('flags CMS as removed on 17 and deprecated on 11', () => {
    const cms = '-XX:+UseConcMarkSweepGC';
    expect(kinds(cms, 8)).toEqual([[]]);
    expect(kinds(cms, 11)).toEqual([['deprecated']]);
    expect(lintCommand(cms, { major: 14 }).rows[0].issues).toEqual([
      { kind: 'obsolete', version: 14 },
    ]);
    expect(lintCommand(cms, { major: 17 }).rows[0].issues).toEqual([
      { kind: 'expired', version: 15 },
    ]);
  });

  it('detects conflicting gc selections and xmx with ram percentage', () => {
    const { rows } = lintCommand(
      'java -XX:+UseG1GC -Xmx2g -XX:+UseZGC -XX:MaxRAMPercentage=75 -jar app.jar -Xmx1g',
      { major: 21 },
    );
    expect(rows.map((row) => row.issues)).toEqual([
      [{ kind: 'conflict', other: '-XX:+UseZGC' }],
      [{ kind: 'conflict', other: '-XX:MaxRAMPercentage=75' }],
      [{ kind: 'conflict', other: '-XX:+UseG1GC' }],
      [{ kind: 'conflict', other: '-Xmx2g' }],
      [],
    ]);
    expect(kinds('-XX:+UseG1GC -XX:-UseG1GC -XX:+UseZGC', 21)).toEqual([[], ['duplicate'], []]);
  });

  it('reports duplicate, unknown, invalid and unavailable options', () => {
    expect(kinds('-Xmx1g -XX:MaxHeapSize=2g', 21)).toEqual([[], ['duplicate']]);
    expect(kinds('-Da=1 -Db=2 -Da=3', 21)).toEqual([[], [], ['duplicate']]);
    expect(kinds('-XX:+NoSuchFlag -Xmxlots', 21)).toEqual([['unknown'], ['invalid']]);
    expect(kinds('-XX:MaxRAMPercentage=75', 8, 181)).toEqual([['unavailable']]);
    expect(kinds('-XX:MaxRAMPercentage=75', 8, 191)).toEqual([[]]);
  });

  it('reads JAVA_OPTS and explains every known option', () => {
    const { rows, unclosedQuote } = lintCommand('export JAVA_OPTS="-Xms1g -Dname=\'a b\'"', {
      major: 21,
    });
    expect(unclosedQuote).toBe(false);
    expect(rows.map((row) => row.descriptionKey)).toEqual([
      'jvm-flags.flag.InitialHeapSize',
      'jvm-flags.flag.property',
    ]);
    expect(lintCommand('-Dname="open', { major: 21 }).unclosedQuote).toBe(true);
  });
});
