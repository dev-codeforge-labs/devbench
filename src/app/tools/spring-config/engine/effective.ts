import { bindingId, kebabKey } from './relaxed-binding';
import { parseProperties, type ConfigDocument } from './properties-parser';
import { parseYaml } from './yaml-flatten';

export interface ConfigFile {
  name: string;
  documents: ConfigDocument[];
}

export function readConfig(name: string, text: string): ConfigFile {
  return { name, documents: /\.ya?ml$/i.test(name) ? parseYaml(text) : [parseProperties(text)] };
}

export function activation(doc: ConfigDocument): string {
  return (
    doc.values.get('spring.config.activate.on-profile') ??
    doc.values.get('spring.profiles') ??
    [...doc.values]
      .filter(([key]) => /^spring\.(config\.activate\.on-profile|profiles)\[\d+\]$/.test(key))
      .map(([, value]) => value)
      .join(',')
  );
}

function matches(expression: string, profiles: readonly string[]): boolean {
  const tokens = expression.match(/[()!&|,]|[^()!&|,\s]+/g) ?? [];
  if (!tokens.length) return true;
  let index = 0;
  function atom(): boolean {
    const token = tokens[index++];
    if (token === '!') return !atom();
    if (token === '(') {
      const match = group();
      if (tokens[index++] !== ')') throw new SyntaxError('Invalid profile expression');
      return match;
    }
    if (!token || /^[)&|,]$/.test(token)) throw new SyntaxError('Invalid profile expression');
    return profiles.includes(token);
  }
  function group(): boolean {
    let result = atom();
    let operator;
    while (index < tokens.length && tokens[index] !== ')') {
      const op = tokens[index++].replace(',', '|');
      if (!['&', '|'].includes(op) || (operator && operator !== op))
        throw new SyntaxError('Invalid profile expression');
      operator = op;
      const right = atom();
      result = op === '&' ? result && right : result || right;
    }
    return result;
  }
  const result = group();
  if (index !== tokens.length) throw new SyntaxError('Invalid profile expression');
  return result;
}

export function effective(files: ConfigFile[], active: string[]): Map<string, string> {
  const profiles = active.length ? active : ['default'];
  const values = new Map<string, string>();
  const names = new Map<string, string>();
  const ranked = files
    .map((file) => {
      const profile = /^application-(.+)\.(?:properties|ya?ml)$/i.exec(file.name)?.[1];
      return { file, rank: profile ? profiles.indexOf(profile) + 1 : 0, profile };
    })
    .filter((item) => !item.profile || item.rank)
    .sort((a, b) => a.rank - b.rank);
  for (const { file } of ranked) {
    for (const doc of file.documents) {
      if (!matches(activation(doc), profiles)) continue;
      for (const [key, value] of doc.values) {
        const id = bindingId(key);
        const name = names.get(id) ?? kebabKey(key);
        names.set(id, name);
        values.set(name, value);
      }
    }
  }
  return values;
}
