import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

interface FixtureMetadata {
  command: string;
  tool: string;
  toolVersion: string;
  producedAt: string;
  synthetic: boolean;
}

function fixtureFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      if (relative('fixtures', path).split(/[\\/]/).includes('generators')) return [];
      return fixtureFiles(path);
    }
    if (name.toLowerCase() === 'readme.md' || name.endsWith('.meta.json')) return [];
    return [path];
  });
}

describe('fixture metadata', () => {
  it('every fixture has a valid meta file', () => {
    const files = fixtureFiles('fixtures');
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const metadataPath = `${file}.meta.json`;
      let metadata: FixtureMetadata;
      try {
        metadata = JSON.parse(readFileSync(metadataPath, 'utf8')) as FixtureMetadata;
      } catch (error) {
        throw new Error(`Missing or invalid metadata for ${file}: ${String(error)}`, { cause: error });
      }
      expect(metadata.command, file).toEqual(expect.any(String));
      expect(metadata.command.trim(), file).not.toBe('');
      expect(metadata.tool, file).toEqual(expect.any(String));
      expect(metadata.tool.trim(), file).not.toBe('');
      expect(metadata.toolVersion, file).toEqual(expect.any(String));
      expect(metadata.toolVersion.trim(), file).not.toBe('');
      expect(metadata.producedAt, file).toEqual(expect.any(String));
      expect(Number.isNaN(Date.parse(metadata.producedAt)), file).toBe(false);
      expect(metadata.synthetic, file).toEqual(expect.any(Boolean));
    }
  });
});
