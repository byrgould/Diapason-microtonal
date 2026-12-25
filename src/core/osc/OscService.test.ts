import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { OscService } from './OscService';

class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static instances: MockWebSocket[] = [];

  url: string;
  binaryType = '';
  readyState = MockWebSocket.CONNECTING;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.closed = true;
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  }

  open() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }
}

describe('OscService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    MockWebSocket.instances = [];
    vi.stubGlobal('window', { location: { hostname: 'localhost' } });
    vi.stubGlobal('WebSocket', MockWebSocket);
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('does not connect eagerly and deduplicates connects and reconnect timers', () => {
    const service = new OscService();
    expect(MockWebSocket.instances).toHaveLength(0);

    service.connect();
    service.connect();
    service.setConfig({ enabled: true });
    expect(MockWebSocket.instances).toHaveLength(1);

    const statuses: boolean[] = [];
    const unsubscribe = service.subscribe((s) => statuses.push(s.linked));
    const ws1 = MockWebSocket.instances[0];
    ws1.open();
    expect(statuses.at(-1)).toBe(true);

    const ws1Close = ws1.onclose;
    ws1Close?.();
    ws1Close?.();
    expect(statuses.at(-1)).toBe(false);
    vi.advanceTimersByTime(4999);
    expect(MockWebSocket.instances).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(MockWebSocket.instances).toHaveLength(2);

    const ws2 = MockWebSocket.instances[1];
    const ws2StaleClose = ws2.onclose;
    ws2.readyState = MockWebSocket.CLOSING;
    service.connect();
    expect(MockWebSocket.instances).toHaveLength(3);
    const ws3 = MockWebSocket.instances[2];
    ws3.open();
    expect(statuses.at(-1)).toBe(true);
    ws2StaleClose?.();
    expect(statuses.at(-1)).toBe(true);

    ws3.onclose?.();
    service.disconnect();
    vi.advanceTimersByTime(10000);
    expect(MockWebSocket.instances).toHaveLength(3);
    expect(ws3.onclose).toBeNull();
    unsubscribe();
  });

  it('sends valid /mnote packet and drops non-finite degrees', () => {
    const service = new OscService();
    service.setConfig({ enabled: true, ip: '127.0.0.1', port: 57120, anchorDegree: 60, baseRootFloat: 60.5 });
    const ws = MockWebSocket.instances[0];
    ws.open();

    service.triggerNote(64, true);
    expect(ws.sent).toHaveLength(1);
    const packet = JSON.parse(ws.sent[0]) as { type: string; ip: string; port: number; message: number[] };
    expect(packet.type).toBe('osc');
    expect(packet.ip).toBe('127.0.0.1');
    expect(packet.port).toBe(57120);
    const view = new DataView(new Uint8Array(packet.message).buffer);
    expect(view.getFloat32(12, false)).toBeCloseTo(64.5);
    expect(view.getFloat32(16, false)).toBeCloseTo(127.0);

    service.triggerNote(Number.NaN, true);
    service.triggerNote(Number.POSITIVE_INFINITY, false);
    expect(ws.sent).toHaveLength(1);
    service.disconnect();
  });

  it('supports switching WebSocket bridge port between 8081 and 8082 and persists selection', () => {
    const service = new OscService();
    expect(service.getConfig().wsPort).toBe(8081);

    service.connect();
    const ws8081 = MockWebSocket.instances[0];
    expect(ws8081.url).toBe('ws://localhost:8081');
    ws8081.open();

    service.setConfig({ wsPort: 8082 });
    expect(ws8081.closed).toBe(true);
    expect(MockWebSocket.instances).toHaveLength(2);
    const ws8082 = MockWebSocket.instances[1];
    expect(ws8082.url).toBe('ws://localhost:8082');
    expect(service.getConfig().wsPort).toBe(8082);

    ws8082.open();
    const restored = new OscService();
    expect(restored.getConfig().wsPort).toBe(8082);

    service.disconnect();
    restored.disconnect();
  });
});
