// @vitest-environment node
import { expect, it } from 'vitest';
import { corpus } from './corpus.test-data';
import { generateFetch } from './generate-fetch';
import { parseCurl } from './options';

it('snapshot for the corpus', () => {
  expect(Object.fromEntries(
    Object.entries(corpus).map(([name, command]) => [name, generateFetch(parseCurl(command).request).code]),
  )).toMatchSnapshot();
});
