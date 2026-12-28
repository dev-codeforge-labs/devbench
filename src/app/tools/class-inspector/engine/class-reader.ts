/** Offsets are relative to the beginning of the supplied class file. */
export class ClassFileError extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(`${message} at byte ${offset}`);
    this.name = 'ClassFileError';
  }
}

export class Reader {
  constructor(
    readonly view: DataView,
    public offset = 0,
    readonly end = view.byteLength,
  ) {}

  take(size: number) {
    const start = this.offset;
    if (size > this.end - start) throw new ClassFileError('Truncated class file', this.end);
    this.offset += size;
    return start;
  }

  u1() {
    return this.view.getUint8(this.take(1));
  }
  u2() {
    return this.view.getUint16(this.take(2));
  }
  u4() {
    return this.view.getUint32(this.take(4));
  }

  section(size: number) {
    const start = this.take(size);
    return new Reader(this.view, start, start + size);
  }

  list<T>(read: () => T, count = this.u2()): T[] {
    const result: T[] = [];
    for (let i = 0; i < count; i++) result.push(read());
    return result;
  }

  finish() {
    if (this.offset !== this.end)
      throw new ClassFileError('Unexpected trailing bytes', this.offset);
  }
}

// JVMS modified UTF-8 encodes UTF-16 code units separately, including surrogate pairs.
function modifiedUtf8(r: Reader) {
  let result = '';
  function continuation() {
    const b = r.u1();
    if ((b & 0xc0) !== 0x80) throw new ClassFileError('Invalid UTF-8 continuation', r.offset - 1);
    return b & 63;
  }
  while (r.offset < r.end) {
    const start = r.offset;
    const b = r.u1();
    let unit = b;
    if (b >= 0xc0 && b <= 0xdf) {
      unit = ((b & 31) << 6) | continuation();
      if (unit !== 0 && unit < 128) throw new ClassFileError('Overlong UTF-8 sequence', start);
    } else if (b >= 0xe0 && b <= 0xef) {
      unit = ((b & 15) << 12) | (continuation() << 6) | continuation();
      if (unit < 2048) throw new ClassFileError('Overlong UTF-8 sequence', start);
    } else if (!b || b >= 128) {
      throw new ClassFileError('Invalid modified UTF-8', start);
    }
    result += String.fromCharCode(unit);
  }
  return result;
}

function readConstant(r: Reader) {
  const offset = r.offset;
  const tag = r.u1();
  switch (tag) {
    case 1:
      return { tag, value: modifiedUtf8(r.section(r.u2())) } as const;
    case 3:
      return { tag, value: r.view.getInt32(r.take(4)) } as const;
    case 4:
      return { tag, value: r.view.getFloat32(r.take(4)) } as const;
    case 5:
      return { tag, value: r.view.getBigInt64(r.take(8)) } as const;
    case 6:
      return { tag, value: r.view.getFloat64(r.take(8)) } as const;
    case 7:
    case 8:
    case 16:
    case 19:
    case 20:
      return { tag, index: r.u2() } as const;
    case 9:
    case 10:
    case 11:
      return { tag, classIndex: r.u2(), nameAndTypeIndex: r.u2() } as const;
    case 12:
      return { tag, nameIndex: r.u2(), descriptorIndex: r.u2() } as const;
    case 15:
      return { tag, referenceKind: r.u1(), referenceIndex: r.u2() } as const;
    case 17:
    case 18:
      return { tag, bootstrapIndex: r.u2(), nameAndTypeIndex: r.u2() } as const;
    default:
      throw new ClassFileError('Unknown constant pool tag', offset);
  }
}

type Constant = ReturnType<typeof readConstant>;
export class Pool {
  readonly entries: (Constant | null)[] = [null];
  private lastBootstrap = { index: -1, offset: 0 };
  constructor(r: Reader) {
    const count = r.u2();
    if (!count) throw new ClassFileError('Empty pool', r.offset - 2);
    const offsets = [0];
    while (this.entries.length < count) {
      offsets.push(r.offset);
      const entry = readConstant(r);
      this.entries.push(entry);
      if (entry.tag === 5 || entry.tag === 6) {
        if (this.entries.length === count)
          throw new ClassFileError('Missing second slot', r.offset);
        this.entries.push(null);
        offsets.push(0);
      }
    }
    this.entries.forEach((v, i) => {
      if (!v) return;
      const offset = offsets[i] + 1;
      if (v.bootstrapIndex !== undefined && v.bootstrapIndex > this.lastBootstrap.index) {
        this.lastBootstrap = { index: v.bootstrapIndex, offset };
      }
      if (v.index !== undefined) this.check(v.index, offset, [1]);
      if (v.classIndex !== undefined) this.check(v.classIndex, offset, [7]);
      if (v.nameAndTypeIndex !== undefined) this.check(v.nameAndTypeIndex, offset + 2, [12]);
      if (v.tag === 12) {
        this.check(v.nameIndex, offset, [1]);
        this.check(v.descriptorIndex, offset + 2, [1]);
      }
      if (v.tag === 15) {
        const targets = [[], [9], [9], [9], [9], [10], [10, 11], [10, 11], [10], [11]];
        if (!targets[v.referenceKind]?.length)
          throw new ClassFileError('Invalid method handle kind', offset);
        this.check(v.referenceIndex, offset + 1, targets[v.referenceKind]);
      }
    });
  }

  checkBootstrapCount(count: number) {
    if (this.lastBootstrap.index >= count)
      throw new ClassFileError('Invalid bootstrap method index', this.lastBootstrap.offset);
  }

  check(index: number, offset: number, tags: readonly number[]) {
    const entry = this.entries[index];
    if (!entry || !tags.includes(entry.tag))
      throw new ClassFileError('Invalid constant pool reference', offset);
    return entry;
  }

  utf8(index: number, offset: number): string {
    const text = this.entries[index];
    if (text?.tag !== 1) throw new ClassFileError('Expected a UTF-8 name', offset);
    return text.value;
  }

  name(r: Reader, tag = 1, optional = false): string {
    const index = r.u2();
    if (!index && optional) return '';
    const entry = this.check(index, r.offset - 2, [tag]);
    return this.utf8(entry.index ?? index, r.offset - 2);
  }
}
