import { HashBlocks } from './blocks';

const shifts = [
  [7, 12, 17, 22],
  [5, 9, 14, 20],
  [4, 11, 16, 23],
  [6, 10, 15, 21],
];
const constants = Uint32Array.from({ length: 64 }, (_, index) =>
  Math.floor(0x100000000 * Math.abs(Math.sin(index + 1))),
);

/** Incremental RFC 1321 MD5. */
export class Md5 extends HashBlocks {
  private readonly words = new Uint32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);

  digest(): Uint8Array<ArrayBuffer> {
    return this.finish(this.words, true);
  }

  protected compress(view: DataView, offset: number): void {
    let [a, b, c, d] = this.words;
    for (let index = 0; index < 64; index++) {
      let mix: number;
      let word: number;
      if (index < 16) {
        mix = (b & c) | (~b & d);
        word = index;
      } else if (index < 32) {
        mix = (d & b) | (~d & c);
        word = (5 * index + 1) % 16;
      } else if (index < 48) {
        mix = b ^ c ^ d;
        word = (3 * index + 5) % 16;
      } else {
        mix = c ^ (b | ~d);
        word = (7 * index) % 16;
      }
      const sum = (a + mix + constants[index] + view.getUint32(offset + word * 4, true)) | 0;
      const shift = shifts[index >>> 4][index % 4];
      a = d;
      d = c;
      c = b;
      b = (b + ((sum << shift) | (sum >>> (32 - shift)))) | 0;
    }
    this.words[0] += a;
    this.words[1] += b;
    this.words[2] += c;
    this.words[3] += d;
  }
}
