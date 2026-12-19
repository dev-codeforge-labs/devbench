import { bindingId } from './relaxed-binding';

export function resolvePlaceholders(values: ReadonlyMap<string, string>) {
  const source = new Map([...values].map(([key, value]) => [bindingId(key), value]));
  const cache = new Map<string, string>();
  const pending = new Set<string>();
  const cycles = new Set<string>();
  function expand(text: string, depth: number): string {
    if (depth > 100) throw new RangeError('Placeholder nesting limit');
    let out = '',
      start = 0;
    for (let open = text.indexOf('${'); open >= 0; open = text.indexOf('${', start)) {
      let nesting = 1,
        colon = -1,
        end = open + 2;
      for (; end < text.length; end++) {
        if (text.startsWith('${', end)) {
          nesting++;
          end++;
        } else if (text[end] === '}' && --nesting === 0) break;
        else if (text[end] === ':' && nesting === 1 && colon < 0) colon = end;
      }
      if (end === text.length) break;
      const key = bindingId(expand(text.slice(open + 2, colon < 0 ? end : colon), depth + 1));
      let replacement = text.slice(open, end + 1);
      if (pending.has(key)) cycles.add([...pending, key].join(' → '));
      else if (source.has(key)) replacement = resolve(key, depth + 1);
      else if (colon >= 0) replacement = expand(text.slice(colon + 1, end), depth + 1);
      out += text.slice(start, open) + replacement;
      if (out.length > 2000000) throw new RangeError('Placeholder expansion limit');
      start = end + 1;
    }
    return out + text.slice(start);
  }
  function resolve(key: string, depth: number): string {
    const known = cache.get(key);
    if (known !== undefined) return known;
    pending.add(key);
    const value = expand(source.get(key)!, depth);
    pending.delete(key);
    cache.set(key, value);
    return value;
  }
  return {
    values: new Map([...values.keys()].map((key) => [key, resolve(bindingId(key), 0)])),
    cycles: [...cycles],
  };
}
