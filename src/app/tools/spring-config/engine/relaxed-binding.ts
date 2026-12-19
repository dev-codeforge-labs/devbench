export function kebabKey(key: string): string {
  if (/^[A-Z0-9_]+$/.test(key)) {
    return key
      .toLowerCase()
      .replace(/_(\d+)(?=_|$)/g, '[$1]')
      .replace(/_$/, '')
      .replaceAll('_', '.');
  }
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .replaceAll('_', '-')
    .toLowerCase();
}

// Environment variable names omit hyphens, so compare on the same folded identity.
export function bindingId(key: string): string {
  return kebabKey(key).replaceAll('-', '');
}
