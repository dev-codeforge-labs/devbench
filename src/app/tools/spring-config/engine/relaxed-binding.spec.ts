import { expect, it } from 'vitest';
import { compare } from './compare';
import { bindingId } from './relaxed-binding';

it('equates env, kebab, camel and list index forms', () => {
  for (const keys of [
    ['SERVER_SERVLET_CONTEXTPATH', 'server.servlet.context-path', 'server.servlet.contextPath'],
    ['MY_SERVERS_0_BASEURL', 'my.servers[0].base-url', 'my.servers[0].baseUrl'],
    ['MY_LIST_0_', 'my.list[0]'],
  ])
    expect(new Set(keys.map(bindingId)).size).toBe(1);
  const rows = compare([
    new Map([
      ['MY_PORT', '80'],
      ['db.host', 'h'],
    ]),
    new Map([['my.port', '81']]),
    new Map([['my.port', '80']]),
  ]);
  expect(rows.map((row) => row.status)).toEqual(['missing', 'different']);
});
