import { createHash } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodeState, encodeState, MAX_SHARE_LENGTH, StateCodecError } from './state-codec';

describe('state codec', () => {
  it('round-trips unicode and large json', async () => {
    const state = {
      text: '日本語, café, 👩🏽‍💻, <script>\u0000\n'.repeat(10_000),
      options: { enabled: true, entries: [0, null, '', 'العربية'] },
    };
    const json = JSON.stringify(state);
    const payload = await encodeState(json);
    expect(payload).toMatch(/^1\.[A-Za-z0-9_-]+$/);
    expect(inflateRawSync(Buffer.from(payload.slice(2), 'base64url')).toString('utf8')).toBe(json);
    await expect(decodeState(payload)).resolves.toEqual(state);
  });

  it('rejects unknown versions and corrupt input with a typed error', async () => {
    const invalidJson = deflateRawSync('not JSON').toString('base64url');
    for (const [payload, code] of [
      ['2.eA', 'unsupported-version'],
      ['not-a-payload', 'invalid-state'],
      ['1.ab+c', 'invalid-state'],
      ['1._w', 'invalid-state'],
      [`1.${invalidJson}`, 'invalid-state'],
    ]) {
      const result = decodeState(payload);
      await expect(result).rejects.toBeInstanceOf(StateCodecError);
      await expect(result).rejects.toMatchObject({ code });
    }
  });

  it('refuses payloads over 32 KB', async () => {
    const text = createHash('shake256', { outputLength: MAX_SHARE_LENGTH })
      .update('codec limit')
      .digest('base64url');
    await expect(encodeState(JSON.stringify({ text }))).rejects.toMatchObject({
      code: 'too-large',
    });
    await expect(decodeState(`1.${'A'.repeat(MAX_SHARE_LENGTH - 1)}`)).rejects.toMatchObject({
      code: 'too-large',
    });
  });
});
