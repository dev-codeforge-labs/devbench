/** Buffers the partial block and encodes the 64-bit message length for MD5 and SHA-256. */
export abstract class HashBlocks {
  private readonly tail = new Uint8Array(64);
  private length = 0;
  private finished = false;

  update(bytes: Uint8Array): void {
    if (this.finished) throw new Error('Digest already finalized');
    const pending = this.length % 64;
    this.length += bytes.length;
    let offset = 0;
    if (pending) {
      offset = Math.min(64 - pending, bytes.length);
      this.tail.set(bytes.subarray(0, offset), pending);
      if (pending + offset < 64) return;
      this.compress(new DataView(this.tail.buffer), 0);
    }

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    while (offset + 64 <= bytes.length) {
      this.compress(view, offset);
      offset += 64;
    }
    this.tail.set(bytes.subarray(offset));
  }

  protected abstract compress(view: DataView, offset: number): void;

  protected finish(words: Uint32Array, littleEndian: boolean): Uint8Array<ArrayBuffer> {
    if (this.finished) throw new Error('Digest already finalized');
    this.finished = true;
    const pending = this.length % 64;
    const padding = new Uint8Array(pending < 56 ? 64 : 128);
    padding.set(this.tail.subarray(0, pending));
    padding[pending] = 0x80;
    const view = new DataView(padding.buffer);
    view.setBigUint64(padding.length - 8, BigInt(this.length) * 8n, littleEndian);
    for (let offset = 0; offset < padding.length; offset += 64) this.compress(view, offset);

    const digest = new Uint8Array(words.length * 4);
    const output = new DataView(digest.buffer);
    words.forEach((word, index) => output.setUint32(index * 4, word, littleEndian));
    return digest;
  }
}
