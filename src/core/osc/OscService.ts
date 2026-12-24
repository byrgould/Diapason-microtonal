import { OSCMessage } from './OSCMessage';

export interface OscConfig {
  ip: string;
  port: number;
  baseRootFloat: number;
  enabled: boolean;
  anchorDegree: number;
}

export class OscService {
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldReconnect = false;
  private config: OscConfig = {
    ip: '127.0.0.1',
    port: 57120,
    baseRootFloat: 60.0,
    enabled: false,
    anchorDegree: 60,
  };
  private linked = false;
  private onStatusChangeCallbacks: ((status: { linked: boolean; log: string }) => void)[] = [];
  private log: string[] = [];

  public connect() {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    this.shouldReconnect = true;

    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    if (this.socket) {
      this.socket.onopen = null;
      this.socket.onclose = null;
      this.socket.onerror = null;
      this.socket = null;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const wsUrl = `ws://${window.location.hostname || 'localhost'}:8082`;
    const socket = new WebSocket(wsUrl);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;

    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.linked = true;
      this.addLog('Vínculo Bridge Establecido (WS)');
    };

    socket.onclose = () => {
      socket.onopen = null;
      socket.onclose = null;
      socket.onerror = null;
      if (this.socket !== socket) return;
      this.socket = null;
      this.linked = false;
      this.addLog('Vínculo Bridge Perdido. Reintentando...');
      if (this.shouldReconnect && !this.reconnectTimer) {
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, 5000);
      }
    };

    socket.onerror = () => {
      if (this.socket === socket) this.linked = false;
    };
  }

  public disconnect() {
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      const socket = this.socket;
      this.socket = null;
      socket.onopen = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
    }
    this.linked = false;
  }

  private addLog(msg: string) {
    this.log.push(msg);
    if (this.log.length > 3) this.log.shift();
    this.notifyListeners();
  }

  private notifyListeners() {
    const status = { linked: this.linked, log: this.log.join('\n') };
    this.onStatusChangeCallbacks.forEach((cb) => cb(status));
  }

  public subscribe(cb: (status: { linked: boolean; log: string }) => void) {
    this.onStatusChangeCallbacks.push(cb);
    cb({ linked: this.linked, log: this.log.join('\n') });
    return () => {
      this.onStatusChangeCallbacks = this.onStatusChangeCallbacks.filter((x) => x !== cb);
    };
  }

  public setConfig(updates: Partial<OscConfig>) {
    this.config = { ...this.config, ...updates };
    if (updates.enabled === true) this.connect();
  }

  public getConfig() {
    return this.config;
  }

  public dispatchOSC(address: string, types: string, args: number[]) {
    if (args.some((a) => typeof a !== 'number' || !Number.isFinite(a))) {
      this.addLog('[OSC BLOCKED] Invalid non-finite argument');
      return;
    }
    const forcedTypes = types.replace(/i/g, 'f');
    const visualArgs = args.map((a) => a.toFixed(2)).join(', ');
    this.addLog(`[${address}, ${visualArgs}]`);

    if (this.config.enabled && this.linked && this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        const packet = new OSCMessage(address, forcedTypes, args).encode();
        this.socket.send(JSON.stringify({
          type: 'osc',
          ip: this.config.ip,
          port: this.config.port,
          message: Array.from(new Uint8Array(packet)),
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.addLog(`[OSC BLOCKED] ${message}`);
      }
    }
  }

  public triggerNote(absoluteDegree: number, isOn: boolean) {
    if (!this.config.enabled || !Number.isFinite(absoluteDegree)) return;
    const oscFloat = absoluteDegree - this.config.anchorDegree + this.config.baseRootFloat;
    if (!Number.isFinite(oscFloat)) return;
    this.dispatchOSC('/mnote', 'ff', [oscFloat, isOn ? 127.0 : 0.0]);
  }

  public allNotesOff() {
    this.dispatchOSC('/allnotesoff', '', []);
  }

  public allSoundOff() {
    this.dispatchOSC('/allsoundoff', '', []);
  }
}

export const oscService = new OscService();
