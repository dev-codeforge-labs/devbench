import { expect, it } from 'vitest';
import { toProperties, toYaml } from './convert';
import { parseYaml } from './yaml-flatten';
import { parseProperties } from './properties-parser';

it('properties to yaml and back keeps all keys and values', () => {
  const source = parseProperties(
    'app.nodes[0].host=01\napp.nodes[1].host=true\nempty=\nspace\\ key=\\ hi\\nthere\n__proto__.name=value',
  ).values;
  const yaml = toYaml(source);
  expect(yaml).toContain('- host:');
  expect(parseProperties(toProperties(parseYaml(yaml)[0].values)).values).toEqual(source);
});
it('keeps sparse indices and scalar/branch collisions', () => {
  const source = parseProperties('app=ok\napp.list[7]=7').values;
  expect(parseYaml(toYaml(source))[0].values).toEqual(source);
});
