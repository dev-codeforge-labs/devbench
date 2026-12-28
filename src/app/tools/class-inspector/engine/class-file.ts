import { ClassFileError, Pool, Reader } from './class-reader';
import { decodeDescriptor } from './descriptors';

export { ClassFileError } from './class-reader';

const masks = {
  class: {
    1: 'PUBLIC',
    16: 'FINAL',
    32: 'SUPER',
    512: 'INTERFACE',
    1024: 'ABSTRACT',
    4096: 'SYNTHETIC',
    8192: 'ANNOTATION',
    16384: 'ENUM',
    32768: 'MODULE',
  },
  field: {
    1: 'PUBLIC',
    2: 'PRIVATE',
    4: 'PROTECTED',
    8: 'STATIC',
    16: 'FINAL',
    64: 'VOLATILE',
    128: 'TRANSIENT',
    4096: 'SYNTHETIC',
    16384: 'ENUM',
  },
  method: {
    1: 'PUBLIC',
    2: 'PRIVATE',
    4: 'PROTECTED',
    8: 'STATIC',
    16: 'FINAL',
    32: 'SYNCHRONIZED',
    64: 'BRIDGE',
    128: 'VARARGS',
    256: 'NATIVE',
    1024: 'ABSTRACT',
    2048: 'STRICT',
    4096: 'SYNTHETIC',
  },
  inner: {
    1: 'PUBLIC',
    2: 'PRIVATE',
    4: 'PROTECTED',
    8: 'STATIC',
    16: 'FINAL',
    512: 'INTERFACE',
    1024: 'ABSTRACT',
    4096: 'SYNTHETIC',
    8192: 'ANNOTATION',
    16384: 'ENUM',
  },
  parameter: { 16: 'FINAL', 4096: 'SYNTHETIC', 32768: 'MANDATED' },
  module: { 32: 'OPEN', 4096: 'SYNTHETIC', 32768: 'MANDATED' },
  requires: { 32: 'TRANSITIVE', 64: 'STATIC_PHASE', 4096: 'SYNTHETIC', 32768: 'MANDATED' },
  exports: { 4096: 'SYNTHETIC', 32768: 'MANDATED' },
};

function access(r: Reader, kind: keyof typeof masks) {
  const accessFlags = r.u2();
  const flags = Object.entries(masks[kind])
    .filter(([bit]) => (accessFlags & Number(bit)) !== 0)
    .map(([, name]) => 'ACC_' + name);
  return { accessFlags, flags };
}

function moduleInfo(r: Reader, p: Pool) {
  const moduleName = () => p.name(r, 19);
  const className = () => p.name(r, 7);
  const version = () => p.name(r, 1, true) || null;
  const directive = () => ({
    package: p.name(r, 20),
    ...access(r, 'exports'),
    to: r.list(moduleName),
  });
  return {
    name: moduleName(),
    ...access(r, 'module'),
    version: version(),
    requires: r.list(() => ({ name: moduleName(), ...access(r, 'requires'), version: version() })),
    exports: r.list(directive),
    opens: r.list(directive),
    uses: r.list(className),
    provides: r.list(() => ({ service: className(), with: r.list(className) })),
  };
}

// Walk nested annotation values iteratively. Only top-level type names are displayed.
function annotation(r: Reader, p: Pool) {
  const annotationType = () => decodeDescriptor(p.name(r), false, r.offset - 2).type;
  const name = annotationType();
  const stack = [{ pairs: true, remaining: r.u2() }];
  while (stack.length) {
    const frame = stack[stack.length - 1];
    if (!frame.remaining) {
      stack.pop();
      continue;
    }
    frame.remaining--;
    if (frame.pairs) p.name(r);
    const tag = String.fromCharCode(r.u1());
    switch (tag) {
      case '@':
        annotationType();
        stack.push({ pairs: true, remaining: r.u2() });
        break;
      case '[':
        stack.push({ pairs: false, remaining: r.u2() });
        break;
      case 'e':
        p.name(r);
        p.name(r);
        break;
      case 's':
      case 'c':
        p.name(r);
        break;
      default: {
        const types: Record<string, number> = { B: 3, C: 3, D: 6, F: 4, I: 3, J: 5, S: 3, Z: 3 };
        if (!types[tag]) throw new ClassFileError('Unexpected annotation tag', r.offset - 1);
        p.check(r.u2(), r.offset - 2, [types[tag]]);
      }
    }
  }
  return name;
}

interface Attributes {
  sourceFile?: string;
  signature?: string;
  record?: ReturnType<typeof component>[];
  permittedSubclasses?: string[];
  nestHost?: string;
  nestMembers?: string[];
  innerClasses?: ReturnType<typeof innerClass>[];
  enclosingMethod?: { className: string; method: { name: string; descriptor: string } | null };
  module?: ReturnType<typeof moduleInfo>;
  methodParameters?: { name: string | null; flags: string[]; accessFlags: number }[];
  runtimeVisibleAnnotations?: string[];
  bootstrapMethodsCount?: number;
  deprecated?: boolean;
  unknown: { name: string; length: number }[];
}

function component(r: Reader, p: Pool) {
  const name = p.name(r);
  const descriptor = p.name(r);
  const { type } = decodeDescriptor(descriptor, false, r.offset - 2);
  return { name, descriptor, type, attributes: attributes(r, p, 'component') };
}

function innerClass(r: Reader, p: Pool) {
  return {
    className: p.name(r, 7),
    outerClass: p.name(r, 7, true) || null,
    innerName: p.name(r, 1, true) || null,
    ...access(r, 'inner'),
  };
}

function attributes(
  reader: Reader,
  p: Pool,
  owner: 'class' | 'field' | 'method' | 'component',
): Attributes {
  const result: Attributes = { unknown: [] };
  const count = reader.u2();
  for (let i = 0; i < count; i++) {
    const name = p.name(reader);
    const length = reader.u4();
    const r = reader.section(length);
    const className = () => p.name(r, 7);
    switch (name) {
      case 'SourceFile':
        result.sourceFile = p.name(r);
        break;
      case 'Signature':
        result.signature = p.name(r);
        break;
      case 'Record':
        if (owner !== 'class') throw new ClassFileError('Misplaced Record attribute', r.offset);
        result.record = r.list(() => component(r, p));
        break;
      case 'PermittedSubclasses':
        result.permittedSubclasses = r.list(className);
        break;
      case 'NestHost':
        result.nestHost = className();
        break;
      case 'NestMembers':
        result.nestMembers = r.list(className);
        break;
      case 'InnerClasses':
        result.innerClasses = r.list(() => innerClass(r, p));
        break;
      case 'EnclosingMethod': {
        const enclosingClass = className();
        const index = r.u2();
        const entry = index ? p.check(index, r.offset - 2, [12]) : null;
        result.enclosingMethod = {
          className: enclosingClass,
          method:
            entry?.tag === 12
              ? {
                  name: p.utf8(entry.nameIndex, r.offset - 2),
                  descriptor: p.utf8(entry.descriptorIndex, r.offset - 2),
                }
              : null,
        };
        break;
      }
      case 'Module':
        result.module = moduleInfo(r, p);
        break;
      case 'MethodParameters':
        result.methodParameters = r.list(
          () => ({
            name: p.name(r, 1, true) || null,
            ...access(r, 'parameter'),
          }),
          r.u1(),
        );
        break;
      case 'RuntimeVisibleAnnotations':
        result.runtimeVisibleAnnotations = r.list(() => annotation(r, p));
        break;
      case 'BootstrapMethods': {
        const n = r.u2();
        for (let j = 0; j < n; j++) {
          p.check(r.u2(), r.offset - 2, [15]);
          const args = r.u2();
          for (let k = 0; k < args; k++)
            p.check(r.u2(), r.offset - 2, [3, 4, 5, 6, 7, 8, 15, 16, 17]);
        }
        result.bootstrapMethodsCount = n;
        break;
      }
      case 'Deprecated':
        result.deprecated = true;
        break;
      default:
        result.unknown.push({ name, length });
        continue;
    }
    r.finish();
  }
  return result;
}

function member(r: Reader, p: Pool, kind: 'field' | 'method') {
  const flags = access(r, kind);
  const name = p.name(r);
  const descriptor = p.name(r);
  const { parameters, type } = decodeDescriptor(descriptor, kind === 'method', r.offset - 2);
  const signature =
    kind === 'method' ? `${type} ${name}(${parameters.join(', ')})` : `${type} ${name}`;
  return {
    ...flags,
    name,
    descriptor,
    parameters,
    type,
    signature,
    attributes: attributes(r, p, kind),
  };
}

export function parseClassFile(input: Uint8Array | ArrayBuffer) {
  const view = ArrayBuffer.isView(input)
    ? new DataView(input.buffer, input.byteOffset, input.byteLength)
    : new DataView(input);
  const r = new Reader(view);
  const magic = r.u4();
  if (magic !== 0xcafebabe) throw new ClassFileError('Invalid class file magic', 0);
  const minor = r.u2();
  const major = r.u2();
  if (major < 45) throw new ClassFileError('Invalid major version', 6);
  const release = major < 49 ? '1.' + (major - 44) : String(major - 44);
  const p = new Pool(r);
  const result = {
    magic,
    minor,
    major,
    javaVersion: 'Java ' + release,
    preview: minor === 0xffff,
    constantPool: p.entries,
    ...access(r, 'class'),
    thisClass: p.name(r, 7),
    superClass: p.name(r, 7, true) || null,
    interfaces: r.list(() => p.name(r, 7)),
    fields: r.list(() => member(r, p, 'field')),
    methods: r.list(() => member(r, p, 'method')),
    attributes: attributes(r, p, 'class'),
  };
  r.finish();
  p.checkBootstrapCount(result.attributes.bootstrapMethodsCount ?? 0);
  return result;
}
