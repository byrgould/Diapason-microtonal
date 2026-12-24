const textEncoder = new TextEncoder();

export class OSCMessage {
  address: string;
  types: string;
  args: number[];

  constructor(address: string, types: string, args: number[]) {
    if (typeof address !== 'string' || address.length === 0 || address.includes('\0')) {
      throw new RangeError(`Invalid OSC address: ${String(address)}`);
    }
    const normalizedAddr = address.startsWith('/') ? address : `/${address}`;
    const normalizedTypes = types.startsWith(',') ? types.slice(1) : types;

    if (normalizedTypes.length !== args.length) {
      throw new RangeError(`OSC type/argument count mismatch: "${normalizedTypes}" vs ${args.length}`);
    }

    for (let i = 0; i < normalizedTypes.length; i++) {
      const tag = normalizedTypes[i];
      const val = args[i];
      if (tag !== 'i' && tag !== 'f') {
        throw new RangeError(`Unsupported OSC type tag: "${tag}"`);
      }
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new RangeError(`Invalid non-finite OSC argument at index ${i}: ${String(val)}`);
      }
      if (tag === 'i' && (val < -2147483648 || val > 2147483647)) {
        throw new RangeError(`OSC int32 argument out of range at index ${i}: ${val}`);
      }
    }

    this.address = normalizedAddr;
    this.types = `,${normalizedTypes}`;
    this.args = [...args];
  }

  encode(): ArrayBuffer {
    const addressBuf = this.stringToBuffer(this.address);
    const typesBuf = this.stringToBuffer(this.types);
    const argsBuf = this.argsToBuffer();

    const totalLen = addressBuf.length + typesBuf.length + argsBuf.length;
    const finalBuf = new Uint8Array(totalLen);

    finalBuf.set(addressBuf, 0);
    finalBuf.set(typesBuf, addressBuf.length);
    finalBuf.set(argsBuf, addressBuf.length + typesBuf.length);

    return finalBuf.buffer;
  }

  private stringToBuffer(str: string): Uint8Array {
    const content = textEncoder.encode(str);
    const paddedLen = Math.ceil((content.length + 1) / 4) * 4;
    const buffer = new Uint8Array(paddedLen);
    buffer.set(content);
    return buffer;
  }

  private argsToBuffer(): Uint8Array {
    const tags = this.types.slice(1);
    const buffer = new ArrayBuffer(tags.length * 4);
    const view = new DataView(buffer);

    for (let i = 0; i < tags.length; i++) {
      const offset = i * 4;
      if (tags[i] === 'i') {
        view.setInt32(offset, Math.trunc(this.args[i]), false);
      } else {
        view.setFloat32(offset, this.args[i], false);
      }
    }

    return new Uint8Array(buffer);
  }
}
