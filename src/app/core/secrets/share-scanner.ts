import { scanSecrets } from './scan';

// A snapshot may contain pasted configuration with JSON-escaped quotes and newlines.
export function scanSnapshot(json: string): { ruleId: string }[] {
  const ids = new Set<string>();
  const collect = (text: string) => {
    for (const { ruleId } of scanSecrets(text)) ids.add(ruleId);
  };
  collect(json);
  JSON.parse(json, (key, value: unknown) => {
    if (key) collect(key);
    if (typeof value === 'string') collect(value);
    return value;
  });
  return Array.from(ids, (ruleId) => ({ ruleId }));
}
