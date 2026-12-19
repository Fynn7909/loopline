import { Peer, type DataConnection } from 'peerjs';
import { Halle, neuerCode } from '../../server/halle.ts';
import type { ClientMsg } from '../../shared/protocol.ts';

/** Was Connection von einer Leitung braucht. Ein WebSocket passt genauso. */
export interface Draht {
  readonly readyState: number;
  onopen: ((e: any) => void) | null; onmessage: ((e: any) => void) | null; onclose: ((e: any) => void) | null;
  send(s: string): void; close(): void;
}

// GitHub Pages liefert nur Dateien aus. Darum rechnet der Browser des Gastgebers den Raum (dieselbe Halle wie am Server),
// und die anderen verbinden sich über WebRTC mit ihm. Geht der Gastgeber, ist der Raum zu Ende.
const RAUM = 'loopline-v1-';
const OPTS = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
const STILLE = 10000, MAX_GAESTE = 12;

export function peerDraht(first: ClientMsg): Draht { return first.t === 'create' ? gastgeber() : gast(first.t === 'join' ? first.code : ''); }

/** Takt aus einem Worker: Der läuft auch weiter, wenn der Gastgeber kurz das Fenster wechselt. */
function taktgeber(f: () => void): () => void {
  const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 8)'], { type: 'text/javascript' })), w = new Worker(url);
  w.onmessage = f; return () => { w.terminate(); URL.revokeObjectURL(url); };
}

function gastgeber(): Draht {
  let code = neuerCode(), state = 0, peer: Peer, versuche = 0, stop = () => {};
  const halle = new Halle(() => code), alle = new Set<DataConnection>();
  const d: Draht = { get readyState() { return state; }, onopen: null, onmessage: null, onclose: null, send: s => { if (state === 1) ich.nachricht(s); }, close: () => ende() };
  // Der Gastgeber selbst hängt ohne Netz direkt an der Halle.
  const ich = halle.gast({ get readyState() { return state; }, send: s => queueMicrotask(() => d.onmessage?.({ data: s })), close: () => ende() });

  const ende = () => {
    if (state === 3) return; state = 3; stop(); ich.weg(); removeEventListener('pagehide', ende);
    for (const c of alle) if (c.open) c.send(JSON.stringify({ t: 'error', code: 'kicked' }));
    setTimeout(() => peer.destroy(), 400); d.onclose?.(null);
  };
  const start = () => {
    peer = new Peer(RAUM + code, OPTS);
    peer.on('open', () => { if (state !== 0) return; state = 1; stop = taktgeber(() => halle.takt()); addEventListener('pagehide', ende); d.onopen?.(null); });
    peer.on('connection', c => { if (alle.size >= MAX_GAESTE) { c.close(); return; } alle.add(c); aufnehmen(c); });
    // Vermittlung weg: bestehende Leitungen laufen weiter, für neue Gäste wieder anmelden.
    peer.on('disconnected', () => { if (state === 1) setTimeout(() => { if (state === 1 && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000); });
    peer.on('error', e => {
      if (state !== 0) return;
      if (e.type === 'unavailable-id' && ++versuche < 5) { peer.destroy(); code = neuerCode(); start(); return; }
      ende();
    });
  };
  const aufnehmen = (c: DataConnection) => {
    let gehoert = performance.now(), zu = false;
    const g = halle.gast({ get readyState() { return c.open && !zu ? 1 : 3; }, send: s => { if (c.open) c.send(s); }, close: () => setTimeout(weg, 300) });
    const wache = setInterval(() => { if (performance.now() - gehoert > STILLE) weg(); }, 2000);
    const weg = () => { if (zu) return; zu = true; clearInterval(wache); alle.delete(c); g.weg(); c.close(); };
    c.on('data', x => { gehoert = performance.now(); if (!zu && typeof x === 'string' && x.length <= 4096) g.nachricht(x); });
    c.on('close', weg); c.on('error', weg);
  };
  start(); return d;
}

function gast(code: string): Draht {
  let state = 0, c: DataConnection | null = null, gehoert = 0, wache = 0;
  const peer = new Peer(OPTS);
  const ende = () => { if (state === 3) return; state = 3; clearInterval(wache); removeEventListener('pagehide', ende); setTimeout(() => peer.destroy(), 200); d.onclose?.(null); };
  const d: Draht = { get readyState() { return state; }, onopen: null, onmessage: null, onclose: null, send: s => { if (state === 1 && c?.open) c.send(s); }, close: ende };
  peer.on('open', () => {
    if (state !== 0 || c) return;
    c = peer.connect(RAUM + code, { reliable: true, serialization: 'raw' });
    c.on('open', () => { if (state !== 0) return; state = 1; gehoert = performance.now(); wache = window.setInterval(() => { if (performance.now() - gehoert > STILLE) ende(); }, 2000); d.onopen?.(null); });
    c.on('data', x => { gehoert = performance.now(); if (typeof x === 'string') d.onmessage?.({ data: x }); });
    c.on('close', ende); c.on('error', ende);
  });
  peer.on('error', e => { if (state !== 0) return; if (e.type === 'peer-unavailable') d.onmessage?.({ data: JSON.stringify({ t: 'error', code: 'notfound' }) }); ende(); });
  addEventListener('pagehide', ende);
  return d;
}
