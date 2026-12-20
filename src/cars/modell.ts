import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CarFrame, CarModel, Quality } from '../contracts.ts';
import { anzeige, schirm, type Stil } from './anzeige.ts';
import { glasMaterial, kegelMaterial, kontrastFarbe, lackFarbe, lackMaterial, lampen, merkeBildhoehe, schmuck, spiegelMaterial, teileMaterial, type Blick, type SpiegelWerte } from './material.ts';

type Stufe = 'hoch' | 'mittel' | 'niedrig';
/** Steht als `extras` in der GLB: Achsen [x, y, z, Größe, Breite] der rechten Seite, Augpunkt, Lenkradmitte, Anzeigen (Werte für schirm()). */
interface Angaben { auge: number[]; lenkrad: number[]; raeder: number[][]; schirme: Parameters<typeof schirm>[]; anzeige?: Stil;
  /** Formel: Anzeige sitzt im Lenkrad, kein Dach (Spiegel ohne Heckscheibe), schmaler Lichtkegel. */
  schirmAmLenkrad?: boolean; offen?: boolean; kegelBreite?: number }
interface Vorlage { geo: Record<string, THREE.BufferGeometry>; an: Angaben; schirme: THREE.BufferGeometry; fenster: number }

/** Geteilt von allen Autos, wird nie freigegeben. */
const geladen = new Map<string, Promise<Vorlage>>();
let geteilt: { fest: THREE.MeshStandardMaterial; glas: THREE.MeshStandardMaterial; kegel: THREE.ShaderMaterial; kegelGeo: THREE.BufferGeometry; spiegel: THREE.MeshStandardMaterial; sw: SpiegelWerte } | null = null;
/** Es gibt nur ein Cockpit zur Zeit, also auch nur ein Spiegelmaterial. */
const sw: SpiegelWerte = { auge: { value: new THREE.Vector3() }, weg: { value: 0 }, bogen: { value: 0 }, fenster: { value: 1.17 }, offen: { value: 0 } };
const gemeinsam = () => geteilt ??= { sw, spiegel: spiegelMaterial(sw), fest: teileMaterial(), glas: glasMaterial(), kegel: kegelMaterial(), kegelGeo: new THREE.PlaneGeometry(11, 8, 1, 1).rotateX(-Math.PI / 2).translate(7.5, 0.035, 0) };

function vorlage(datei: string, stufe: Stufe): Promise<Vorlage> {
  const key = `${datei}_${stufe}`; let p = geladen.get(key);
  if (!p) {
    p = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}models/cars/${key}.glb`).then(g => {
      const geo: Record<string, THREE.BufferGeometry> = {};
      g.scene.traverse(o => { if (o instanceof THREE.Mesh) { geo[o.name] = o.geometry; (o.material as THREE.Material).dispose(); } });
      const an = g.scene.userData as Angaben, p = geo.spiegel.attributes.position, n = geo.spiegel.attributes.normal, mitte = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) mitte.add(V.fromBufferAttribute(p, i)); mitte.divideScalar(p.count);
      const strahl = mitte.clone().sub(V.fromArray(an.auge)).reflect(V.fromBufferAttribute(n, 0).normalize());
      return { geo, an, schirme: mergeGeometries(an.schirme.map(a => schirm(...a))), fenster: mitte.y - strahl.y / strahl.x * 1.3 };
    });
    p.catch(() => geladen.delete(key)); geladen.set(key, p);
  }
  return p;
}

const Q = new THREE.Quaternion(), QL = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4(), O = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), UM = new THREE.Quaternion().setFromAxisAngle(O, Math.PI);
const weich = (k: number, dt: number) => 1 - Math.exp(-k * dt);

export async function bauAuto(datei: string, farbe: string, quality: Quality): Promise<CarModel> {
  const stufe: Stufe = quality === 'ultra' ? 'hoch' : quality, { geo, an, schirme, fenster } = await vorlage(datei, stufe), g = gemeinsam(), einfach = stufe === 'niedrig';
  const root = new THREE.Group(), bau = new THREE.Group(), licht = lampen(), blick: Blick = { innen: { value: 0 }, auge: { value: new THREE.Vector3().fromArray(an.auge) } }, kontrast = geo.lack.attributes._dekor ? new THREE.Color() : undefined, deko = schmuck(), lack = lackMaterial(farbe, einfach, blick, kontrast, deko), teile = teileMaterial(licht, lack.color, kontrast), tafel = anzeige(an.anzeige); root.add(bau); root.name = datei;
  const netz = (name: string, m: THREE.Material, schatten: boolean, wohin: THREE.Object3D = bau) => { const o = new THREE.Mesh(geo[name], m); o.name = name; o.castShadow = schatten; o.receiveShadow = m !== g.glas; wohin.add(o); return o; };
  netz('lack', lack, true).onBeforeRender = merkeBildhoehe; netz('teile', teile, true).onBeforeRender = merkeBildhoehe; netz('innen', g.fest, false);
  const fahrer = netz('fahrer', g.fest, !einfach), glas = netz('glas', g.glas, false); glas.renderOrder = 2;
  const [lx, ly, lz] = an.lenkrad, saeule = new THREE.Group(); saeule.position.set(lx, ly, lz); saeule.rotation.z = -0.35; bau.add(saeule); const lenk = netz('lenkrad', g.fest, false, saeule);
  const bild = new THREE.Mesh(schirme, tafel.mat); (an.schirmAmLenkrad ? lenk : bau).add(bild); const nurCockpit = [bild, netz('cockpit', g.fest, false), netz('spiegel', g.spiegel, false)], nurAussen = [fahrer, glas]; for (const o of nurCockpit) o.visible = false;
  const kegel = new THREE.Mesh(g.kegelGeo, g.kegel); kegel.visible = false; kegel.renderOrder = 1; kegel.scale.z = an.kegelBreite ?? 1; root.add(kegel);

  // Vier Räder in einem Zeichenaufruf, Sättel ebenso. Reihenfolge: vorn rechts, vorn links, hinten rechts, hinten links.
  const felge = teileMaterial(undefined, lack.color, undefined, deko);
  const rad = new THREE.InstancedMesh(geo.rad, felge, 4), sattel = new THREE.InstancedMesh(geo.sattel, g.fest, 4); rad.castShadow = true; rad.receiveShadow = sattel.receiveShadow = true; root.add(rad, sattel);
  const winkel = [0, 0]; let lenkung = 0, nick = 0, bremse = 0;
  const stelle = () => {
    an.raeder.forEach(([x, y, z, k, b], a) => {
      for (const s of [0, 1]) {
        const i = a * 2 + s; V.set(x, y, s ? -z : z); S.set(k, k, b); QL.setFromAxisAngle(O, a ? 0 : -lenkung);
        Q.copy(QL).multiply(UMZ.setFromAxisAngle(Z, -winkel[a])); if (s) Q.multiply(UM); rad.setMatrixAt(i, M.compose(V, Q, S));
        // Sattel: vorn hinter der Achse, hinten davor; links gespiegelt gedreht
        Q.copy(QL).multiply(UMZ.setFromAxisAngle(Z, (a ? 0.35 : Math.PI - 0.35))); if (s) Q.copy(QL).multiply(UMZ.setFromAxisAngle(Z, a ? 0.35 : Math.PI - 0.35)).multiply(SP); sattel.setMatrixAt(i, M.compose(V, Q, S));
      }
    });
    rad.instanceMatrix.needsUpdate = sattel.instanceMatrix.needsUpdate = true;
  };
  const streiche = () => { lackFarbe(lack, farbe, deko.lack.value); if (kontrast) kontrastFarbe(kontrast, farbe); kontrastFarbe(deko.farbe.value, `#${lack.color.getHexString()}`); }; streiche();
  stelle(); rad.computeBoundingSphere(); sattel.computeBoundingSphere();

  return {
    root, eye: new THREE.Vector3().fromArray(an.auge),
    setColor(hex) { farbe = hex; streiche(); },
    setDeko(d) { deko.lack.value = d.lack; deko.felge.value = d.felge; deko.aufkleber.value = d.aufkleber; streiche(); },
    update(f: CarFrame) {
      const dt = Math.min(f.dt, 0.1); lenkung += (THREE.MathUtils.clamp(f.steer, -0.6, 0.6) - lenkung) * weich(14, f.dt);
      an.raeder.forEach(([, y], a) => { winkel[a] = (winkel[a] + f.roll / y) % (Math.PI * 2); }); stelle();
      lenk.rotation.x = lenkung * 3.2;
      // Aufbau nickt beim Bremsen und Anfahren ein wenig; im Cockpit nicht, dort säße sonst das Auge falsch.
      const will = f.cockpit ? 0 : THREE.MathUtils.clamp((f.throttle * (f.speed < 45 ? 0.5 : 0.2) - f.brake) * 0.011, -0.011, 0.008) * Math.min(1, f.speed / 8); nick += (will - nick) * weich(7, dt); bau.rotation.z = f.cockpit ? 0 : nick;
      bremse += ((f.brake > 0.05 ? 1 : 0) - bremse) * weich(40, f.dt);
      licht.kopf.value = f.headlights ? 9 : 0.25; licht.tag.value = f.headlights ? 4 : 2.2; licht.heck.value = (f.headlights ? 1.6 : 0.7) + bremse * 2.6; kegel.visible = f.headlights;
      for (const o of nurAussen) o.visible = !f.cockpit; for (const o of nurCockpit) o.visible = f.cockpit;
      blick.innen.value = f.cockpit ? 1 : 0;
      if (f.cockpit) {
        tafel.zeichne(f.speed, f.throttle, f.brake);
        sw.auge.value.fromArray(an.auge); sw.fenster.value = fenster; sw.offen.value = an.offen ? 1 : 0; sw.weg.value = (sw.weg.value + f.roll) % 1800; sw.bogen.value += (THREE.MathUtils.clamp(lenkung * 0.14, -0.03, 0.03) - sw.bogen.value) * weich(4, dt);
      }
    },
    dispose() { root.removeFromParent(); lack.dispose(); teile.dispose(); felge.dispose(); rad.dispose(); sattel.dispose(); },
  };
}
const UMZ = new THREE.Quaternion(), SP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
