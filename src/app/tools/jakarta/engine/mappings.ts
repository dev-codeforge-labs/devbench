// References:
// https://jakarta.ee/specifications/platform/10/
// https://jakarta.ee/specifications/platform/11/
// https://jakarta.ee/xml/ns/jakartaee/
// https://jakarta.ee/xml/ns/persistence/
// https://raw.githubusercontent.com/eclipse-transformer/transformer/main/org.eclipse.transformer.jakarta/src/main/resources/org/eclipse/transformer/jakarta/jakarta-renames.properties

const packages = [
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

export const PACKAGE_MAPPINGS = new Map(
  packages.map((name) => [`javax.${name}`, `jakarta.${name}`]),
);
const migratablePackages = [...PACKAGE_MAPPINGS.keys()];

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

export type Edition = '10' | '11';

export interface MavenMapping {
  from: string;
  to: string;
  versions: Record<Edition, string | null>;
}

export const MAVEN_MAPPINGS = new Map<string, MavenMapping>();
function maven(from: string, to: string, ee10: string, ee11: string | null = ee10): void {
  MAVEN_MAPPINGS.set(from, { from, to, versions: { '10': ee10, '11': ee11 } });
}

maven('javax:javaee-api', 'jakarta.platform:jakarta.jakartaee-api', '10.0', '11.0');
maven('javax:javaee-web-api', 'jakarta.platform:jakarta.jakartaee-web-api', '10.0', '11.0');
maven('javax.servlet:javax.servlet-api', 'jakarta.servlet:jakarta.servlet-api', '6.0', '6.1');
maven(
  'javax.servlet.jsp:javax.servlet.jsp-api',
  'jakarta.servlet.jsp:jakarta.servlet.jsp-api',
  '3.1',
  '4.0',
);
maven(
  'javax.persistence:javax.persistence-api',
  'jakarta.persistence:jakarta.persistence-api',
  '3.1',
  '3.2',
);
maven('javax.validation:validation-api', 'jakarta.validation:jakarta.validation-api', '3.0', '3.1');
maven(
  'javax.annotation:javax.annotation-api',
  'jakarta.annotation:jakarta.annotation-api',
  '2.1',
  '3.0',
);
maven('javax.ws.rs:javax.ws.rs-api', 'jakarta.ws.rs:jakarta.ws.rs-api', '3.1', '4.0');
maven('javax.inject:javax.inject', 'jakarta.inject:jakarta.inject-api', '2.0');
maven('javax.enterprise:cdi-api', 'jakarta.enterprise:jakarta.enterprise.cdi-api', '4.0', '4.1');
maven('javax.ejb:javax.ejb-api', 'jakarta.ejb:jakarta.ejb-api', '4.0');
maven('javax.faces:javax.faces-api', 'jakarta.faces:jakarta.faces-api', '4.0', '4.1');
maven('javax.jms:javax.jms-api', 'jakarta.jms:jakarta.jms-api', '3.1');
maven('javax.mail:javax.mail-api', 'jakarta.mail:jakarta.mail-api', '2.1');
maven(
  'javax.transaction:javax.transaction-api',
  'jakarta.transaction:jakarta.transaction-api',
  '2.0',
);
maven('javax.xml.bind:jaxb-api', 'jakarta.xml.bind:jakarta.xml.bind-api', '4.0', null);
maven('javax.xml.ws:jaxws-api', 'jakarta.xml.ws:jakarta.xml.ws-api', '4.0', null);
maven('javax.json:javax.json-api', 'jakarta.json:jakarta.json-api', '2.1');
maven('javax.json.bind:javax.json.bind-api', 'jakarta.json.bind:jakarta.json.bind-api', '3.0');
maven(
  'javax.websocket:javax.websocket-api',
  'jakarta.websocket:jakarta.websocket-api',
  '2.1',
  '2.2',
);
maven(
  'javax.security.enterprise:javax.security.enterprise-api',
  'jakarta.security.enterprise:jakarta.security.enterprise-api',
  '3.0',
  '4.0',
);
maven('javax.batch:javax.batch-api', 'jakarta.batch:jakarta.batch-api', '2.1');
maven('javax.resource:javax.resource-api', 'jakarta.resource:jakarta.resource-api', '2.1');
maven('javax.el:javax.el-api', 'jakarta.el:jakarta.el-api', '5.0', '6.0');
maven(
  'javax.interceptor:javax.interceptor-api',
  'jakarta.interceptor:jakarta.interceptor-api',
  '2.1',
  '2.2',
);
maven('javax.activation:javax.activation-api', 'jakarta.activation:jakarta.activation-api', '2.1');
