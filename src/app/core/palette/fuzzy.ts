function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Returns zero for a non-match and a positive score for a matching subsequence. */
export function fuzzyScore(query: string, value: string): number {
  const text = normalize(value);
  let position = -1;
  let score = 0;
  let matched = false;
  for (const word of normalize(query).trim().split(/\s+/)) {
    for (const letter of word) {
      const next = text.indexOf(letter, position + 1);
      if (next === -1) return 0;
      const wordStart = next === 0 || !/[\p{L}\p{N}]/u.test(text[next - 1]);
      score += 1 + (wordStart ? 4 : 0) + (matched && next === position + 1 ? 3 : 0);
      position = next;
      matched = true;
    }
  }
  return score || 1;
}
