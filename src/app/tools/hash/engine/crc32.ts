const table = Uint32Array.from({ length: 256 }, (_, byte) => {
  let remainder = byte;
  for (let bit = 0; bit < 8; bit++) {
    remainder = (remainder >>> 1) ^ (remainder & 1 ? 0xedb88320 : 0);
  }
  return remainder;
});

export class Crc32 {
  private remainder = 0xffffffff;

  update(bytes: Uint8Array): void {
    let remainder = this.remainder;
    for (let index = 0; index < bytes.length; index++) {
      remainder = (remainder >>> 8) ^ table[(remainder ^ bytes[index]) & 0xff];
    }
    this.remainder = remainder;
  }

  digest(): Uint8Array<ArrayBuffer> {
    const output = new Uint8Array(4);
    new DataView(output.buffer).setUint32(0, this.remainder ^ 0xffffffff);
    return output;
  }
}
