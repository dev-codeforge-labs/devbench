import { parseCurl } from './options';
import { parseFetch } from './reverse';
import type { Shell } from './tokenize';

export interface CurlInput {
  source: string | Blob;
  shell?: Shell;
}

export function readCommand(source: string, shell?: Shell) {
  const reverse = /^\s*(?:await\s+)?fetch\s*\(/.test(source);
  return { reverse, ...(reverse ? parseFetch(source) : parseCurl(source, shell)) };
}
