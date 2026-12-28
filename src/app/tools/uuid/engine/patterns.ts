// The paste detector loads this module at startup, so keep it small.
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

export function detectUuidOrUlid(s: string) {
  s = s.trim();
  return UUID_RE.test(s) || ULID_RE.test(s);
}
