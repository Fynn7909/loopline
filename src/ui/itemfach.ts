import * as THREE from 'three';
import { ITEMS, ITEM_NAMEN, type ItemId } from '../../shared/chaos.ts';
import type { Hud } from '../contracts.ts';
import { RUHIG } from './dom.ts';
import * as K from './kit.ts';
import { symbol } from './symbole.ts';
const { C, setz } = K, VIERTEL = Math.PI / 2, ZAPFEN = 20;
const ORT = new THREE.Vector3();
type Chaos = NonNullable<Hud['chaos']>;
/** Laufende Wirkungen: Feld in Hud.chaos, Symbol, schlecht für einen selbst. */
const WIRKUNG = [['turbo', 'turbo', false], ['schild', 'schild', false], ['haftung', 'haftung', false], ['geist', 'geist', false], ['blitz', 'blitz', true], ['oel', 'oel', true]] as const;

/**
 * Item-Fach der Rennanzeige: ein Kästchen mit Fenster, dahinter eine Walze. Ursprung = Mitte des Fensters, außen etwa 2,9 breit.
 * Daneben (bei Touch darüber) die laufenden Wirkungen; ihre Zapfen im Kreis fallen nacheinander weg wie bei einer Uhr.
 */
export function bauFach() {
  const g = new THREE.Group(), kasten = new THREE.Group(); g.add(kasten);
  const symbole = ITEMS.map(x => { if (!x) return null; const s = symbol(x); s.visible = false; kasten.add(s); return s; });
  const rand = K.rund(2.74, 2.74, 0.42); rand.holes.push(K.rund(2.14, 2.14, 0.26)); const rahmen = new THREE.Mesh(new THREE.ExtrudeGeometry(rand, { depth: 0.5, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 12 }), K.plastik(C.gelb));
  kasten.add(setz(K.platte(3.06, 3.06, 0.24, 0.5, K.plastik(C.tinte)), 0, 0, -0.3), setz(K.platte(2.3, 2.3, 0.05, 0.2, K.matt('#3a4468')), 0, 0, -0.06), rahmen);
  // Menge: kleiner Stern an der Ecke
  const stern = new THREE.Group(), mengen = [2, 3].map(n => { const t = K.text(String(n), { g: 0.5, d: 0.08, farbe: C.weiss, fase: 0.01 }); t.position.z = 0.24; stern.add(t); return { n, t }; }); stern.add(K.platte(0, 0, 0.24, 0, K.plastik(C.rot), K.zackenform(0.6, 14, 0.86))); setz(stern, 1.28, 1.28, 0.6, 0, 0, 0.1); kasten.add(stern);
  const name = K.streifen('', 3.3, 0.74, 0.56); setz(name, 0, -1.5, 0.75, 0, 0, 0.02); g.add(name);
  const kappen = { tasten: K.knopf('Leertaste', 2.3, 0.6, C.weiss, { g: 0.29, d: 0.3, r: 0.12, schrift: C.tinte }).o, pad: K.knopf('A', 0.72, 0.72, C.gruen, { g: 0.36, d: 0.3, r: 0.36 }).o }; for (const k of Object.values(kappen)) { k.position.set(0, -2.3, 0.2); g.add(k); }
  const PG = new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12).rotateX(VIERTEL), O = new THREE.Object3D();
  const marken = WIRKUNG.map(([feld, id, schlecht]) => {
    const o = new THREE.Group(), s = symbole[ITEMS.indexOf(id)]!.clone(), m = new THREE.InstancedMesh(PG, K.plastik(schlecht ? '#ff5a38' : '#7bea5c'), ZAPFEN); s.visible = true; s.scale.setScalar(0.4); s.position.z = 0.2;
    for (let i = 0; i < ZAPFEN; i++) { const a = (i + 0.5) / ZAPFEN * Math.PI * 2; O.position.set(-Math.sin(a) * 0.63, Math.cos(a) * 0.63, 0.26); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }
    m.frustumCulled = false; const scheibe = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.2, 40).rotateX(VIERTEL), K.plastik(schlecht ? '#7c1f10' : C.tinte)); scheibe.position.z = 0.1; o.add(scheibe, s, m); o.visible = false; g.add(o); return { feld, o, m, da: 0 };
  });

  // `a` steht im Fenster, `b` dreht sich gerade hinein (-1 = niemand), `u` = wie weit.
  let a = 0, b = -1, u = 0, dauer = 0.1, hop = 0, pad = false;
  addEventListener('keydown', () => { pad = false; });
  const stelle = (i: number, w: number) => { const s = symbole[i]; if (!s) return; const c = Math.cos(w); s.visible = c > 0.03; s.position.set(0, Math.sin(w) * 1.02, (c - 1) * 0.35); s.scale.set(1, Math.max(0.01, c), 1); };
  return {
    g,
    /** Vor jedem Rennen: leeres Fach. */
    leere(): void { a = 0; b = -1; u = hop = 0; for (const s of symbole) if (s) s.visible = false; },
    bild(dt: number, c: Chaos, touch: boolean): void {
      const ziel = c.wurf ? (RUHIG.matches ? 0 : -1) : c.item; let rest = dt;
      for (let n = 0; n < 3; n++) {
        if (b < 0) { if (ziel === -1) { b = a % (ITEMS.length - 1) + 1; dauer = 0.1; } else if (ziel !== a) { b = ziel; dauer = RUHIG.matches ? 0.001 : 0.26; } u = 0; if (b < 0) break; }
        const t = Math.min(rest, (1 - u) * dauer); u += t / dauer; rest -= t; if (u < 0.999) break; a = b; b = -1; if (!c.wurf) hop = 1;
      }
      for (const s of symbole) if (s) s.visible = false;
      const e = c.wurf ? u : 1 - (1 - u) ** 2; stelle(a, b < 0 ? 0 : -e * VIERTEL); if (b >= 0) stelle(b, (1 - e) * VIERTEL);
      hop = Math.max(0, hop - dt * 4); kasten.scale.setScalar(RUHIG.matches ? 1 : 1 + Math.sin(hop * Math.PI) * 0.06);
      const ist = !c.wurf && c.item > 0, id = ITEMS[c.item] as ItemId; symbole[ITEMS.indexOf('turbo3')]!.traverse(x => { if (x.name === 'schub') { const k = x.parent!.children.filter(y => y.name === 'schub').indexOf(x); x.visible = !(ist && id === 'turbo3') || k < c.menge; } });
      stern.visible = ist && c.menge > 1; if (stern.visible) for (const m of mengen) m.t.visible = m.n === c.menge;
      name.visible = ist; if (ist) name.schreibe(ITEM_NAMEN[id]);
      if (navigator.getGamepads().some(p => p?.connected && p.buttons.some(k => k.pressed))) pad = true; kappen.tasten.visible = ist && !touch && !pad; kappen.pad.visible = ist && !touch && pad;
      let n = 0; for (const m of marken) { const v = c[m.feld]; m.da += ((v > 0 ? 1 : 0) - m.da) * Math.min(1, dt * 14); m.o.visible = m.da > 0.03; if (!m.o.visible) continue; ORT.set(touch ? n * 1.6 - 0.75 : 2.5, touch ? 2.75 : 0.72 - n * 1.6, 0); if (m.da < 0.2) m.o.position.copy(ORT); else m.o.position.lerp(ORT, Math.min(1, dt * 12)); m.o.scale.setScalar(m.da); if (v > 0) { m.m.count = Math.ceil(Math.min(1, v) * ZAPFEN); n++; } }
    },
  };
}
