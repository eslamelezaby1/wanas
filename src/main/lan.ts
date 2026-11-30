import { EventEmitter } from 'node:events';
import { Bonjour, type Browser, type Service } from 'bonjour-service';
import { WebSocketServer, WebSocket } from 'ws';
import { open, seal, teamTag, ReplayGuard, MAX_FRAME_BYTES, type Envelope, type Payload } from '../shared/protocol';
import type { AvatarConfig } from '../shared/types';

const SERVICE_TYPE = 'ammsayed';
const HEARTBEAT_MS = 30_000;
const OFFLINE_AFTER_MS = 95_000;

interface Link {
  ws: WebSocket;
  lastSeen: number;
}

/**
 * Finds teammates on the same Wi-Fi with mDNS (Bonjour) and talks to them directly
 * over WebSockets. Every frame is signed with the team code and checked on arrival.
 */
export class Lan extends EventEmitter {
  private bonjour: Bonjour | null = null;
  private browser: Browser | null = null;
  private server: WebSocketServer | null = null;
  private links = new Map<string, Link>();
  private dialing = new Set<string>();
  private guard = new ReplayGuard();
  private heartbeat: NodeJS.Timeout | null = null;
  private teamCode = '';

  constructor(private myId: string, private hello: () => { name: string; avatar: AvatarConfig }) {
    super();
  }

  get running() {
    return !!this.server;
  }

  async start(teamCode: string) {
    await this.stop();
    this.teamCode = teamCode;
    const server = new WebSocketServer({ port: 0, maxPayload: MAX_FRAME_BYTES });
    this.server = server;
    await new Promise<void>((res) => server.once('listening', () => res()));
    server.on('connection', (ws) => this.attach(ws, null));
    server.on('error', (e) => console.warn('[lan] server error', e.message));
    const port = (server.address() as { port: number }).port;

    this.bonjour = new Bonjour(undefined, (err: Error) => console.warn('[lan] mdns error', err?.message));
    this.bonjour.publish({
      name: 'amm-sayed-' + this.myId.slice(0, 12),
      type: SERVICE_TYPE,
      port,
      txt: { id: this.myId, tag: teamTag(teamCode) },
    });
    this.browser = this.bonjour.find({ type: SERVICE_TYPE }, (svc) => this.onService(svc));
    this.heartbeat = setInterval(() => this.tick(), HEARTBEAT_MS);
    console.log('[lan] listening on', port);
  }

  async stop() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    for (const [id, l] of this.links) {
      try {
        l.ws.send(JSON.stringify(seal(this.teamCode, this.myId, id, { type: 'bye' })));
      } catch {}
      l.ws.close();
    }
    this.links.clear();
    this.browser?.stop();
    this.browser = null;
    if (this.bonjour) await new Promise<void>((res) => this.bonjour!.unpublishAll(() => res()));
    this.bonjour?.destroy();
    this.bonjour = null;
    if (this.server) await new Promise<void>((res) => this.server!.close(() => res()));
    this.server = null;
  }

  send(peerId: string, body: Payload): boolean {
    const l = this.links.get(peerId);
    if (!l || l.ws.readyState !== WebSocket.OPEN) return false;
    l.ws.send(JSON.stringify(seal(this.teamCode, this.myId, peerId, body)));
    return true;
  }

  broadcastHello() {
    for (const id of this.links.keys()) this.send(id, { type: 'hello', ...this.hello() });
  }

  private onService(svc: Service) {
    const txt = (svc.txt || {}) as Record<string, string>;
    if (!txt.id || txt.id === this.myId || txt.tag !== teamTag(this.teamCode)) return;
    const live = this.links.get(txt.id);
    if ((live && live.ws.readyState === WebSocket.OPEN) || this.dialing.has(txt.id)) return;
    const host = (svc as any).referer?.address || svc.addresses?.find((a) => a.includes('.')) || svc.host;
    if (!host) return;
    const url = `ws://${host.includes(':') ? `[${host}]` : host}:${svc.port}`;
    this.dialing.add(txt.id);
    const ws = new WebSocket(url, { maxPayload: MAX_FRAME_BYTES, handshakeTimeout: 5000 });
    ws.once('open', () => {
      this.dialing.delete(txt.id);
      (ws as any)._ammGreeted = true;
      ws.send(JSON.stringify(seal(this.teamCode, this.myId, txt.id, { type: 'hello', ...this.hello() })));
    });
    ws.once('error', () => this.dialing.delete(txt.id));
    this.attach(ws, txt.id);
  }

  private attach(ws: WebSocket, expectedId: string | null) {
    let peerId = expectedId;
    ws.on('message', (data) => {
      const e = open(data.toString(), this.teamCode, this.myId);
      if (!e || (peerId && e.from !== peerId) || !this.guard.check(e)) return;
      if (!peerId) {
        if (e.body.type !== 'hello') return;
        peerId = e.from;
      }
      const known = this.links.get(peerId);
      if (!known || known.ws !== ws) {
        if (known && known.ws.readyState === WebSocket.OPEN && known.ws !== ws) {
          // keep the older open link, but still accept this frame
        } else this.links.set(peerId, { ws, lastSeen: Date.now() });
      }
      const link = this.links.get(peerId);
      if (link) link.lastSeen = Date.now();
      this.dispatch(e, ws);
    });
    ws.on('close', () => {
      if (peerId && this.links.get(peerId)?.ws === ws) {
        this.links.delete(peerId);
        this.emit('offline', peerId);
      }
    });
    ws.on('error', () => ws.close());
  }

  private dispatch(e: Envelope, ws: WebSocket) {
    const b = e.body;
    switch (b.type) {
      case 'hello': {
        this.emit('hello', e.from, b.name, b.avatar);
        if (ws.readyState === WebSocket.OPEN && !(ws as any)._ammGreeted) {
          (ws as any)._ammGreeted = true;
          ws.send(JSON.stringify(seal(this.teamCode, this.myId, e.from, { type: 'hello', ...this.hello() })));
        }
        break;
      }
      case 'drink':
        this.emit('drink', e.from, b.drink);
        break;
      case 'drank':
        this.emit('drank', e.from, b.drink);
        break;
      case 'msg':
        this.emit('msg', e.from, b.index);
        break;
      case 'text':
        this.emit('text', e.from, b.text);
        break;
      case 'bye':
        ws.close();
        break;
    }
  }

  private tick() {
    const now = Date.now();
    for (const [id, l] of this.links) {
      if (now - l.lastSeen > OFFLINE_AFTER_MS) {
        l.ws.terminate();
        this.links.delete(id);
        this.emit('offline', id);
      } else this.send(id, { type: 'hello', ...this.hello() });
    }
    // re-query so teammates who joined late or whose link dropped are found again
    this.browser?.update();
  }
}
