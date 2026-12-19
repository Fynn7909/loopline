import * as THREE from 'three';
import { DUNST, GLSL_HIMMEL, SONNE } from '../../../env/kueste/sonne.ts';
import type { LichtPlan } from '../typen.ts';

/**
 * Dunst in der Ferne für alle Materialien der Szene, auch für Autos. Nur Szenen mit `FogExp2` benutzen ihn, alles andere bleibt, wie es war.
 * Gemischt wird vor der Filmkurve (wichtig für die Stufe „niedrig“) und in Himmelsfarbe je nach Blickrichtung.
 */
function dunstEinbauen(): void {
  const C = THREE.ShaderChunk as Record<string, string>; if (C.fog_pars_fragment.includes('kMenge')) return;
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n#ifdef FOG_EXP2\nvarying vec3 vFogP;\n#endif');
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n#ifdef FOG_EXP2\nvFogP = mvPosition.xyz;\n#endif');
  C.fog_pars_fragment += `\n#if defined( USE_FOG ) && defined( FOG_EXP2 )\nvarying vec3 vFogP;\n${GLSL_HIMMEL}\n#endif\n`;
  C.fog_fragment = `#if defined( USE_FOG ) && ! defined( FOG_EXP2 )\n${C.fog_fragment}\n#endif`;
  C.tonemapping_fragment = `#if defined( USE_FOG ) && defined( FOG_EXP2 )
{ vec3 kw = ( vec4( vFogP, 0.0 ) * viewMatrix ).xyz; float kt = length( kw ); kw /= max( kt, 1e-4 ); gl_FragColor.rgb = mix( gl_FragColor.rgb, kDunst( kw ), kMenge( fogDensity, cameraPosition.y, cameraPosition.y + kw.y * kt, kt ) ); }
#endif\n${C.tonemapping_fragment}`;
}
dunstEinbauen();

/** Später Abend am Meer: tiefe, warme Sonne über dem Wasser, kühler Himmel als Gegenlicht, im Tunnel Lampenlicht (src/env/kueste/tunnel). */
export const kuestenring: LichtPlan = {
  bereich: { min: [-290, -2, -390], max: [490, 98, 430] }, raum: null,
  hintergrund: [0.7, 0.55, 0.5],
  sonne: { richtung: SONNE, farbe: [10.5, 6.5, 3.5] }, fenster: [],
  himmel: [0, 0, 0], abglanz: [0.22, 0.14, 0.08], lampen: [], lampenfarbe: [0, 0, 0],
  umgebung: { staerke: 1.0, nischen: 0.88, mitte: [60, 46, 60], waende: [0.75, 0.62, 0.6], boden: [0.13, 0.13, 0.09], decke: [0.2, 0.3, 0.5], draussen: [1, 1, 1], echt: true },
  bild: { belichtung: 1.0, leuchten: 0.06, schwelle: 1.9, vignette: 0.2, saettigung: 1.05, kontrast: 1.05, schatten: [0.97, 0.995, 1.05], lichter: [1.015, 1.0, 0.975] },
  dunst: 0, staub: 0,
  extra(gruppe) { const szene = gruppe.parent as THREE.Scene, f = new THREE.FogExp2(0xffffff, DUNST); szene.fog = f; return { update() {}, dispose() { if (szene.fog === f) szene.fog = null; } }; },
};
