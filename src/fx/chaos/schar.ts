import * as THREE from 'three';

/** Viele gleiche Formen in einem Zeichenaufruf. Pro Bild leeren, hinzufügen, fertig. Zwei freie Vierer je Stück: `aWert` und `aMass`. */
export class Schar {
  readonly mesh: THREE.InstancedMesh; private n = 0; private max: number;
  private wert: THREE.InstancedBufferAttribute; private mass: THREE.InstancedBufferAttribute;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, max: number, reihe: number, name: string) {
    this.max = max; this.wert = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.mass = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    geo.setAttribute('aWert', this.wert); geo.setAttribute('aMass', this.mass);
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, max); m.count = 0; m.frustumCulled = false; m.renderOrder = reihe; m.name = name;
    for (const a of [m.instanceMatrix, this.wert, this.mass]) a.setUsage(THREE.DynamicDrawUsage);
  }
  leer(): void { this.n = 0; }
  add(m: THREE.Matrix4, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0): void {
    if (this.n >= this.max) return; const i = this.n++ * 4, W = this.wert.array, G = this.mass.array; m.toArray(this.mesh.instanceMatrix.array, i * 4);
    W[i] = a; W[i + 1] = b; W[i + 2] = c; W[i + 3] = d; G[i] = e; G[i + 1] = f; G[i + 2] = g; G[i + 3] = h;
  }
  fertig(): void {
    const n = this.mesh.count = this.n; if (!n) return; const { instanceMatrix: m } = this.mesh;
    m.clearUpdateRanges(); m.addUpdateRange(0, n * 16); m.needsUpdate = true;
    this.wert.clearUpdateRanges(); this.wert.addUpdateRange(0, n * 4); this.wert.needsUpdate = true; this.mass.clearUpdateRanges(); this.mass.addUpdateRange(0, n * 4); this.mass.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
