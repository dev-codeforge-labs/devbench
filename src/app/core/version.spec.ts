import { describe, expect, it } from 'vitest';
import { version } from '../../../package.json';
import { APP_VERSION } from './version';

describe('APP_VERSION', () => {
  it('should expose the package version', () => {
    expect(APP_VERSION).toBe(version);
  });
});
