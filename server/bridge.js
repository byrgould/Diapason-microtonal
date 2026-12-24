/**
 * BRIDGE OSC (WebSocket to UDP)
 *
 * Translates JSON packets containing binary buffers from the browser (via WebSocket)
 * into raw UDP packets to send to SuperCollider, Max, Pd, etc.
 */
import { WebSocketServer } from 'ws';
import dgram from 'dgram';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

export const DEFAULT_WS_PORT = 8082;
export const DEFAULT_ALLOWED_UDP_PORTS_MIN = 1024;
export const DEFAULT_ALLOWED_UDP_PORTS_MAX = 65535;
export const DEFAULT_MAX_PACKET_BYTES = 4096;
export const DEFAULT_MAX_PAYLOAD = 65536;

export function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name] || []) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

export function getDefaultAllowedIps(localIp = getLocalIP()) {
    const ips = new Set(['127.0.0.1']);
    if (localIp && !localIp.includes(':')) {
        ips.add(localIp);
    }
    if (process.env.ALLOWED_OSC_IPS) {
        for (const ip of process.env.ALLOWED_OSC_IPS.split(',')) {
            const trimmed = ip.trim();
            if (trimmed && !trimmed.includes(':')) {
                ips.add(trimmed);
            }
        }
    }
    return ips;
}

export function isOriginAllowed(origin, localIp = getLocalIP()) {
    if (!origin) return true;
    try {
        const url = new URL(origin);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return false;
        }
        return (
            url.hostname === 'localhost' ||
            url.hostname === '127.0.0.1' ||
            (Boolean(localIp) && url.hostname === localIp)
        );
    } catch {
        return false;
    }
}

export function normalizeTargetIp(ip, allowedIps = getDefaultAllowedIps()) {
    if (!ip || typeof ip !== 'string') return null;
    const trimmed = ip.trim();
    if (!trimmed || trimmed.includes(':')) return null;
    const candidate = trimmed === 'localhost' ? '127.0.0.1' : trimmed;
    const set = allowedIps instanceof Set ? allowedIps : new Set(allowedIps);
    if (set.has(candidate) || (trimmed === 'localhost' && set.has('localhost'))) {
        return candidate;
    }
    return null;
}

export function validateOscMessage(msg, allowedIps = getDefaultAllowedIps(), options = {}) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.type !== 'osc') {
        return { valid: false, error: 'Message type must be "osc"' };
    }
    const {
        udpPortMin = DEFAULT_ALLOWED_UDP_PORTS_MIN,
        udpPortMax = DEFAULT_ALLOWED_UDP_PORTS_MAX,
        maxPacketBytes = DEFAULT_MAX_PACKET_BYTES,
    } = options;

    const rawIp = typeof msg.ip === 'string' ? msg.ip : (msg.ip === undefined ? '127.0.0.1' : null);
    if (!rawIp) return { valid: false, error: 'Invalid destination IP format' };
    const targetIp = normalizeTargetIp(rawIp, allowedIps);
    if (!targetIp) return { valid: false, error: `Destination IP not allowed or invalid: ${msg.ip}` };

    const targetPort = typeof msg.port === 'number'
        ? msg.port
        : (typeof msg.port === 'string' && /^\d+$/.test(msg.port.trim()) ? Number(msg.port.trim()) : NaN);
    if (!Number.isInteger(targetPort) || targetPort < udpPortMin || targetPort > udpPortMax) {
        return { valid: false, error: `Destination port outside allowed range (${udpPortMin}-${udpPortMax}): ${msg.port}` };
    }

    if (!Array.isArray(msg.message)) {
        return { valid: false, error: 'Message payload must be an array of bytes' };
    }
    if (msg.message.length === 0 || msg.message.length > maxPacketBytes) {
        return { valid: false, error: `Message payload length must be between 1 and ${maxPacketBytes} bytes` };
    }
    for (let i = 0; i < msg.message.length; i++) {
        const byte = msg.message[i];
        if (typeof byte !== 'number' || !Number.isInteger(byte) || byte < 0 || byte > 255) {
            return { valid: false, error: `Invalid byte at index ${i}: ${byte}` };
        }
    }

    return { valid: true, targetIp, targetPort, buffer: Buffer.from(msg.message) };
}

export async function startBridge(options = {}) {
    const wsPort = options.wsPort !== undefined ? options.wsPort : parseInt(process.env.WS_PORT || String(DEFAULT_WS_PORT), 10);
    const localIp = getLocalIP();
    const allowedIps = options.allowedIps || getDefaultAllowedIps(localIp);
    const udpPortMin = options.udpPortMin !== undefined ? options.udpPortMin : DEFAULT_ALLOWED_UDP_PORTS_MIN;
    const udpPortMax = options.udpPortMax !== undefined ? options.udpPortMax : DEFAULT_ALLOWED_UDP_PORTS_MAX;
    const maxPacketBytes = options.maxPacketBytes !== undefined ? options.maxPacketBytes : DEFAULT_MAX_PACKET_BYTES;
    const maxPayload = options.maxPayload !== undefined ? options.maxPayload : DEFAULT_MAX_PAYLOAD;

    const udpClient = dgram.createSocket('udp4');
    udpClient.on('error', (err) => {
        console.error(`[UDP SERVER ERROR]:\n${err.stack || err.message}`);
    });

    const wss = new WebSocketServer({
        port: wsPort,
        maxPayload,
        verifyClient: (info, callback) => {
            const origin = info.origin || info.req.headers.origin;
            if (isOriginAllowed(origin, localIp)) {
                callback(true);
            } else {
                console.warn(`[BRIDGE] Connection rejected from unauthorized origin: ${origin}`);
                callback(false, 403, 'Forbidden origin');
            }
        },
    });

    await new Promise((resolve, reject) => {
        wss.once('listening', resolve);
        wss.once('error', reject);
    });

    const address = wss.address();
    const actualPort = typeof address === 'object' && address !== null ? address.port : wsPort;
    console.log(`[WS] MICROTONAL GUITAR OSC BRIDGE listening on ws://${localIp}:${actualPort}`);

    wss.on('connection', (ws) => {
        console.log('[BRIDGE] Fretboard linked.');
        ws.on('error', (err) => {
            console.warn('[BRIDGE WS ERROR]', err.message);
        });
        ws.on('message', (data) => {
            try {
                const msg = JSON.parse(data.toString());
                const validation = validateOscMessage(msg, allowedIps, { udpPortMin, udpPortMax, maxPacketBytes });
                if (!validation.valid) {
                    console.warn(`[BRIDGE BLOCKED] ${validation.error}`);
                    return;
                }
                udpClient.send(validation.buffer, 0, validation.buffer.length, validation.targetPort, validation.targetIp, (err) => {
                    if (err) console.error('[UDP ERROR]', err);
                });
            } catch (e) {
                console.error('[PROCESS ERROR]', e.message);
            }
        });
        ws.on('close', () => console.log('[BRIDGE] Fretboard disconnected.'));
    });

    const close = () => new Promise((resolve) => {
        for (const client of wss.clients) {
            try { client.terminate(); } catch { /* ignore */ }
        }
        let wssClosed = false;
        let udpClosed = false;
        const done = () => { if (wssClosed && udpClosed) resolve(); };
        try { wss.close(() => { wssClosed = true; done(); }); } catch { wssClosed = true; done(); }
        try { udpClient.close(() => { udpClosed = true; done(); }); } catch { udpClosed = true; done(); }
    });

    return { wss, udpClient, port: actualPort, close };
}

const isDirectExecution = !process.env.VITEST && Boolean(
    process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
);

if (isDirectExecution) {
    startBridge().then((bridge) => {
        const shutdown = () => {
            console.log('\n[BRIDGE] Shutting down gracefully...');
            bridge.close().then(() => process.exit(0)).catch(() => process.exit(1));
        };
        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
    }).catch((err) => {
        console.error('[BRIDGE START ERROR]', err);
        process.exit(1);
    });
}
