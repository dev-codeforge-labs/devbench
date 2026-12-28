import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import en from '../i18n/en.json';
import { flagsByName, flagsData, flagStatus } from './flags-data';

const releases = [8, 11, 17, 21, 25];

function capture(major: number) {
  const path = `fixtures/jvm-flags/jdk${major}.txt`;
  const { platform, toolVersion } = JSON.parse(loadFixture(`${path}.meta.json`)) as {
    platform: string;
    toolVersion: string;
  };
  const update = major === 8 ? Number(toolVersion.split('_')[1]) : undefined;
  const names = new Set(
    [...loadFixture(path).matchAll(/^\s*\w+\s+(\w+)\s+:?=/gm)].map((match) => match[1]),
  );
  const flags = flagsData.filter(
    (flag) => flag.category !== 'launcher' && (!flag.linuxOnly || platform === 'linux'),
  );
  return { java: { major, update }, names, flags };
}

describe('JVM flag data', () => {
  it.each(releases)(
    'every flag marked as existing in version %i appears in the PrintFlagsFinal fixture',
    (major) => {
      const { java, names, flags } = capture(major);
      const missing = flags
        .filter((flag) => ['available', 'deprecated'].includes(flagStatus(flag, java)))
        .filter((flag) => !names.has(flag.name));
      expect(names.size).toBeGreaterThan(500);
      expect(missing.map((flag) => flag.name)).toEqual([]);
    },
  );

  it.each(releases)('every curated flag in the fixture for %i is marked as existing', (major) => {
    const { java, names, flags } = capture(major);
    const wrong = flags
      .filter((flag) => names.has(flag.name))
      .filter((flag) => !['available', 'deprecated'].includes(flagStatus(flag, java)));
    expect(wrong.map((flag) => flag.name)).toEqual([]);
  });

  it('has unique names and exactly one description for each flag', () => {
    expect(flagsByName.size).toBe(flagsData.length);
    expect(Object.keys(en.flag).sort()).toEqual(flagsData.map((flag) => flag.name).sort());
  });

  it('cites a JEP or JDK bug above every flag with a lifecycle change', () => {
    const lines = loadFixture('src/app/tools/jvm-flags/engine/flags-data.ts').split(/\r?\n/);
    for (const flag of flagsData) {
      if (!flag.deprecated && !flag.obsolete && !flag.expired) continue;
      const index = lines.findIndex((line) => line.includes(`flag('${flag.name}'`));
      expect(lines[index - 1], flag.name).toMatch(/^\s*\/\/ .*(?:JEP \d+|JDK-\d+)/);
    }
  });

  it('ignores permanent generation flags until Java 17 rejects them', () => {
    const flag = flagsByName.get('MaxPermSize')!;
    expect(flagStatus(flag, { major: 11 })).toBe('obsolete');
    expect(flagStatus(flag, { major: 17 })).toBe('expired');
  });
});
