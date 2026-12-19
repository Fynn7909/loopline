import * as THREE from 'three';
import { fensterMaske, kern, raumlicht } from './kern.ts';
import type { LichtPlan } from './typen.ts';

/** Ebene, auf der alles Unbewegte liegt, das Schatten wirft (ohne Wände und Decke, ohne Autos). */
export const EBENE_FEST = 3;

const tiefe = (plan: LichtPlan) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { uMin: { value: new THREE.Vector3(...(plan.raum?.min ?? [-1e5, -1e5, -1e5])) }, uMax: { value: new THREE.Vector3(...(plan.raum?.max ?? [1e5, 1e5, 1e5])) } },
  vertexShader: `varying float vT; varying vec3 vP;
void main() {
#include <begin_vertex>
#include <project_vertex>
vec4 w = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
w = instanceMatrix * w;
#endif
vP = ( modelMatrix * w ).xyz; vT = gl_Position.z * 0.5 + 0.5;
}`,
  fragmentShader: 'varying float vT; varying vec3 vP; uniform vec3 uMin, uMax;\nvoid main() { if ( any( lessThan( vP, uMin ) ) || any( greaterThan( vP, uMax ) ) ) discard; float t = clamp( vT, 0.0, 0.99999 ) * 255.0; gl_FragColor = vec4( floor( t ) / 255.0, fract( t ), 0.0, 1.0 ); }',
});

/** Schattenmaterial, das die Außenhülle des Raums auslässt. Nötig, weil Wände und Möbel oft im selben Netz stecken. */
export function ohneHuelle(raum: NonNullable<LichtPlan['raum']>): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial(), v = (a: readonly number[]) => `vec3( ${a.map(x => x.toFixed(3)).join(', ')} )`;
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vRaumOrt;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vec4 rO = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
rO = instanceMatrix * rO;
#endif
vRaumOrt = ( modelMatrix * rO ).xyz;`);
    s.fragmentShader = 'varying vec3 vRaumOrt;\n' + s.fragmentShader.replace('void main() {', `void main() {\nif ( any( lessThan( vRaumOrt, ${v(raum.min)} ) ) || any( greaterThan( vRaumOrt, ${v(raum.max)} ) ) ) discard;`);
  };
  m.customProgramCacheKey = () => 'll-huelle' + raum.min.join() + raum.max.join(); return m;
}

/** Tiefenbild der festen Szene als Zahlenfeld (0 = vorn, 1 = leer). */
function tiefenbild(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.OrthographicCamera, n: number, plan: LichtPlan): Float32Array {
  const rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), mat = tiefe(plan);
  const alt = { o: scene.overrideMaterial, b: scene.background, e: scene.environment, s: r.shadowMap.autoUpdate, c: r.getClearColor(new THREE.Color()), a: r.getClearAlpha(), t: r.getRenderTarget() };
  scene.overrideMaterial = mat; scene.background = null; scene.environment = null; r.shadowMap.autoUpdate = false; r.setClearColor(0xffffff, 1);
  cam.layers.set(EBENE_FEST); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
  const px = new Uint8Array(n * n * 4); r.readRenderTargetPixels(rt, 0, 0, n, n, px);
  r.setRenderTarget(alt.t); scene.overrideMaterial = alt.o; scene.background = alt.b; scene.environment = alt.e; r.shadowMap.autoUpdate = alt.s; r.setClearColor(alt.c, alt.a);
  rt.dispose(); mat.dispose();
  const out = new Float32Array(n * n); for (let i = 0; i < out.length; i++) out[i] = (px[i * 4] + px[i * 4 + 1] / 255) / 255;
  return out;
}

const B = 48, H = 16, T = 56, N = 256;
/**
 * Rechnet das Raumlicht einmal nach dem Laden aus: ein Höhenbild von oben und ein Tiefenbild aus Sonnenrichtung genügen,
 * um Nischen (unter dem Bett, hinter Büchern), Himmelslicht vom Fenster und warmen Abglanz der Sonnenflecken zu schätzen.
 */
export function raumlichtRechnen(r: THREE.WebGLRenderer, scene: THREE.Scene, plan: LichtPlan): void {
  const { min, max } = plan.bereich, gx = max[0] - min[0], gy = max[1] - min[1], gz = max[2] - min[2];
  const oben = max[1] - (plan.raum ? 5 : 0), tief = oben - min[1] + 2;
  const von = new THREE.OrthographicCamera(-gx / 2, gx / 2, gz / 2, -gz / 2, 0, tief);
  von.position.set((min[0] + max[0]) / 2, oben, (min[2] + max[2]) / 2); von.up.set(0, 0, -1); von.lookAt(von.position.x, 0, von.position.z);
  const a = tiefenbild(r, scene, von, N, plan), hoehe = new Float32Array(N * N);
  // Zeile 0 ist unten im Bild = +z
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hoehe[j * N + i] = oben - a[(N - 1 - j) * N + i] * tief;
  const R = Math.hypot(gx, gy, gz) / 2, S = new THREE.Vector3(...plan.sonne.richtung).normalize(), mitte = new THREE.Vector3(von.position.x, (min[1] + max[1]) / 2, von.position.z);
  const s = new THREE.OrthographicCamera(-R, R, R, -R, 0, R * 2 + 4); s.position.copy(mitte).addScaledVector(S, R + 2); s.lookAt(mitte);
  const sd = tiefenbild(r, scene, s, N * 2, plan), pm = new THREE.Matrix4().multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse).elements;

  const H0 = (x: number, z: number) => {
    const i = Math.floor((x - min[0]) / gx * N), j = Math.floor((z - min[2]) / gz * N);
    return i < 0 || j < 0 || i >= N || j >= N ? (plan.raum ? 1e3 : -1e3) : hoehe[j * N + i];
  };
  const sonnig = (x: number, y: number, z: number) => {
    const m = fensterMaske(x, y, z); if (!m) return 0;
    const u = pm[0] * x + pm[4] * y + pm[8] * z + pm[12], v = pm[1] * x + pm[5] * y + pm[9] * z + pm[13], w = (pm[2] * x + pm[6] * y + pm[10] * z + pm[14]) * 0.5 + 0.5;
    const i = Math.floor((u * 0.5 + 0.5) * N * 2), j = Math.floor((v * 0.5 + 0.5) * N * 2);
    return i < 0 || j < 0 || i >= N * 2 || j >= N * 2 || sd[j * N * 2 + i] > w - 2.5 / R ? 1 : 0;
  };

  // Sonnenflecken als grobe Liste leuchtender Flächen
  const fleck: number[] = [], Q = 40;
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const x = min[0] + (i + 0.5) / Q * gx, z = min[2] + (j + 0.5) / Q * gz, y = H0(x, z); if (y > -500 && sonnig(x, y + 0.4, z)) fleck.push(x, y, z); }
  const flaeche = gx * gz / Q / Q;
  // Richtungen nach oben, nach Kosinus gewichtet
  const dir: number[] = []; let summe = 0;
  for (const [e, nAz] of [[18, 10], [42, 8], [72, 5]] as const) for (let k = 0; k < nAz; k++) { const c = Math.cos(e * Math.PI / 180), y = Math.sin(e * Math.PI / 180), w = (0.35 + y) / nAz, az = (k + e * 0.013) / nAz * Math.PI * 2; dir.push(Math.cos(az) * c, y, Math.sin(az) * c, w); summe += w; }
  const punkte: number[] = []; let fl = 0;
  for (const f of plan.fenster) for (const u of [-0.6, 0, 0.6]) for (const v of [-0.5, 0.5]) { punkte.push(f.mitte[0] + f.normale[2] * u * f.breite / 2 + f.normale[0] * 3, f.mitte[1] + v * f.hoehe / 2, f.mitte[2] - f.normale[0] * u * f.breite / 2 + f.normale[2] * 3, f.normale[0], f.normale[2]); fl += f.breite * f.hoehe / 6; }
  const frei = (x: number, y: number, z: number, X: number, Y: number, Z: number, n: number) => {
    let blockiert = 0;
    for (let k = 1; k <= n; k++) { const t = (k - 0.5) / n; if (H0(x + (X - x) * t, z + (Z - z) * t) > y + (Y - y) * t + 1.5) blockiert++; }
    return blockiert === 0 ? 1 : blockiert === 1 ? 0.45 : 0;
  };
  const D = new Uint8Array(B * H * T * 4), byte = (x: number) => Math.max(0, Math.min(255, Math.round(x * 255)));
  for (let k = 0, o = 0; k < T; k++) for (let j = 0; j < H; j++) for (let i = 0; i < B; i++, o += 4) {
    const x = min[0] + (i + 0.5) / B * gx, z = min[2] + (k + 0.5) / T * gz; let y = min[1] + (j + 0.5) / H * gy;
    // Dicht unter einer Oberfläche zählt die Oberfläche, sonst sickert Schwarz aus dem Inneren heraus.
    const dach = H0(x, z); if (dach < 500 && dach > y && dach - y < gy / H * 0.8) y = dach + 0.5;
    let offen = 0;
    for (let q = 0; q < dir.length; q += 4) {
      let f = 1;
      for (const t of [5, 14, 30, 56]) { const h = H0(x + dir[q] * t, z + dir[q + 2] * t); if (h < 500 && h > y + dir[q + 1] * t + 0.8) { f = t > 40 ? 0.4 : 0; break; } }
      offen += f * dir[q + 3];
    }
    let glanz = 0;
    for (let q = 0; q < fleck.length; q += 3) { const dx = x - fleck[q], dy = y - fleck[q + 1], dz = z - fleck[q + 2], dd = dx * dx + dy * dy + dz * dz; glanz += flaeche * (Math.max(0, dy) + 5) / (Math.sqrt(dd) + 5) / (Math.PI * dd + flaeche * 4); }
    let himmel = 0;
    for (let q = 0; q < punkte.length; q += 5) {
      const dx = x - punkte[q], dy = y - punkte[q + 1], dz = z - punkte[q + 2], dd = dx * dx + dy * dy + dz * dz, c = (dx * punkte[q + 3] + dz * punkte[q + 4]) / Math.sqrt(dd);
      if (c > 0) himmel += fl * c / (dd + fl) * frei(x, y, z, punkte[q], punkte[q + 1], punkte[q + 2], 14);
    }
    let lampe = 0;
    for (const l of plan.lampen) { const dx = x - l.pos[0], dy = y - l.pos[1], dz = z - l.pos[2]; lampe += l.staerke * 600 / (dx * dx + dy * dy + dz * dz + 300) * frei(x, y, z, ...l.pos, 8); }
    D[o] = byte(offen / summe); D[o + 1] = byte(glanz * 1.6); D[o + 2] = byte(himmel * 1.5); D[o + 3] = byte(lampe / 2);
  }
  raumlicht.dispose(); raumlicht.image = { data: D, width: B, height: H, depth: T }; raumlicht.needsUpdate = true;
  kern.raum(min, max, plan.umgebung.nischen);
}
