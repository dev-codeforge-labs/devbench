import type { Edition } from './mappings';
import { applyEdits, localName, type Edit, type ElementRange } from './xml';

const descriptorNames = new Set(['web-app', 'beans', 'persistence']);
export const isDescriptor = (name: string) => descriptorNames.has(name);

const JAVA_EE =
  /^https?:\/\/(?:java\.sun\.com\/xml\/ns\/(?:j2ee|javaee)|xmlns\.jcp\.org\/xml\/ns\/javaee)$/;
const PERSISTENCE = /^https?:\/\/(?:java\.sun\.com|xmlns\.jcp\.org)\/xml\/ns\/persistence$/;
const XSI = 'http://www.w3.org/2001/XMLSchema-instance';
const CLASS_ELEMENTS = new Set([
  'servlet-class',
  'filter-class',
  'listener-class',
  'exception-type',
  'res-type',
  'env-entry-type',
  'resource-env-ref-type',
  'injection-target-class',
  'class',
  'provider',
]);

export function rewriteDescriptor(
  text: string,
  root: ElementRange,
  edition: Edition,
  rewriteName: (name: string) => string,
) {
  const name = localName(root.name);
  const persistence = name === 'persistence';
  const legacy = persistence ? PERSISTENCE : JAVA_EE;
  const namespace = 'https://jakarta.ee/xml/ns/' + (persistence ? 'persistence' : 'jakartaee');
  // Persistence 3.1 still uses the 3.0 schema for persistence.xml.
  const version = persistence
    ? edition === '10'
      ? '3.0'
      : '3.2'
    : name === 'beans'
      ? edition === '10'
        ? '4.0'
        : '4.1'
      : edition === '10'
        ? '6.0'
        : '6.1';
  const schema = name + '_' + version.replace('.', '_') + '.xsd';
  const startTag = text.slice(root.start, root.contentStart);
  const attributes = [...startTag.matchAll(/\s+([\w:.-]+)\s*=\s*(["'])(.*?)\2/gs)];
  const rootPrefix = root.name.slice(0, Math.max(0, root.name.lastIndexOf(':')));
  const namespaceAttribute = rootPrefix ? 'xmlns:' + rootPrefix : 'xmlns';
  const originalNamespace = attributes.find((entry) => entry[1] === namespaceAttribute)?.[3];
  const migrate = originalNamespace !== undefined && legacy.test(originalNamespace);
  const schemaAttributes = new Set(
    attributes
      .filter((entry) => entry[1].startsWith('xmlns:') && entry[3] === XSI)
      .map((entry) => entry[1].slice(6) + ':schemaLocation'),
  );
  const edits: Edit[] = [];
  if (migrate) {
    for (const match of attributes) {
      const [attribute, key, quote, value] = match;
      let replacement = value;
      if (key === namespaceAttribute) replacement = namespace;
      else if (key === 'version') replacement = version;
      else if (schemaAttributes.has(key)) {
        replacement = value.replace(
          /(\S+)(\s+)(\S+)/g,
          (pair, uri: string, separator: string, url: string) =>
            legacy.test(uri) &&
            url
              .split('/')
              .at(-1)
              ?.match(new RegExp('^' + name + '_[0-9_]+\\.xsd$'))
              ? namespace + separator + namespace + '/' + schema
              : pair,
        );
      }
      if (replacement !== value) {
        const start = root.start + match.index + attribute.indexOf(quote) + 1;
        edits.push({ start, end: start + value.length, value: replacement });
      }
    }
  }

  const pending = [root];
  for (let index = 0; index < pending.length; index++) {
    const element = pending[index];
    for (const child of element.children) pending.push(child);
    const local = localName(element.name);
    if (CLASS_ELEMENTS.has(local) && !element.children.length) {
      const value = text.slice(element.contentStart, element.contentEnd);
      if (/^\s*javax\.[\w.$]+\s*$/.test(value)) {
        const rewritten = value.replace(/\S+/, rewriteName);
        if (rewritten !== value)
          edits.push({ start: element.contentStart, end: element.contentEnd, value: rewritten });
      }
    }
    if (persistence && local === 'property') {
      const tag = text.slice(element.start, element.contentStart);
      const property = /\sname\s*=\s*(["'])(javax\.persistence\.[\w.]+)\1/.exec(tag);
      if (property) {
        const start = element.start + property.index + property[0].indexOf(property[1]) + 1;
        edits.push({ start, end: start + property[2].length, value: rewriteName(property[2]) });
      }
    }
  }
  return { text: applyEdits(text, edits), migrated: migrate ? name : undefined };
}
