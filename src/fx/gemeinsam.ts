import * as THREE from 'three';
/** Lage der Autos jetzt und im Bild davor; die Bewegungsunschärfe hält damit jedes Auto für sich scharf. */
export const bewegung = {
  innen: [0, 1, 2, 3].map(() => new THREE.Matrix4()),
  vorher: [0, 1, 2, 3].map(() => new THREE.Matrix4()),
  an: [0, 0, 0, 0],
};
/** Helligkeit, mit der Rauch und Staub beleuchtet werden; setzt die Beleuchtung je nach Strecke. */
export const luft = { grund: new THREE.Color(0.5, 0.5, 0.5), sonne: new THREE.Color(1, 1, 1) };
/** Eigener Zufall, damit Wiederholungen gleich aussehen. */
let saat = 12345;
export const zufall = (a = 0, b = 1): number => { saat = (saat * 16807) % 2147483647; return a + (b - a) * (saat / 2147483647); };
