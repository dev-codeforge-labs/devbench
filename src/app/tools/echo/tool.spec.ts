import { describe, expect, it } from 'vitest';
import { echo } from './tool';

describe('Echo', () => {
  it('detects only the literal echo: prefix', () => {
    expect(echo.detect?.('echo:hello')).toEqual({
      toolId: 'echo',
      confidence: 1,
      reasonKey: 'echo.prefix',
    });
    expect(echo.detect?.('before echo:hello')).toBeNull();
    expect(echo.detect?.('Echo:hello')).toBeNull();
  });
});
