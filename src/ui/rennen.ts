import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { PlayerInfo } from '../../shared/protocol.ts';
import { LAP_CHOICES, MAX_PLAYERS } from '../../shared/race.ts';
import { newFrame, type Track } from '../../shared/track/track.ts';
import type { Hud, Quality } from '../contracts.ts';
import { lege, taste, type Taste } from './buehne.ts';
import { h, RUHIG, zeit } from './dom.ts';
import * as K from './kit.ts';
import { bauFach } from './itemfach.ts';
import { AUTO_NAMEN } from './namen.ts';
import type { Zeug } from './szenen/zeug.ts';
const { C } = K, HY = 20 * Math.tan(Math.PI / 12), MIN_HX = 6;
/** Ecke (−1…1) und Versatz in Einheiten; das Bild ist immer 2·HY hoch, hochkant rückt die Kamera zurück. */
interface Lage { sx: number; sy: number; dx: number; dy: number; s?: number }
type Form = 'pc' | 'touch' | 'hoch';

/**
 * Rennanzeige aus echten 3D-Teilen. Wird mit eigenem Licht und eigener Kantenglättung über das fertige Spielbild gelegt.
 * hud() kommt 30-mal pro Sekunde und merkt sich nur die Werte, bild() bewegt die Teile, male() zeichnet sie.
 */
export function bauRennen(z: Zeug, weiter: () => void, einstellungen: () => void, /** Touch-Feld, über dem das Item-Fach liegt. */ itemfeld: HTMLElement) {
  const { teile, act } = z, r = z.b.v.renderer, S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 120);
  const pm = new THREE.PMREMGenerator(r); S.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; pm.dispose(); S.environmentIntensity = 0.42; const sonne = new THREE.DirectionalLight('#fff3e0', 1.75); sonne.position.set(-6, 9, 12); S.add(sonne);
  let Z = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { t: { value: Z.texture } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){vec4 c=texture2D(t,u);vec3 x=c.rgb/max(c.a,1e-3);float m=max(x.r,max(x.g,x.b));if(m>.8)x*=(.8+.2*(1.-exp(-(m-.8)*3.)))/m;x=mix(x*12.92,1.055*pow(max(x,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,x));vec4 s=texture2D(t,u+vec2(-.0035,.006));float d=s.a*(1.-c.a)*.34;gl_FragColor=vec4(x*c.a,min(1.,c.a+d));}',
  }));
  const anker: { o: THREE.Object3D; l: Record<Form, Lage> }[] = [];
  const an = <T extends THREE.Object3D>(o: T, pc: Lage, touch: Partial<Lage> = {}, hoch: Partial<Lage> = touch): T => { anker.push({ o, l: { pc, touch: { ...pc, ...touch }, hoch: { ...pc, ...hoch } } }); S.add(o); return o; };

  // ---------- Platzierung: gesteckte Plastikleisten ----------
  interface Zeile { slot: number; key: string; o: THREE.Group; zahl: THREE.Mesh[]; ich: boolean }
  const turm = an(new THREE.Group(), { sx: -1, sy: 1, dx: 0, dy: -0.45 }, { s: 0.85 }, { s: 0.9 }); turm.rotation.y = 0.3; let zeilen: Zeile[] = [], du = -1;
  const zeile = (p: PlayerInfo, ich: boolean): Zeile => {
    const w = ich ? 3.7 : 3.1, ho = ich ? 0.74 : 0.56, t = ich ? 0.42 : 0.26, f = K.helleFarbe(p.color) ? C.tinte : C.weiss, o = new THREE.Group(), pl = K.platte(w, ho, t, 0.1, K.plastik(p.color)); pl.position.x = w / 2 - 0.25; o.add(pl);
    const nb = w - 1.3, name = K.aufdruck(nb, ho, (x, b, hh) => K.schrift(x, p.name, 0.02, hh * 0.53, ich ? 0.36 : 0.28, 'Bowlby', f, 'left', b - 0.05), 130); name.position.set(0.9 + nb / 2, 0, t + 0.015); o.add(name);
    const zahl = Array.from({ length: MAX_PLAYERS }, (_, i) => { const q = K.text(String(i + 1), { font: 'gothic', g: ich ? 0.62 : 0.46, d: 0.06, farbe: f, fase: 0.008 }); q.position.set(0.42, 0, t); q.visible = false; o.add(q); return q; }); turm.add(o); return { slot: p.slot, key: p.name + p.color, o, zahl, ich };
  };
  // ---------- große Platzzahl, Klappzähler ----------
  const platz = an(new THREE.Group(), { sx: -1, sy: -1, dx: 1.55, dy: 2.1 }, { sx: -1, sy: 1, dx: 4.7, dy: -1.25, s: 0.36 }, { sx: -1, sy: 1, dx: 0.95, dy: -4.6, s: 0.42 }); platz.rotation.set(-0.06, 0.42, 0); const ziffern = Array.from({ length: MAX_PLAYERS }, (_, i) => { const m = K.text(String(i + 1), { font: 'gothic', g: 3.9, d: 0.95, farbe: C.weiss, seite: C.rot, fase: 0.06 }); m.visible = false; platz.add(m); return m; });
  const runde = an(new THREE.Group(), { sx: -1, sy: -1, dx: 4.3, dy: 0.95 }, { sx: -1, sy: 1, dx: 6.6, dy: -1.1, s: 0.8 }, { sx: -1, sy: 1, dx: 2.9, dy: -4.6, s: 0.8 }); runde.rotation.y = 0.3; const geh = K.platte(2.5, 1.5, 0.5, 0.18, K.plastik(C.gelb)); geh.position.z = -0.35; runde.add(geh);
  const blatt = (n: number) => new THREE.MeshStandardMaterial({ map: K.leinwand(1, 1.2, (x, w, hh) => { x.fillStyle = '#1b2030'; x.fillRect(0, 0, w, hh / 2); x.fillStyle = '#272d40'; x.fillRect(0, hh / 2, w, hh); K.schrift(x, String(n), w / 2, hh * 0.54, 0.82, 'Bowlby', C.weiss, 'center', 0.86); x.fillStyle = '#000'; x.fillRect(0, hh / 2 - 0.015, w, 0.03); }, 130).t, roughness: 0.45 });
  const blaetter = Array.from({ length: Math.max(...LAP_CHOICES) + 1 }, (_, i) => blatt(i)), dunkel = K.matt('#141824'), klappen = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.16, 0.16), [dunkel, dunkel, dunkel, dunkel, blaetter[1], dunkel] as THREE.Material[]); m.position.set(i * 1.1 - 0.55, 0, 0.2); runde.add(m); return m; });
  const achse = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 12), K.metall()); achse.rotation.z = Math.PI / 2; achse.position.z = -0.02; runde.add(achse);
  // ---------- Tempo: Zahl und Treppe aus Leisten ----------
  const tempo = an(new THREE.Group(), { sx: 1, sy: -1, dx: -0.95, dy: 0 }, { sx: 0, dx: 2.2, s: 0.62 }, { sx: 0, dx: 2, dy: 5.6, s: 0.62 }); tempo.rotation.y = -0.34; const LF = [C.tinte, C.rot, C.orange, C.gelb, C.creme], leisten = LF.map((f, i) => { const m = K.platte(1, 0.3, 1.15 - i * 0.2, 0.06, K.plastik(f)); m.geometry.translate(-0.5, 0, 0); m.position.set(1.3, 0.16 + i * 0.29, -0.3); tempo.add(m); return m; });
  const zahlM = [K.plastik(C.weiss), K.plastik(C.tinte)], stellen = [0, 1, 2].map(i => { const g = new THREE.Group(); g.position.set(-3.45 + i * 0.95, 2.55, 0.2); tempo.add(g); return [...'0123456789'].map(c => { const m = K.text(c, { font: 'gothic', g: 1.95, d: 0.5, fase: 0.03 }); m.material = zahlM; m.visible = false; g.add(m); return m; }); }); const kmh = K.text('km/h', { font: 'gothic', g: 0.66, d: 0.2, farbe: C.weiss, seite: C.tinte, fase: 0.015 }); kmh.position.set(-0.25, 2.05, 0.2); tempo.add(kmh);
  // ---------- Zeitzettel und Miniatur-Strecke ----------
  const zettel = an(new THREE.Group(), { sx: 1, sy: 1, dx: -1.85, dy: -1.15 }, { dx: -5.4, dy: -0.95, s: 0.85 }, { dx: -1.7, dy: -2.9, s: 0.9 }); zettel.rotation.set(0.05, -0.34, -0.03); const zf = K.aufdruck(2.82, 1.28, () => {}, 170), nagel = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), K.plastik(C.rot)); zf.position.z = 0.17; nagel.position.set(0, 0.56, 0.24); zettel.add(K.platte(2.9, 1.36, 0.16, 0.08, K.plastik('#e0a400')), zf, nagel);
  const karte = an(new THREE.Group(), { sx: 1, sy: 1, dx: -1.6, dy: -3.35 }, { dy: -3.5, s: 0.85 }, { dy: -5.1, s: 0.9 }); karte.rotation.set(-0.22, -0.42, 0.03); const rasen = K.platte(2.24, 2.24, 0.1, 0.12, K.matt(C.gruen)); rasen.position.z = 0.17; karte.add(K.platte(2.5, 2.5, 0.2, 0.2, K.plastik(C.weiss)), rasen); const bahn = new THREE.Group(); karte.add(bahn); let orte: THREE.Vector3[] = [];
  const perlen = Array.from({ length: MAX_PLAYERS }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), K.plastik(C.rot, { roughness: 0.15 })); m.visible = false; karte.add(m); return m; });
  // ---------- Item-Fach, nur im Chaos-Modus: am PC links in der Mitte, bei Touch genau auf dem Item-Knopf ----------
  const fach = bauFach(); fach.g.rotation.y = 0.26; an(fach.g, { sx: -1, sy: 0, dx: 1.7, dy: 1.02, s: 0.8 }); let mitFach = false;
  const fachAufKnopf = () => { const q = itemfeld.getBoundingClientRect(); if (!q.width) return; const e = 2 * hx / innerWidth; fach.g.position.set((q.left + q.width / 2) * e - hx, (innerHeight / 2 - q.top - q.height / 2) * e, 0); fach.g.scale.setScalar(q.width * e / 3.06); };
  /** Am PC machen Platzzahl und Rundenzähler dem Fach Platz. */
  const CHAOS_PC = new Map<THREE.Object3D, Lage>([[platz, { sx: -1, sy: -1, dx: 1.2, dy: 1.5, s: 0.68 }], [runde, { sx: -1, sy: -1, dx: 3.5, dy: 0.9, s: 0.9 }]]);
  // ---------- Meldung auf Klebestreifen ----------
  const meld = an(new THREE.Group(), { sx: 0, sy: 1, dx: 0, dy: -1.05 }, { dy: -2.9 }, { dy: -8.2 }); meld.rotation.set(0.12, 0, 0.025); let band: K.Streifen | null = null, bandText = '', bandBis = 0, bandT = 0, nachricht = { t: '', f: C.papier as string };
  const klebe = (t: string, f = C.papier) => { if (t === bandText) return; K.weg(band); band = null; bandText = t; bandT = 0; if (!t) return; band = K.streifen(t, Math.min(12.5, K.textbreite(t, 0.62) + 1.4), 0.95, 0.62, f); meld.add(band); };
  // ---------- Ampel ----------
  const ampel = an(new THREE.Group(), { sx: 0, sy: 1, dx: 0, dy: -1.75 }, { s: 0.8 }, { dy: -8, s: 0.9 }); ampel.rotation.x = 0.12; ampel.add(K.platte(7.2, 2.5, 0.9, 0.5, K.plastik(C.gelb))); for (const s of [-1, 1]) { const l = K.platte(0.3, 2.4, 0.3, 0.08, K.plastik(C.blau)); l.position.set(s * 2.4, 2.2, 0.2); ampel.add(l); }
  const lampen = [-1, 0, 1].map(i => { const g = new THREE.Group(); g.position.set(i * 2.15, 0, 0.9); const ri = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.13, 16, 48), K.plastik(C.tinte)), m = K.plastik('#4a0f08', { roughness: 0.08, emissive: '#ff2a0c', emissiveIntensity: 0 }), ku = new THREE.Mesh(new THREE.SphereGeometry(0.8, 36, 20, 0, Math.PI * 2, 0, 1.35), m), sch = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 1, 40, 1, true, Math.PI * 0.5, Math.PI), K.plastik(C.tinte, { side: THREE.DoubleSide })); ku.rotation.x = Math.PI / 2; ku.position.z = -0.28; sch.rotation.x = Math.PI / 2; sch.position.z = 0.4; g.add(ri, ku, sch); ampel.add(g); return m; }); let licht = -1, ampelT = 0;
  // ---------- Vorstellung vor dem Start ----------
  const intro = an(new THREE.Group(), { sx: -1, sy: -1, dx: 4.9, dy: 3.5 }, { s: 0.85 }, { sx: 0, dx: 0, dy: 5 }); intro.rotation.set(-0.06, 0.28, 0.03); const iBrett = K.pappe(8.4, 5.8, 0.4, 0.25, '#e0a400', () => {}, { dichte: 120 }); intro.add(iBrett); let iTitel: K.Text3 | null = null, introT = 0;
  // ---------- Ziel: große Schrift, Stern, Konfetti ----------
  const sieg = an(new THREE.Group(), { sx: 0, sy: 0, dx: 0, dy: 0 }, {}, { s: 0.78 }), wort = new THREE.Group(), stern = new THREE.Group(), streif = new THREE.Group(); wort.position.set(-0.6, 0.6, 0); let wortT: K.Text3 | null = null, sternT: K.Text3 | null = null, siegT = -1, siegAn = false; stern.add(K.platte(0, 0, 0.45, 0, K.plastik(C.gelb), K.zackenform(1.5))); stern.position.set(5.3, 1.7, 0.5);
  LF.slice().reverse().forEach((f, i) => { const m = K.platte(60, 0.34, 0.5 + i * 0.16, 0.04, K.plastik(f)); m.position.y = -i * 0.34; streif.add(m); }); streif.position.set(0, -2.75, -0.6); streif.rotation.set(0.15, 0, 0.015); sieg.add(wort, stern, streif); let siegBand: K.Streifen | null = null;
  const konf = K.konfetti(); sieg.add(konf);
  // ---------- Esc-Menü im Rennen ----------
  const pause = an(new THREE.Group(), { sx: 0, sy: 0, dx: 2.9, dy: 1 }, { dx: 0, dy: -0.2, s: 1.15 }, { dx: 0, dy: 0, s: 1.5 }); const pt = K.text('Kurze Pause?', { g: 0.4, d: 0.16, farbe: C.weiss, seite: C.rot, fase: 0.02 }), ps = K.text('Die anderen fahren weiter!', { g: 0.2, d: 0.03, farbe: C.tinte, fase: 0.004 }); pt.position.set(0, 2.25, 0.4); ps.position.set(0, 1.6, 0.4); pause.add(K.platte(4.9, 5.9, 0.4, 0.25, K.plastik(C.gelb)), pt, ps); let pauseT = 0, sicher = 0;
  const pk = ([['Weiterfahren', C.rot, 0.55, 1.15, C.weiss], ['Einstellungen', C.blau, -0.85, 0.95, C.weiss], ['Rennen verlassen', C.weiss, -2.1, 0.95, C.tinte]] as const).map(([t, f, y, ho, s]) => { const k = K.knopf(t, 4, ho, f, { g: ho * 0.34, schrift: s, d: 0.42 }); k.o.position.set(0, y, 0.4); pause.add(k.o); return k; });
  const harmlos = () => { clearTimeout(sicher); sicher = 0; pk[2].text('Rennen verlassen'); pk[2].farbe(C.weiss, C.tinte); raus.setAttribute('aria-label', 'Rennen verlassen'); };
  const raus = teile.knopf('Rennen verlassen', () => { if (!sicher) { pk[2].text('Wirklich raus?'); pk[2].farbe(C.rot, C.weiss); raus.setAttribute('aria-label', 'Wirklich verlassen?'); sicher = window.setTimeout(harmlos, 4000); return; } harmlos(); act.leave(); }, { id: 'leave', sound: 'back' }), wei = teile.knopf('Weiterfahren', weiter, { id: 'resume', sound: 'back' }), ein = teile.knopf('Einstellungen', einstellungen);
  const pauseEl = h('section', 'ansicht', wei, ein, raus); pauseEl.setAttribute('role', 'dialog'); pauseEl.setAttribute('aria-label', 'Menü im Rennen. Das Rennen läuft weiter.'); const pauseTasten: Taste[] = [taste(wei, pk[0]), taste(ein, pk[1]), taste(raus, pk[2])];
  // ---------- Spielanleitung, wenn sie mitten im Rennen aufgeht ----------
  const halter = new THREE.Group(); halter.rotation.x = 0; S.add(halter); let buchTasten: Taste[] | null = null;

  fach.g.visible = false; const teileImRennen = [turm, platz, runde, tempo, zettel, karte], alles = [...teileImRennen, ampel, intro, sieg, pause, meld]; for (const o of alles) o.visible = false;
  const rand = h('div', 'gefahrenrand'), ansage = h('p', 'nurhoeren'); ansage.setAttribute('role', 'status'); const el = h('section', 'ansicht', rand, ansage); el.setAttribute('aria-label', 'Rennen');
  let zustand: 'aus' | 'intro' | 'rennen' = 'aus', pausiert = false, form: Form | '' = '', hx = 9, da = 0, letzterPlatz = 0, hop = 0, vZeit = -1, vBeste = -2, vRunde = 0, kipp = 0, gefahr = 0, tempoAn = 0; const d: Hud = { place: 1, count: 1, lap: 1, laps: 3, time: 0, best: null, kmh: 0, danger: 0, crashed: false, finished: false, chaos: null, stalled: false, camera: 'chase', order: [], dots: [] };
  const groesse = new THREE.Vector2(), P = new THREE.Vector2();
  const richte = () => {
    r.getDrawingBufferSize(P); const a = P.x / P.y, f: Form = a < 0.95 ? 'hoch' : document.documentElement.classList.contains('touch') ? 'touch' : 'pc'; if (P.equals(groesse) && f === form) return; groesse.copy(P); form = f; Z.setSize(P.x, P.y); cam.aspect = a; const k = Math.max(1, MIN_HX / (HY * a)); cam.position.z = 20 * k; hx = HY * a * k; const hy = HY * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const { o, l } of anker) { const q = mitFach && f === 'pc' ? CHAOS_PC.get(o) ?? l[f] : l[f], s = q.s ?? 1; o.position.set(q.sx * hx + q.dx, q.sy * hy + q.dy, 0); o.scale.setScalar(s); o.userData.s = s; }
    const bs = f === 'hoch' ? Math.min(2 * hx * 0.94 / 15, 2 * hy * 0.94 / 39) : Math.min(2 * hx * 0.86 / 30, 2 * hy * 0.86 / 19); halter.scale.setScalar(bs); halter.position.set(0, 0, 1.5);
  };
  const rein = (o: THREE.Object3D, t: number, i = 0) => { const s = (o.userData.s as number | undefined) ?? 1; if (RUHIG.matches) { o.scale.setScalar(s); return; } const u = Math.min(1, Math.max(0, (t - i * 0.07) / 0.5)), e = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; o.scale.setScalar(Math.max(0.001, e) * s); };
  const zettelNeu = () => zf.male((x, w, ho) => { x.fillStyle = C.gelb; x.fillRect(0, 0, w, ho); const t = Math.max(0, d.time), n = Math.floor(t * 10 + 1e-6); K.schrift(x, `${Math.floor(n / 600)}:${String(Math.floor(n / 10) % 60).padStart(2, '0')},${n % 10}`, 0.22, 0.6, 0.82, 'Gothic'); K.schrift(x, d.best === null ? 'Beste Runde –' : `Beste Runde ${zeit(d.best)}`, 0.23, 1.07, 0.24, 'Rubik'); });

  return {
    el, pauseEl, halter, harmlos,
    /** Tasten der Spielanleitung, solange sie im Rennen offen ist. */
    buch(t: Taste[] | null): void { buchTasten = t; /* Streiflicht, sonst spiegelt die große Pappe */ sonne.position.set(...(t ? [-16, 10, 7] : [-6, 9, 12]) as [number, number, number]); S.environmentIntensity = t ? 0.3 : 0.42; },
    fahrer(sp: PlayerInfo[], you: number): void {
      du = you; const alt = zeilen; zeilen = sp.map(p => { const a = alt.find(q => q.slot === p.slot && q.key === p.name + p.color && q.ich === (p.slot === you)); return a ?? zeile(p, p.slot === you); }); for (const a of alt) if (!zeilen.includes(a)) K.weg(a.o);
    },
    zeige(s: 'aus' | 'intro' | 'rennen'): void {
      zustand = s; da = introT = 0; pausiert = false; siegAn = false; bandBis = 0; nachricht = { t: '', f: C.papier }; klebe(''); for (const o of alles) o.visible = false; fach.g.visible = false; itemfeld.hidden = true; fach.leere(); d.chaos = null; letzterPlatz = 0; rand.style.opacity = '0'; if (s === 'aus') return;
      richte(); form = ''; richte(); if (s === 'rennen') { for (const o of teileImRennen) o.visible = true; vZeit = -1; vBeste = -2; } else intro.visible = true;
    },
    pause(an: boolean): void { pausiert = an; pause.visible = an; pauseT = 0; if (!an) harmlos(); },
    hud(n: Hud): void { Object.assign(d, n); },
    karte(t: Track): void {
      const f = newFrame(), pt: [number, number][] = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const n = 240; for (let i = 0; i < n; i++) { t.frame(i / n * t.length, f); pt.push([f.px, f.pz]); x0 = Math.min(x0, f.px); x1 = Math.max(x1, f.px); y0 = Math.min(y0, f.pz); y1 = Math.max(y1, f.pz); }
      const m = 1.84 / Math.max(x1 - x0, y1 - y0); orte = pt.map(([x, y]) => new THREE.Vector3((x - (x0 + x1) / 2) * m, -(y - (y0 + y1) / 2) * m, 0.46)); for (const o of [...bahn.children]) K.weg(o);
      const kurve = new THREE.CatmullRomCurve3(orte.filter((_, i) => i % 3 === 0).map(v => new THREE.Vector3(v.x, v.y, 0)), true); for (const [b, farbe, zz] of [[0.1, C.orange, 0.27], [0.072, '#262c3c', 0.31]] as const) { const o = new THREE.Mesh(new THREE.TubeGeometry(kurve, 220, b, 8, true), K.plastik(farbe)); o.scale.z = 0.7; o.position.z = zz; bahn.add(o); }
    },
    lichter(n: number): void { if (n === licht) return; if (licht < 0) ampelT = 0; licht = n; if (n > 0) ansage.textContent = n === 4 ? 'Grün!' : ''; },
    melde(t: string, ton: 'good' | 'bad' | 'plain', dauer = 2.2): void { nachricht = { t, f: ton === 'bad' ? C.rot : ton === 'good' ? C.gelb : C.papier }; bandBis = dauer; ansage.textContent = t; },
    ziel(p: number, gesamt: number): void {
      K.weg(wortT); K.weg(sternT); K.weg(siegBand); const t = p === 1 ? 'Sieg!' : `Platz ${p}`; wortT = K.text(t, { font: 'gothic', g: p === 1 ? 4.9 : 3.7, d: 1.6, farbe: C.weiss, seite: C.rot, fase: 0.08 }); wortT.rotation.set(-0.12, 0.34, 0.07); wort.add(wortT);
      sternT = K.text(`${p}.`, { g: 1.1, d: 0.3, farbe: C.tinte }); sternT.position.set(0, 0.1, 0.45); stern.add(sternT); siegBand = K.streifen(`Deine Zeit: ${zeit(gesamt)}`, 7.4, 0.95, 0.62); siegBand.position.set(0, -3.4, 1.2); sieg.add(siegBand); konf.visible = p === 1; siegT = -1.1; siegAn = true; ansage.textContent = p === 1 ? 'Sieg!' : `Platz ${p}`;
    },
    /** `zeile`: was für ein Rennen es ist, z. B. „Grand Prix, Rennen 2 von 3“. */
    vorstellen(strecke: string, zeile: string, sp: PlayerInfo[]): void {
      iTitel?.removeFromParent(); iTitel = K.text(strecke, { g: 0.95, d: 0.35, farbe: C.weiss, seite: C.rot, fase: 0.035 }); iTitel.scale.setScalar(Math.min(1, 7.8 / iTitel.breite)); iTitel.position.set(0, 2.15, 0.4); iBrett.add(iTitel);
      iBrett.male((x, w) => { x.fillStyle = C.gelb; x.fillRect(0, 0, w, 9); K.schrift(x, zeile, 0.5, 1.6, 0.4, 'Rubik', C.tinte, 'left', w - 1); const eng = Math.min(0.85, 3.5 / sp.length); sp.forEach((p, i) => { const y = 2.4 + i * eng; x.fillStyle = p.color; x.fillRect(0.5, y - eng * 0.32, 0.28, eng * 0.64); x.lineWidth = 0.04; x.strokeStyle = C.tinte; x.strokeRect(0.5, y - eng * 0.32, 0.28, eng * 0.64); K.schrift(x, p.name, 1.05, y, eng * 0.88, 'Gochi', C.tinte, 'left', 4.4); K.schrift(x, AUTO_NAMEN[p.car], w - 0.5, y, 0.34, 'Rubik', C.tinte, 'right'); }); });
    },
    qualitaet(q: Quality): void { const n = q === 'niedrig' ? 2 : 4; if (Z.samples !== n) { const { width, height } = Z; Z.dispose(); Z = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: n }); (quad.material as THREE.ShaderMaterial).uniforms.t.value = Z.texture; } },
    bild(dt: number): void {
      if (zustand === 'aus') return; richte(); da += dt; halter.visible = !!buchTasten;
      if (zustand === 'intro') { introT += dt; rein(intro, introT - 0.2); intro.rotation.y = 0.28 + Math.sin(introT * 0.8) * 0.05; }
      else {
        if (da < 1) [turm, runde, tempo, zettel, karte].forEach((o, i) => rein(o, da, i));
        if (d.place !== letzterPlatz) { if (letzterPlatz) hop = 1; letzterPlatz = d.place; } hop = Math.max(0, hop - dt * 2.4); ziffern.forEach((m, i) => { m.visible = i === d.place - 1; }); const ps = (platz.userData.s as number) ?? 1; platz.scale.setScalar(ps * (1 + Math.sin(hop * Math.PI) * 0.28)); platz.rotation.y = 0.42 + hop * hop * 0.9;
        let y = 0; for (const [p, slot] of d.order.entries()) { const q = zeilen.find(x => x.slot === slot); if (!q) continue; const ho = q.ich ? 0.76 : 0.59, zy = y - ho / 2; q.o.position.y += (zy - q.o.position.y) * (da < 0.1 ? 1 : Math.min(1, dt * 9)); q.o.position.z = Math.abs(zy - q.o.position.y) * 0.9; y -= ho; q.zahl.forEach((m, k) => { m.visible = k === p; }); } for (const q of zeilen) q.o.visible = d.order.includes(q.slot);
        tempoAn += (d.kmh - tempoAn) * Math.min(1, dt * 20); const str = String(Math.round(Math.abs(d.kmh - tempoAn) < 1.5 ? d.kmh : tempoAn)).padStart(3, ' '); stellen.forEach((g, i) => g.forEach((m, k) => { m.visible = str[i] === String(k); }));
        gefahr += (d.danger - gefahr) * Math.min(1, dt * 10); const heiss = Math.min(1, Math.max(0, (gefahr - 0.35) / 0.4)); zahlM[0].color.set(C.weiss).lerp(ROT, heiss); leisten.forEach((m, i) => { const b = 0.7 + (5.9 - i * 0.5) * Math.min(1, d.kmh / 216); m.scale.x += (b - m.scale.x) * Math.min(1, dt * 8); m.position.y = 0.16 + i * 0.29 + (heiss > 0.3 ? Math.sin(da * 60 + i) * 0.02 * heiss : 0); });
        const ro = String(Math.round(Math.min(1, Math.max(0, (d.danger - 0.3) / 0.7)) * 20) / 20); if (rand.style.opacity !== ro) rand.style.opacity = ro;
        if (d.lap !== vRunde) { if (vRunde) kipp = 1; vRunde = d.lap; (klappen[0].material as THREE.Material[])[4] = blaetter[Math.min(d.lap, blaetter.length - 1)]; } (klappen[1].material as THREE.Material[])[4] = blaetter[Math.min(d.laps, blaetter.length - 1)]; kipp = Math.max(0, kipp - dt * 2); klappen[0].rotation.x = -kipp * kipp * Math.PI * 2;
        const n = Math.floor(d.time * 10 + 1e-6), b = d.best ?? -1; if (n !== vZeit || b !== vBeste) { vZeit = n; vBeste = b; zettelNeu(); }
        perlen.forEach((m, i) => { const p = d.dots[i]; m.visible = !!p && orte.length > 0; if (!m.visible) return; const a = p.at * orte.length, i0 = Math.floor(a) % orte.length; m.position.lerpVectors(orte[i0], orte[(i0 + 1) % orte.length], a % 1); m.position.z = p.me ? 0.52 : 0.46; m.scale.setScalar(p.me ? 1.4 : 1); (m.material as THREE.MeshPhysicalMaterial).color.set(p.color); });
        // Ampel
        ampelT += dt; ampel.visible = licht >= 0; if (licht >= 0) { const gruen = licht === 4; ampel.rotation.x = 0.12 + (ampelT < 0.6 && !RUHIG.matches ? Math.sin(ampelT * 14) * 0.2 * (1 - ampelT / 0.6) : 0); lampen.forEach((m, i) => { const an = gruen || i < licht; m.emissive.set(gruen ? '#1fd04a' : '#ff2a0c'); m.emissiveIntensity += ((an ? 2.6 : 0) - m.emissiveIntensity) * Math.min(1, dt * 24); m.color.set(an ? (gruen ? '#2fe060' : '#ff3a1c') : '#4a0f08'); }); }
        // Ziel
        if (siegAn) siegT += dt; const gross = siegAn && siegT >= 0 && siegT < 5 && d.finished; sieg.visible = gross && !pausiert && !buchTasten;
        if (gross) { for (const o of teileImRennen) o.visible = o === turm; rein(wort, siegT); rein(stern, siegT, 5); if (wortT) wortT.rotation.y = 0.34 + Math.sin(siegT * 1.3) * 0.12; stern.rotation.set(0, -0.35 + Math.sin(siegT * 1.7) * 0.25, -0.15); if (konf.visible) konf.lauf(siegT); }
        else if (d.finished && siegT >= 5) turm.visible = true;
        // Item-Fach
        const chaos = d.chaos, zeigt = !!chaos && !d.finished; if (mitFach !== !!chaos) { mitFach = !!chaos; form = ''; } fach.g.visible = zeigt; if (itemfeld.hidden === zeigt) itemfeld.hidden = !zeigt; if (chaos && zeigt) { fach.bild(dt, chaos, form !== 'pc'); if (form !== 'pc') fachAufKnopf(); fach.g.rotation.y = form === 'pc' ? 0.26 : 0; }
        // Klebestreifen: erst kurze Meldungen, sonst der Zustand
        bandBis -= dt; if (bandBis > 0) klebe(nachricht.t, nachricht.f); else if (d.stalled) klebe('Die Verbindung stockt …', C.rot); else if (d.crashed && !d.finished) klebe('Abflug! Gleich geht es weiter.'); else if (d.finished && siegT >= 5) klebe('Im Ziel! Die anderen fahren noch.'); else klebe('');
        meld.visible = !!band && !ampel.visible && !gross; if (band) { bandT += dt; band.scale.setScalar(RUHIG.matches ? 1 : Math.min(1, 1 + 2.2 * (Math.min(1, bandT / 0.3) - 1) ** 3 + 1.2 * (Math.min(1, bandT / 0.3) - 1) ** 2 + 0.001)); }
      }
      if (pausiert) { pauseT += dt; pause.visible = !buchTasten; if (pauseT < 0.6) rein(pause, pauseT); pause.rotation.set(0, (form === 'pc' ? -0.3 : 0) + (RUHIG.matches ? 0 : Math.sin(pauseT * 0.9) * 0.05), -0.03); }
      S.updateMatrixWorld(); if (buchTasten) lege(buchTasten, cam, dt); else if (pausiert) lege(pauseTasten, cam, dt);
    },
    male(): void {
      if (zustand === 'aus') return; const a = r.getClearAlpha(), ac = r.autoClear, f = r.getClearColor(new THREE.Color()); const sch = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(Z); r.setClearColor(0, 0); r.clear(); r.render(S, cam); r.setRenderTarget(null); r.setClearColor(f, a); r.autoClear = false; quad.render(r); r.autoClear = ac; r.shadowMap.autoUpdate = sch;
    },
    /** Für die Vorbereitung der Shader. */
    szene: S, cam,
  };
}
const ROT = new THREE.Color('#ff3a1c');
