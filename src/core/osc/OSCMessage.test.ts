import { describe, it, expect } from 'vitest';
import { OSCMessage } from './OSCMessage';

describe('OSCMessage', () => {
  it('encodes /mnote with big-endian float32 arguments and 4-byte null padding', () => {
    const msg = new OSCMessage('/mnote', 'ff', [60.5, 127.0]);
    const bytes = new Uint8Array(msg.encode());
    const view = new DataView(bytes.buffer);

    // "/mnote\0\0" (8 bytes) + ",ff\0" (4 bytes) + 2 * 4 bytes = 20 bytes
    expect(bytes.length).toBe(20);
    expect(new TextDecoder().decode(bytes.slice(0, 8))).toBe('/mnote\0\0');
    expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe(',ff\0');
    expect(view.getFloat32(12, false)).toBeCloseTo(60.5);
    expect(view.getFloat32(16, false)).toBeCloseTo(127.0);
  });

  it('encodes zero-argument messages and integer tags', () => {
    const off = new OSCMessage('/allnotesoff', '', []);
    expect(new Uint8Array(off.encode()).length).toBe(20); // 16 + 4

    const intMsg = new OSCMessage('ctrl', ',i', [42]);
    const bytes = new Uint8Array(intMsg.encode());
    const view = new DataView(bytes.buffer);
    expect(intMsg.address).toBe('/ctrl');
    expect(intMsg.types).toBe(',i');
    expect(new TextDecoder().decode(bytes.slice(0, 8))).toBe('/ctrl\0\0\0');
    expect(view.getInt32(12, false)).toBe(42);
  });

  it('rejects non-finite numbers, arity mismatch, bad tags, out-of-range int32, and null bytes', () => {
    expect(() => new OSCMessage('/mnote', 'f', [Number.NaN])).toThrow(RangeError);
    expect(() => new OSCMessage('/mnote', 'f', [Number.POSITIVE_INFINITY])).toThrow(RangeError);
    expect(() => new OSCMessage('/mnote', 'f', [Number.NEGATIVE_INFINITY])).toThrow(RangeError);
    expect(() => new OSCMessage('/mnote', 'ff', [60])).toThrow(RangeError);
    expect(() => new OSCMessage('/mnote', 's', [1])).toThrow(RangeError);
    expect(() => new OSCMessage('/mnote', 'b', [1])).toThrow(RangeError);
    expect(() => new OSCMessage('/mnote', 'i', [2147483648])).toThrow(RangeError);
    expect(() => new OSCMessage('/mnote', 'i', [-2147483649])).toThrow(RangeError);
    expect(() => new OSCMessage('/bad\0addr', '', [])).toThrow(RangeError);
    expect(() => new OSCMessage('', '', [])).toThrow(RangeError);
  });
});
