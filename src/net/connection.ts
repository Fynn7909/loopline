import { PROTOCOL, type ClientMsg, type Deko, type ErrorCode, type RoomInfo, type ServerMsg } from '../../shared/protocol.ts';
import type { Draht } from './peer.ts';

/** GitHub Pages hat keinen Server: Dort läuft der Raum im Browser des Gastgebers (siehe peer.ts). */
const PEER = import.meta.env.MODE === 'pages';
async function leitung(first: ClientMsg): Promise<Draht> {
  if (PEER) return (await import('./peer.ts')).peerDraht(first);
  return new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
}

export interface Profile { name: string; car: string; color: string; deko: Deko }
/** Nur was der Raum wissen muss, nicht die ganzen Spieldaten. */
const nur = ({ name, car, color, deko }: Profile): Profile => ({ name, car, color, deko });
type Handler = (m: ServerMsg) => void;
const KEY = 'loopline.sitz';

/** Verbindung zum Raum. Reißt sie ab, verbindet sie sich bis zu 30 s lang selbst wieder. */
export class Connection {
  room: RoomInfo | null = null;
  you = -1;
  /** Laufzeit hin und zurück in ms. */
  rtt = 60;
  onMessage: Handler = () => {};
  onStatus: (s: 'online' | 'reconnecting' | 'lost') => void = () => {};

  private ws: Draht | null = null;
  private token = ''; private code = ''; private profile: Profile = { name: '', car: 'sport', color: '#c8372d', deko: { lack: 0, felge: 0, aufkleber: 0 } };
  private closing = false; private lostAt = 0; private timer = 0; private retry = 0; private versuch = 0;

  async create(profile: Profile, test?: { bots: number; track?: string }): Promise<void> {
    this.profile = nur(profile);
    await this.open({ t: 'create', v: PROTOCOL, ...this.profile, ...(test ? { test: true, bots: test.bots, track: test.track } : {}) });
  }
  async join(code: string, profile: Profile): Promise<void> {
    this.profile = nur(profile);
    const seat = Connection.savedSeat();
    await this.open({ t: 'join', v: PROTOCOL, code, ...this.profile, token: seat?.code === code ? seat.token : undefined });
  }
  static savedSeat(): { code: string; token: string } | null { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; } }

  private async open(first: ClientMsg): Promise<void> {
    this.dispose(); this.closing = false;
    const nr = ++this.versuch, ws = await leitung(first).catch(() => { throw new NetError('offline'); });
    if (nr !== this.versuch) { ws.close(); throw new NetError('offline'); }
    this.ws = ws;
    return new Promise((ok, fail) => {
      let settled = false;
      const giveUp = setTimeout(() => { if (!settled) { settled = true; ws.close(); fail(new NetError('offline')); } }, PEER ? 15000 : 7000);
      ws.onopen = () => { ws.send(JSON.stringify(first)); this.ping(); };
      ws.onmessage = ev => {
        if (ws !== this.ws) return;
        const m = JSON.parse(ev.data) as ServerMsg;
        if (m.t === 'pong') { const r = performance.now() - m.n; this.rtt += (Math.min(r, 600) - this.rtt) * 0.3; return; }
        if (m.t === 'error') {
          if (!settled) { settled = true; clearTimeout(giveUp); this.closing = true; ws.close(); fail(new NetError(m.code)); return; }
          if (m.code === 'replaced' || m.code === 'kicked') { this.closing = true; this.forget(); }
        }
        if (m.t === 'welcome') {
          this.token = m.token; this.you = m.you; this.room = m.room; this.code = m.room.code; this.lostAt = 0;
          try { sessionStorage.setItem(KEY, JSON.stringify({ code: this.code, token: this.token })); } catch { /* privat */ }
          if (!settled) { settled = true; clearTimeout(giveUp); ok(); }
          this.onStatus('online');
        }
        if (m.t === 'room') this.room = m.room;
        this.onMessage(m);
      };
      ws.onclose = () => {
        clearInterval(this.timer);
        if (!settled) { settled = true; clearTimeout(giveUp); fail(new NetError('offline')); return; }
        if (ws !== this.ws || this.closing) return;
        this.reconnect();
      };
    });
  }
  private reconnect(): void {
    const now = performance.now();
    if (!this.lostAt) this.lostAt = now;
    if (now - this.lostAt > 29000) { this.forget(); this.onStatus('lost'); return; }
    this.onStatus('reconnecting');
    clearTimeout(this.retry);
    this.retry = window.setTimeout(() => {
      const at = this.lostAt;
      this.open({ t: 'join', v: PROTOCOL, code: this.code, ...this.profile, token: this.token })
        .catch((e: NetError) => { this.lostAt = at; this.closing = false; if (e.code === 'offline') this.reconnect(); else { this.forget(); this.onStatus('lost'); } });
    }, 900);
  }
  private ping(): void {
    clearInterval(this.timer);
    const f = () => this.send({ t: 'ping', n: performance.now() });
    f(); this.timer = window.setInterval(f, 1000);
  }
  send(m: ClientMsg): void { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  private forget(): void { this.room = null; this.you = -1; try { sessionStorage.removeItem(KEY); } catch { /* privat */ } }
  leave(): void { this.send({ t: 'leave' }); this.closing = true; this.forget(); this.dispose(); }
  /** Nur für Tests: Leitung hart kappen. */
  drop(): void { this.ws?.close(); }
  private dispose(): void { this.versuch++; clearTimeout(this.retry); clearInterval(this.timer); const w = this.ws; this.ws = null; if (w) { w.onclose = null; w.close(); } }
}
export class NetError extends Error { code: ErrorCode | 'offline'; constructor(code: ErrorCode | 'offline') { super(code); this.code = code; } }
