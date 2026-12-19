import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import type { FrameInfo, Pipeline, Quality } from '../../contracts.ts';
import { bewegung } from '../gemeinsam.ts';
import { LL } from '../licht/kern.ts';
import { lichtPlan } from '../licht/strecken/index.ts';
import { EINFACH_WEICH_FS, FERTIG_FS, GLATT_FS, HELL_FS, MISCHEN_FS, RAUF_FS, RAUM_FS, RUNTER_FS, VS, WEICH_FS } from './shader.ts';

interface Stufe {
  /** Mehrfachabtastung des Szenenbilds. */ msaa: number;
  /** Tiefe nutzen: Verdeckung, Strahlen, Tiefenunschärfe, Bewegungsunschärfe. */ voll: boolean;
  /** Teiler für die Verdeckung. */ raum: number; scheiben: number; schritte: number; strahlen: number; wischen: number; proben: number;
  /** Erstes Leuchtbild: Teiler, Anzahl der Stufen. */ leucht: number; ebenen: number;
}
const STUFEN: Record<Exclude<Quality, 'niedrig'>, Stufe> = {
  mittel: { msaa: 4, voll: false, raum: 2, scheiben: 0, schritte: 0, strahlen: 0, wischen: 0, proben: 24, leucht: 4, ebenen: 4 },
  hoch: { msaa: 4, voll: true, raum: 2, scheiben: 2, schritte: 4, strahlen: 8, wischen: 10, proben: 28, leucht: 2, ebenen: 5 },
  ultra: { msaa: 4, voll: true, raum: 1, scheiben: 2, schritte: 6, strahlen: 12, wischen: 16, proben: 48, leucht: 2, ebenen: 6 },
};
const u = <T>(value: T) => ({ value });
const ziel = (type: THREE.TextureDataType = THREE.HalfFloatType, o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });

/** Eigene schlanke Kette statt EffectComposer: wenige volle Durchgänge, jeder erledigt mehrere Aufgaben. */
export function createPipeline(r: THREE.WebGLRenderer): Pipeline {
  const quad = new FullScreenQuad(), gr = new THREE.Vector2(1, 1);
  let q: Quality = 'hoch', bild = lichtPlan('').bild, plan = lichtPlan(''), kette: Kette | null = null, einfach: Einfach | null = null, frisch = true;
  r.toneMapping = THREE.CustomToneMapping; r.info.autoReset = false;

  const male = (m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) => { quad.material = m; r.setRenderTarget(t); quad.render(r); };
  const stoff = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number | string> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
  const glaetten = () => stoff(FXAAShader.fragmentShader, { tDiffuse: u<THREE.Texture | null>(null), resolution: u(new THREE.Vector2()) });

  class Einfach {
    bild = new THREE.FramebufferTexture(1, 1); fx = glaetten(); weich = stoff(EINFACH_WEICH_FS, { tBild: u<THREE.Texture | null>(null), uPx: u(new THREE.Vector2()), uMenue: u(0) });
    groesse(): void { this.bild.dispose(); this.bild = new THREE.FramebufferTexture(gr.x, gr.y); this.bild.minFilter = this.bild.magFilter = THREE.LinearFilter; this.fx.uniforms.resolution.value.set(1 / gr.x, 1 / gr.y); this.weich.uniforms.uPx.value.set(1 / gr.x, 1 / gr.y); }
    render(s: THREE.Scene, c: THREE.Camera, f: FrameInfo): void {
      r.setRenderTarget(null); r.render(s, c); r.copyFramebufferToTexture(this.bild);
      const m = f.blur > 0.01 ? this.weich : this.fx; m.uniforms[m === this.fx ? 'tDiffuse' : 'tBild'].value = this.bild; if (m === this.weich) m.uniforms.uMenue.value = f.blur * gr.y / 150;
      male(m, null);
    }
    dispose(): void { this.bild.dispose(); this.fx.dispose(); this.weich.dispose(); }
  }

  class Kette {
    s: Stufe; szene: THREE.WebGLRenderTarget; misch: THREE.WebGLRenderTarget | null = null; raumA: THREE.WebGLRenderTarget | null = null; raumB: THREE.WebGLRenderTarget | null = null;
    weichZ = ziel(); fertigZ = ziel(THREE.UnsignedByteType); runter: THREE.WebGLRenderTarget[] = []; rauf: THREE.WebGLRenderTarget[] = [];
    mRaum: THREE.ShaderMaterial | null = null; mGlatt: THREE.ShaderMaterial | null = null; mMisch: THREE.ShaderMaterial | null = null;
    mWeich: THREE.ShaderMaterial; mHell: THREE.ShaderMaterial; mRunter: THREE.ShaderMaterial; mRauf: THREE.ShaderMaterial; mFertig: THREE.ShaderMaterial; mFx = glaetten();
    vp = new THREE.Matrix4(); alt = new THREE.Matrix4();
    constructor(s: Stufe) {
      this.s = s; this.szene = ziel(THREE.HalfFloatType, { depthBuffer: true, samples: s.msaa });
      if (s.voll) {
        this.szene.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
        const tiefe = () => ({ tTiefe: u(this.szene.depthTexture), uNF: u(new THREE.Vector2()), uInnen: u(bewegung.innen), uAn: u(bewegung.an), uProjInv: u(new THREE.Matrix4()), uWelt: u(new THREE.Matrix4()), uPx: u(new THREE.Vector2()) });
        this.misch = ziel(); this.raumA = ziel(THREE.HalfFloatType, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.raumB = this.raumA.clone();
        this.mRaum = stoff(RAUM_FS, { ...tiefe(), uLL: u(LL), uProj: u(new THREE.Matrix4()), uRadius: u(3.2), uDunst: u(0) }, { SCHEIBEN: s.scheiben, SCHRITTE: s.schritte, STRAHLEN: 0 });
        this.mGlatt = stoff(GLATT_FS, { tBild: u(null), uWeg: u(new THREE.Vector2()) });
        this.mMisch = stoff(MISCHEN_FS, { ...tiefe(), tSzene: u(this.szene.texture), tRaum: u(this.raumA.texture), uRaumPx: u(new THREE.Vector2()), uStrahl: u(new THREE.Vector3()), uVorher: u(this.alt), uAlt: u(bewegung.vorher), uWisch: u(0), uFokus: u(new THREE.Vector4()) }, { WISCHEN: s.wischen });
      }
      const quelle = (this.misch ?? this.szene).texture;
      this.mWeich = stoff(WEICH_FS, { tBild: u(quelle), uPx: u(new THREE.Vector2()), uMenue: u(0), uMax: u(8) }, { PROBEN: s.proben, ...(s.voll ? {} : { OHNE_TIEFE: 1 }) });
      this.mHell = stoff(HELL_FS, { tBild: u(quelle), uPx: u(new THREE.Vector2()), uSchwelle: u(1), uBelichtung: u(1) });
      this.mRunter = stoff(RUNTER_FS, { tBild: u(null), uPx: u(new THREE.Vector2()) });
      this.mRauf = stoff(RAUF_FS, { tBild: u(null), tGross: u(null), uPx: u(new THREE.Vector2()), uAnteil: u(0.8) });
      for (let i = 0; i < s.ebenen; i++) { this.runter.push(ziel()); if (i < s.ebenen - 1) this.rauf.push(ziel()); }
      this.mFertig = stoff(FERTIG_FS, { tBild: u(quelle), tWeich: u(this.weichZ.texture), tLeuchten: u(this.rauf[0].texture), uBelichtung: u(1), uLeuchten: u(0), uVignette: u(0), uWeichAn: u(0), uSeite: u(1), uLook: u(new THREE.Vector2(1, 1)), uSchatten: u(new THREE.Vector3()), uLichter: u(new THREE.Vector3()) }, { LEUCHTEN: 1 });
      this.streckeNeu();
    }
    streckeNeu(): void {
      const f = this.mFertig.uniforms, b = bild; f.uBelichtung.value = b.belichtung; f.uLeuchten.value = b.leuchten; f.uVignette.value = b.vignette; f.uLook.value.set(b.saettigung, b.kontrast); f.uSchatten.value.set(...b.schatten); f.uLichter.value.set(...b.lichter);
      this.mHell.uniforms.uSchwelle.value = b.schwelle; this.mHell.uniforms.uBelichtung.value = b.belichtung;
      if (this.mRaum) { const n = plan.dunst > 0 && plan.fenster.length ? this.s.strahlen : 0; if (this.mRaum.defines.STRAHLEN !== n) { this.mRaum.defines.STRAHLEN = n; this.mRaum.needsUpdate = true; } this.mRaum.uniforms.uDunst.value = plan.dunst; this.mMisch!.uniforms.uStrahl.value.set(...plan.sonne.farbe); }
    }
    groesse(): void {
      const { x, y } = gr, t = (n: number) => [Math.max(1, Math.ceil(x / n)), Math.max(1, Math.ceil(y / n))] as const;
      this.szene.setSize(x, y); this.fertigZ.setSize(x, y); this.weichZ.setSize(...t(2)); this.mWeich.uniforms.uPx.value.set(2 / x, 2 / y);
      this.mHell.uniforms.uPx.value.set(this.s.leucht / 4 / x, this.s.leucht / 4 / y); this.mFx.uniforms.resolution.value.set(1 / x, 1 / y); this.mFertig.uniforms.uSeite.value = x / y;
      if (this.misch) {
        this.misch.setSize(x, y); this.raumA!.setSize(...t(this.s.raum)); this.raumB!.setSize(...t(this.s.raum));
        this.mRaum!.uniforms.uPx.value.set(this.s.raum / x, this.s.raum / y); this.mMisch!.uniforms.uRaumPx.value.set(1 / this.raumA!.width, 1 / this.raumA!.height); this.mMisch!.uniforms.uPx.value.set(1 / x, 1 / y);
      }
      this.runter.forEach((z, i) => z.setSize(...t(this.s.leucht << i))); this.rauf.forEach((z, i) => z.setSize(...t(this.s.leucht << i)));
    }
    render(sc: THREE.Scene, c: THREE.PerspectiveCamera, f: FrameInfo): void {
      const { s } = this;
      r.setRenderTarget(this.szene); r.render(sc, c);
      const menue = Math.min(1, Math.max(0, f.blur));
      if (s.voll) {
        const A = this.mRaum!, M = this.mMisch!;
        for (const m of [A, M]) { m.uniforms.uNF.value.set(c.near, c.far); m.uniforms.uProjInv.value.copy(c.projectionMatrixInverse); m.uniforms.uWelt.value.copy(c.matrixWorld); }
        A.uniforms.uProj.value.copy(c.projectionMatrix); male(A, this.raumA);
        const G = this.mGlatt!.uniforms; G.tBild.value = this.raumA!.texture; G.uWeg.value.set(1 / this.raumA!.width, 0); male(this.mGlatt!, this.raumB);
        G.tBild.value = this.raumB!.texture; G.uWeg.value.set(0, 1 / this.raumA!.height); male(this.mGlatt!, this.raumA);
        this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (frisch) { this.alt.copy(this.vp); frisch = false; }
        // Verschlusszeit: gut ein Drittel Bild bei 60 Hz, unabhängig von der Bildrate.
        M.uniforms.uWisch.value = f.dt > 0 && f.dt < 0.1 ? Math.min(1, 0.42 / 60 / f.dt) * Math.min(1, f.speed * 1.6) : 0;
        // Scharf: vom Auto bis hinter die nächste Kurve. Im Cockpit (Schärfe ganz nah) nichts Nahes verwischen.
        const d = f.focus, F = M.uniforms.uFokus.value as THREE.Vector4;
        if (f.toy) F.set(d < 3 ? -2 : d * 0.1, d < 3 ? -1 : d * 0.42, d * 1.35 + 85, d * 1.9 + 360); else F.set(-2, -1, 1e8, 2e8);
        male(M, this.misch); this.alt.copy(this.vp);
      }
      const weich = menue > 0.01 || (s.voll && f.toy);
      if (weich) { this.mWeich.uniforms.uMenue.value = menue * 0.5; this.mWeich.uniforms.uMax.value = gr.y / 2 * (menue > 0.01 ? 0.013 : 0.0095); male(this.mWeich, this.weichZ); }
      this.mFertig.uniforms.uWeichAn.value = weich ? 1 : 0;
      male(this.mHell, this.runter[0]);
      const R = this.mRunter.uniforms, U = this.mRauf.uniforms;
      for (let i = 1; i < s.ebenen; i++) { const a = this.runter[i - 1]; R.tBild.value = a.texture; R.uPx.value.set(1 / a.width, 1 / a.height); male(this.mRunter, this.runter[i]); }
      for (let i = s.ebenen - 2; i >= 0; i--) { const a = i === s.ebenen - 2 ? this.runter[i + 1] : this.rauf[i + 1]; U.tBild.value = a.texture; U.tGross.value = this.runter[i].texture; U.uPx.value.set(0.5 / a.width, 0.5 / a.height); male(this.mRauf, this.rauf[i]); }
      male(this.mFertig, this.fertigZ);
      this.mFx.uniforms.tDiffuse.value = this.fertigZ.texture; male(this.mFx, null);
    }
    dispose(): void {
      this.szene.depthTexture?.dispose();
      for (const z of [this.szene, this.misch, this.raumA, this.raumB, this.weichZ, this.fertigZ, ...this.runter, ...this.rauf]) z?.dispose();
      for (const m of [this.mRaum, this.mGlatt, this.mMisch, this.mWeich, this.mHell, this.mRunter, this.mRauf, this.mFertig, this.mFx]) m?.dispose();
    }
  }

  const bauen = () => {
    kette?.dispose(); einfach?.dispose(); kette = null; einfach = null;
    if (q === 'niedrig') einfach = new Einfach(); else kette = new Kette(STUFEN[q]);
    (kette ?? einfach)!.groesse(); frisch = true;
  };
  bauen();
  return {
    setScene(id) { plan = lichtPlan(id); bild = plan.bild; r.toneMappingExposure = bild.belichtung; kette?.streckeNeu(); frisch = true; },
    setQuality(n) { if (n !== q) { q = n; bauen(); } },
    resize(w, h, ratio) {
      r.setPixelRatio(ratio); r.setSize(w, h, false); r.getDrawingBufferSize(gr); (kette ?? einfach)!.groesse(); frisch = true;
    },
    render(s, c, f) { r.info.reset(); if (kette) kette.render(s, c, f); else einfach!.render(s, c, f); r.setRenderTarget(null); },
    dispose() { kette?.dispose(); einfach?.dispose(); quad.dispose(); },
  };
}
