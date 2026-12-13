import { expect, it } from 'vitest';
import { detectJsonYaml } from './tool';

it('detects validated JSON collections and YAML mapping lines', () => {
  expect(detectJsonYaml(' {"n": 1} ')?.reasonKey).toBe('json-yaml.matchJson');
  expect(detectJsonYaml('[1, 2]')?.reasonKey).toBe('json-yaml.matchJson');
  expect(detectJsonYaml('root:\n  version: 1')?.reasonKey).toBe('json-yaml.matchYaml');
  expect(detectJsonYaml('[1,]')).toBeNull();
  expect(detectJsonYaml('123')).toBeNull();
});
