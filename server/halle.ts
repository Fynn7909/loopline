import { DT } from '../shared/config.ts';
import { cleanCode, cleanName, CODE_CHARS, PROTOCOL, type ClientMsg, type ErrorCode } from '../shared/protocol.ts';
import { TRACK_DEFS } from '../shared/track/defs.ts';
import { Room, type Leitung, type Player } from './room.ts';

const MAX_ROOMS = 200;
export const neuerCode = (): string => [...crypto.getRandomValues(new Uint8Array(4))].map(b => CODE_CHARS[b % CODE_CHARS.length]).join('');

/** Alle Räume samt An- und Abmeldung. Läuft am Server und auf GitHub Pages im Browser des Gastgebers (src/net/peer.ts). */
export class Halle {
  readonly rooms = new Map<string, Room>();
  private last = performance.now(); private acc = 0; private code: () => string;
  constructor(code: () => string = neuerCode) { this.code = code; }

  private frei(): string { for (;;) { const c = this.code(); if (!this.rooms.has(c)) return c; } }

  gast(ws: Leitung): { nachricht(text: string): void; weg(): void } {
    let room: Room | null = null, me: Player | null = null, budget = 120, misses = 0;
    const fail = (code: ErrorCode) => ws.send(JSON.stringify({ t: 'error', code }));
    // Höchstens ~90 Nachrichten pro Sekunde, kurze Spitzen erlaubt.
    const refill = setInterval(() => { budget = Math.min(180, budget + 45); }, 500);
    return {
      nachricht: text => {
        if (--budget < 0) return;
        let m: ClientMsg;
        try { m = JSON.parse(text); } catch { return; }
        if (!m || typeof m !== 'object') return;
        if (m.t === 'ping') { ws.send(JSON.stringify({ t: 'pong', n: Number(m.n) || 0 })); return; }
        if (m.t === 'leave') { if (room && me) { const r = room, p = me; room = me = null; r.remove(p); } return; }
        if (room && me) { if (me.ws === ws) room.handle(me, m); return; }
        if (m.t !== 'create' && m.t !== 'join') return;
        if (m.v !== PROTOCOL) return fail('version');
        if (m.t === 'create') {
          if (!cleanName(m.name)) return fail('name');
          if (this.rooms.size >= MAX_ROOMS) return fail('busy');
          const r = new Room(this.frei(), m.test === true);
          this.rooms.set(r.code, r); room = r; me = r.add(ws, m)!; r.host = me.slot;
          if (r.test) { r.addBots(Math.max(0, Math.min(3, Math.floor(Number(m.bots) || 0)))); if (typeof m.track === 'string' && Object.hasOwn(TRACK_DEFS, m.track)) r.track = m.track; }
          r.welcome(me); return;
        }
        const r = this.rooms.get(cleanCode(m.code));
        if (!r) { if (++misses > 20) ws.close(4008); return fail('notfound'); }
        const token = m.token, back = typeof token === 'string' ? r.players.find(p => !p.bot && p.token === token) : undefined;
        if (back) { r.attach(back, ws); room = r; me = back; r.welcome(back); r.broadcast({ t: 'info', text: `${back.name} ist wieder da.` }); return; }
        if (!cleanName(m.name)) return fail('name');
        if (r.phase === 'race') return fail('running');
        r.platzMachen();
        const p = r.add(ws, m);
        if (!p) return fail('full');
        room = r; me = p; r.welcome(p);
      },
      weg: () => { clearInterval(refill); if (room && me && me.ws === ws) room.lost(me, performance.now()); },
    };
  }

  /** Alle paar Millisekunden aufrufen; rechnet die fälligen Schritte (60 pro Sekunde). */
  takt(): void {
    const now = performance.now();
    this.acc = Math.min(0.25, this.acc + (now - this.last) / 1000); this.last = now;
    while (this.acc >= DT) {
      this.acc -= DT;
      for (const [code, r] of this.rooms) {
        try { r.step(now); } catch (e) { console.error(`Raum ${code}:`, e); r.broadcast({ t: 'error', code: 'kicked' }); this.rooms.delete(code); continue; }
        if (r.connected) r.emptySince = 0;
        else if (!r.emptySince) r.emptySince = now;
        else if (now - r.emptySince > 31000) this.rooms.delete(code);
      }
    }
  }
}
