import { expect, it } from 'vitest';
import { activation } from './effective';
import { parseYaml } from './yaml-flatten';

it('flattens multi-document profiles and lists', () => {
  const docs = parseYaml(
    'spring:\n  config:\n    activate:\n      on-profile: dev\nservers: [{port: 42}, {port: 43}]\n---\nspring.profiles: prod\nservers: [public]',
  );
  expect(docs.map(activation)).toEqual(['dev', 'prod']);
  expect([...docs[0].values]).toContainEqual(['servers[1].port', '43']);
  expect(docs[1].values.get('servers[0]')).toBe('public');
});
it('rejects recursive YAML aliases', () => {
  expect(() => parseYaml('tree: &tree {child: *tree}')).toThrow();
});
