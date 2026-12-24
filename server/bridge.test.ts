// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import dgram from 'dgram';
import WebSocket from 'ws';
import {
  isOriginAllowed,
  normalizeTargetIp,
  validateOscMessage,
  startBridge,
  getLocalIP,
} from './bridge.js';

describe('isOriginAllowed', () => {
  const localIp = '192.168.1.100';

  it.each([
    [undefined, true],
    [null, true],
    ['', true],
    ['http://localhost:5175', true],
    ['https://localhost:8080', true],
    ['http://127.0.0.1:5175', true],
    [`http://${localIp}:5175`, true],
    ['https://evil.com', false],
    ['http://localhost.evil.com', false],
    ['file:///etc/passwd', false],
    ['javascript:alert(1)', false],
    ['not-a-url', false],
  ])('origin %s -> %s', (origin, expected) => {
    expect(isOriginAllowed(origin, localIp)).toBe(expected);
  });
});

describe('normalizeTargetIp', () => {
  const allowed = new Set(['127.0.0.1', '192.168.1.50']);

  it.each([
    ['localhost', '127.0.0.1'],
    [' localhost ', '127.0.0.1'],
    ['127.0.0.1', '127.0.0.1'],
    ['192.168.1.50', '192.168.1.50'],
    ['10.0.0.1', null],
    ['8.8.8.8', null],
    ['::1', null],
    ['::ffff:127.0.0.1', null],
    ['', null],
    [null, null],
  ])('ip %s -> %s', (ip, expected) => {
    expect(normalizeTargetIp(ip, allowed)).toBe(expected);
  });
});

describe('validateOscMessage', () => {
  const allowedIps = new Set(['127.0.0.1', '192.168.1.50']);

  it('accepts valid message with default IP, localhost, numeric and string ports', () => {
    const def = validateOscMessage({ type: 'osc', port: 57120, message: [0x2f, 0x61] }, allowedIps);
    expect(def.valid).toBe(true);
    expect(def.targetIp).toBe('127.0.0.1');
    expect(def.targetPort).toBe(57120);
    expect(Array.from(def.buffer!)).toEqual([0x2f, 0x61]);

    const strPort = validateOscMessage({ type: 'osc', ip: 'localhost', port: '9000', message: [1] }, allowedIps);
    expect(strPort.valid).toBe(true);
    expect(strPort.targetIp).toBe('127.0.0.1');
    expect(strPort.targetPort).toBe(9000);
  });

  it.each([
    ['null message', null],
    ['array envelope', []],
    ['wrong type', { type: 'midi', port: 57120, message: [1] }],
    ['unauthorized ip', { type: 'osc', ip: '10.0.0.1', port: 57120, message: [1] }],
    ['ipv6 ip', { type: 'osc', ip: '::1', port: 57120, message: [1] }],
    ['port < 1024', { type: 'osc', port: 1023, message: [1] }],
    ['port > 65535', { type: 'osc', port: 65536, message: [1] }],
    ['float port', { type: 'osc', port: 57120.5, message: [1] }],
    ['port trailing garbage', { type: 'osc', port: '57120abc', message: [1] }],
    ['non-array payload', { type: 'osc', port: 57120, message: 'abc' }],
    ['empty payload', { type: 'osc', port: 57120, message: [] }],
    ['oversized payload', { type: 'osc', port: 57120, message: new Array(4097).fill(0) }],
    ['negative byte', { type: 'osc', port: 57120, message: [-1] }],
    ['byte > 255', { type: 'osc', port: 57120, message: [256] }],
    ['float byte', { type: 'osc', port: 57120, message: [1.5] }],
    ['string byte', { type: 'osc', port: 57120, message: ['x'] }],
    ['null byte', { type: 'osc', port: 57120, message: [null] }],
  ])('rejects %s', (_label, payload) => {
    expect(validateOscMessage(payload, allowedIps).valid).toBe(false);
  });
});

describe('startBridge integration', () => {
  it('forwards valid OSC packets, drops invalid ones, and rejects unauthorized origin', async () => {
    const receiver = dgram.createSocket('udp4');
    const received: Buffer[] = [];
    receiver.on('message', (msg) => received.push(msg));
    await new Promise<void>((resolve) => receiver.bind(0, '127.0.0.1', resolve));
    const receiverPort = receiver.address().port;

    const bridge = await startBridge({
      wsPort: 0,
      allowedIps: new Set(['127.0.0.1', getLocalIP()]),
    });

    try {
      const ws = new WebSocket(`ws://127.0.0.1:${bridge.port}`);
      await new Promise<void>((resolve, reject) => {
        ws.once('open', resolve);
        ws.once('error', reject);
      });

      const validPayload = [0x2f, 0x70, 0x69, 0x6e, 0x67, 0x00, 0x00, 0x00];
      ws.send(JSON.stringify({ type: 'osc', ip: 'localhost', port: receiverPort, message: validPayload }));
      await vi.waitFor(() => expect(received).toHaveLength(1), { timeout: 2000 });
      expect(Array.from(received[0])).toEqual(validPayload);

      for (const bad of [
        { type: 'osc', ip: '127.0.0.1', port: 999, message: [1, 2, 3] },
        { type: 'osc', ip: '127.0.0.1', port: receiverPort, message: [300] },
        { type: 'osc', ip: '10.254.254.254', port: receiverPort, message: [1, 2, 3] },
        { type: 'osc', ip: '127.0.0.1', port: receiverPort, message: new Array(5000).fill(1) },
        { type: 'osc', ip: '127.0.0.1', port: receiverPort, message: [] },
      ]) {
        ws.send(JSON.stringify(bad));
      }

      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(received).toHaveLength(1);

      await new Promise<void>((resolve, reject) => {
        const rejectedWs = new WebSocket(`ws://127.0.0.1:${bridge.port}`, {
          headers: { Origin: 'https://evil.com' },
        });
        rejectedWs.once('error', () => resolve());
        rejectedWs.once('open', () => {
          rejectedWs.close();
          reject(new Error('Unauthorized origin unexpectedly succeeded'));
        });
      });

      const oversizedWs = new WebSocket(`ws://127.0.0.1:${bridge.port}`);
      await new Promise<void>((resolve, reject) => {
        oversizedWs.once('open', resolve);
        oversizedWs.once('error', reject);
      });
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Oversized frame did not close client')), 2000);
        oversizedWs.once('close', (code) => {
          clearTimeout(timer);
          expect(code).toBe(1009);
          resolve();
        });
        oversizedWs.once('error', () => { /* expected client-side disconnect */ });
        oversizedWs.send('x'.repeat(70000));
      });

      ws.send(JSON.stringify({ type: 'osc', ip: '127.0.0.1', port: receiverPort, message: validPayload }));
      await vi.waitFor(() => expect(received).toHaveLength(2), { timeout: 2000 });
      expect(Array.from(received[1])).toEqual(validPayload);

      ws.close();
    } finally {
      await bridge.close();
      await new Promise<void>((resolve) => receiver.close(resolve));
    }
  });
});
