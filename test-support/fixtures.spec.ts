import { describe, expect, it } from 'vitest';
import { loadFixture, loadFixtureBytes } from './fixtures';

const fixturePath = 'fixtures/java-version/version.txt';

describe('fixture helpers', () => {
  it('loads text and bytes fixtures', () => {
    const text = loadFixture(fixturePath);
    const bytes = loadFixtureBytes(fixturePath);
    expect(text).toContain('version');
    expect(new TextDecoder().decode(bytes)).toBe(text);
    expect(bytes.byteLength).toBeGreaterThan(0);
  });
});
