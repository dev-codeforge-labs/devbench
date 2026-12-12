import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Read a UTF-8 fixture from the repository root or an absolute path. */
export function loadFixture(path: string): string {
  return readFileSync(resolve(path), 'utf8');
}

/** Read fixture bytes without text decoding. */
export function loadFixtureBytes(path: string): Uint8Array {
  return new Uint8Array(readFileSync(resolve(path)));
}
