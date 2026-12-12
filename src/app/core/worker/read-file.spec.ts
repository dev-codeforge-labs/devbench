import { describe, expect, it } from 'vitest';
import { readFileChunks, readFileText } from './read-file';

describe('file readers', () => {
  it('reads in chunks and honours abort', async () => {
    const file = new File([Uint8Array.of(1, 2, 3, 4, 5)], 'bytes');
    const chunks: number[][] = [];
    for await (const chunk of readFileChunks(file, 2)) chunks.push(Array.from(chunk));
    expect(chunks).toEqual([[1, 2], [3, 4], [5]]);

    const controller = new AbortController();
    const reader = readFileChunks(file, 2, { signal: controller.signal });
    expect((await reader.next()).value).toEqual(Uint8Array.of(1, 2));
    controller.abort();
    await expect(reader.next()).rejects.toMatchObject({ name: 'AbortError' });

    const inFlight = new AbortController();
    const text = readFileText(file, { signal: inFlight.signal });
    inFlight.abort();
    await expect(text).rejects.toMatchObject({ name: 'AbortError' });
    await expect(
      readFileText(new File([], 'empty'), { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('decodes UTF-8 characters split across chunks and handles empty files', async () => {
    const text = 'a'.repeat(1024 * 1024 - 1) + '😀!';
    expect((await readFileText(new File([text], 'unicode.txt'))) === text).toBe(true);
    expect(await readFileText(new File([], 'empty'))).toBe('');
    await expect(readFileChunks(new Blob(), 0).next()).rejects.toThrow(RangeError);
  });
});
