import { ClassFileError } from './class-reader';

const primitive = new Map(
  Object.entries({
    B: 'byte',
    C: 'char',
    D: 'double',
    F: 'float',
    I: 'int',
    J: 'long',
    S: 'short',
    Z: 'boolean',
  }),
);

export function decodeDescriptor(descriptor: string, method: boolean, offset: number) {
  let pos = 0;
  function invalid(): never {
    throw new ClassFileError('Invalid member descriptor', offset);
  }
  function type(allowVoid: boolean) {
    const start = pos;
    while (descriptor[pos] === '[') pos++;
    const dimensions = pos - start;
    if (dimensions > 255) invalid();
    const code = descriptor[pos++];
    let name = primitive.get(code);
    if (code === 'L') {
      const end = descriptor.indexOf(';', pos);
      if (end < 0) invalid();
      const internal = descriptor.slice(pos, end);
      if (
        !internal ||
        internal.includes('.') ||
        internal.includes('[') ||
        internal.split('/').includes('')
      )
        invalid();
      name = internal.replaceAll('/', '.');
      pos = end + 1;
    } else if (code === 'V' && allowVoid && !dimensions) {
      name = 'void';
    }
    if (!name) return invalid();
    return name + '[]'.repeat(dimensions);
  }

  const parameters: string[] = [];
  if (method) {
    if (descriptor[pos++] !== '(') invalid();
    while (descriptor[pos] !== ')') parameters.push(type(false));
    pos++;
  }
  const result = type(method);
  if (pos !== descriptor.length) invalid();
  return { parameters, type: result };
}
