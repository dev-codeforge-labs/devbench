import { isDescriptor, rewriteDescriptor } from './descriptors';
import {
  keptPackage,
  migratablePackage,
  PACKAGE_MAPPINGS,
  type Edition,
  type MavenMapping,
} from './mappings';
import { rewritePom } from './pom';
import { applyEdits, localName, xmlTree, type Edit } from './xml';

export interface RewriteResult {
  text: string;
  packages: Map<string, number>;
  kept: Map<string, number>;
  skipped: Map<string, number>;
  coordinates: Map<MavenMapping, number>;
  descriptor?: string;
}

const QUALIFIED =
  /(?<![\p{ID_Continue}$.\p{Cf}])javax(?:\.[\p{ID_Start}_$][\p{ID_Continue}$\p{Cf}]*)+/gu;
const JAVA_REGIONS =
  /\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|"""(?:\\[\s\S]|[^\\])*?(?:"""|$)|"(?:\\[^\r\n]|[^"\\\r\n])*(?:"|\\)?|'(?:\\[^\r\n]|[^'\\\r\n])*(?:'|\\)?/g;

function count(counts: Map<string, number>, name: string): void {
  counts.set(name, (counts.get(name) ?? 0) + 1);
}

// Java translates eligible Unicode escapes before recognizing comments and literals.
function javaCharacters(source: string) {
  if (!source.includes('\\u')) return { text: source, offset: (index: number) => index };
  const starts: number[] = [];
  const characters: string[] = [];
  const escape = /\\u+([\da-fA-F]{4})/y;
  let backslashes = 0;
  let previousEscape = false;
  for (let index = 0; index < source.length;) {
    starts.push(index);
    escape.lastIndex = index;
    const match: RegExpExecArray | null =
      previousEscape || backslashes % 2 === 0 ? escape.exec(source) : null;
    const character = match ? String.fromCharCode(parseInt(match[1], 16)) : source[index];
    characters.push(character);
    index += match?.[0].length ?? 1;
    backslashes = character === '\\' ? backslashes + 1 : 0;
    previousEscape = !!match;
  }
  return { text: characters.join(''), offset: (index: number) => starts[index] ?? source.length };
}

export function rewriteJakarta(
  source: string,
  edition: Edition = '10',
  includeProse = false,
): RewriteResult {
  const result: RewriteResult = {
    text: source,
    packages: new Map(),
    kept: new Map(),
    skipped: new Map(),
    coordinates: new Map(),
  };

  function replacement(name: string, prose = false): string {
    const kept = keptPackage(name);
    if (kept) count(result.kept, kept);
    const from = migratablePackage(name);
    if (!from) return name;
    if (prose && !includeProse) {
      count(result.skipped, from);
      return name;
    }
    count(result.packages, from);
    return PACKAGE_MAPPINGS.get(from) + name.slice(from.length);
  }

  if (source.trimStart().startsWith('<')) {
    const root = xmlTree(source);
    if (!root) return result;
    const name = localName(root.name);
    if (name === 'project' || name === 'dependencies')
      Object.assign(result, rewritePom(source, root));
    if (isDescriptor(name)) {
      const descriptor = rewriteDescriptor(source, root, edition, replacement);
      result.text = descriptor.text;
      result.descriptor = descriptor.migrated;
    }
    return result;
  }

  const translated = javaCharacters(source);
  const edits: Edit[] = [];
  function scan(start: number, end: number, prose: boolean) {
    for (const match of translated.text.slice(start, end).matchAll(QUALIFIED)) {
      const name = match[0];
      if (replacement(name, prose) === name) continue;
      const location = start + match.index;
      edits.push({
        start: translated.offset(location),
        end: translated.offset(location + 5),
        value: 'jakarta',
      });
    }
  }

  let cursor = 0;
  for (const region of translated.text.matchAll(JAVA_REGIONS)) {
    scan(cursor, region.index, false);
    cursor = region.index + region[0].length;
    scan(region.index, cursor, true);
  }
  scan(cursor, translated.text.length, false);
  result.text = applyEdits(source, edits);
  return result;
}
