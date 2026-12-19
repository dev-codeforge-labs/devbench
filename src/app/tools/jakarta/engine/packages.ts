// Package rules only: the tool detector loads this module at startup, so keep it small.

export const packages = [
  'servlet',
  'persistence',
  'validation',
  'annotation',
  'ws.rs',
  'inject',
  'enterprise',
  'ejb',
  'faces',
  'jms',
  'mail',
  'transaction',
  'xml.bind',
  'xml.ws',
  'json.bind',
  'json',
  'websocket',
  'security.enterprise',
  'batch',
  'resource',
  'el',
  'interceptor',
  'decorator',
  'activation',
];

export const NEVER_RENAME = [
  'javax.sql',
  'javax.crypto',
  'javax.naming',
  'javax.net',
  'javax.security.auth',
  'javax.management',
  'javax.xml.parsers',
  'javax.xml.transform',
  'javax.xml.stream',
  'javax.xml.xpath',
  'javax.script',
  'javax.swing',
  'javax.imageio',
  'javax.annotation.processing',
  'javax.lang.model',
  'javax.tools',
  'javax.transaction.xa',
];

const migratablePackages = packages.map((name) => `javax.${name}`);

function matches(name: string, prefix: string): boolean {
  return name === prefix || name.startsWith(prefix + '.');
}

export function keptPackage(name: string): string | undefined {
  return NEVER_RENAME.find((prefix) => matches(name, prefix));
}

export function migratablePackage(name: string): string | undefined {
  if (keptPackage(name)) return undefined;
  return migratablePackages.find((prefix) => matches(name, prefix));
}
