import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function readFixture(name: string): string {
  return readFileSync(join('fixtures', 'dependencies', `${name}.txt`), 'utf8');
}

describe('dependency fixtures', () => {
  it('every Maven fixture contains at least one "omitted for conflict" note in verbose mode', () => {
    for (const name of [
      'maven-boot-verbose',
      'maven-boot-quiet',
      'maven-reactor-verbose',
      'maven-java8-verbose',
    ]) {
      expect(readFixture(name), name).toContain('omitted for conflict with');
    }
  });

  it('Gradle fixture contains "->" and "(*)" markers', () => {
    for (const name of ['gradle-runtime', 'gradle-full']) {
      const report = readFixture(name);
      expect(report, name).toContain(' -> ');
      expect(report, name).toMatch(/\(\*\)\r?$/m);
      expect(report, name).not.toMatch(/\bFAILED\b/);
      expect(report, name).toContain('BUILD SUCCESSFUL');
    }
  });

  it('preserves the Maven console, quiet report and reactor boundaries', () => {
    const defaultTree = readFixture('maven-boot-default');
    expect(defaultTree).toContain('[INFO] Downloading from');
    expect(defaultTree).toContain('[INFO] BUILD SUCCESS');
    expect(readFixture('maven-boot-text')).toContain('[INFO] +-');
    expect(readFixture('maven-boot-list')).toContain('The following files have been resolved');
    expect(readFixture('maven-boot-quiet')).not.toContain('[INFO]');

    const reactor = readFixture('maven-reactor-verbose');
    expect(reactor).toContain('Reactor Build Order');
    expect(reactor).toContain('Reactor Summary');
    for (const module of ['api', 'service', 'app']) {
      expect(reactor).toContain(`dev.devbench.fixtures:${module}:jar:1.0.0`);
    }
  });
});
