import * as THREE from 'three';
import type { ObservationMarker } from './observationTypes';

const POOL = 3;

/**
 * Draws the few observation markers the system hands over: a thin ground ring with a small floating
 * diamond. Deliberately unlike the green/yellow help octahedron, quiet in size, and fading in and out
 * with the marker's strength. Reads markers only; owns no gameplay.
 */
export class ObservationView {
  readonly root = new THREE.Group();
  private readonly items: { group: THREE.Group; ring: THREE.Mesh; gem: THREE.Mesh }[] = [];
  private readonly ringGeo = new THREE.RingGeometry(0.55, 0.65, 28);
  private readonly gemGeo = new THREE.OctahedronGeometry(0.1);
  private readonly mats: THREE.MeshBasicMaterial[] = [];
  private elapsed = 0;

  constructor() {
    this.root.name = 'ObservationView';
    this.ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < POOL; i++) {
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x9ec5ff, transparent: true, opacity: 0, depthWrite: false });
      const gemMat = new THREE.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0, depthWrite: false });
      this.mats.push(ringMat, gemMat);
      const ring = new THREE.Mesh(this.ringGeo, ringMat);
      ring.position.y = 0.05;
      const gem = new THREE.Mesh(this.gemGeo, gemMat);
      gem.scale.y = 1.6;
      const group = new THREE.Group();
      group.add(ring, gem);
      group.visible = false;
      this.root.add(group);
      this.items.push({ group, ring, gem });
    }
  }

  update(dt: number, markers: readonly ObservationMarker[]): void {
    this.elapsed += dt;
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i]!;
      const m = markers[i];
      if (!m) {
        item.group.visible = false;
        continue;
      }
      item.group.visible = true;
      item.group.position.set(m.x, 0, m.z);
      const s = 0.8 + 0.2 * m.strength;
      item.ring.scale.set(s, 1, s);
      item.gem.position.y = 1.9 + Math.sin(this.elapsed * 1.6 + i) * 0.06;
      item.gem.rotation.y = this.elapsed * 0.8;
      (item.ring.material as THREE.MeshBasicMaterial).opacity = 0.5 * m.strength;
      (item.gem.material as THREE.MeshBasicMaterial).opacity = 0.85 * m.strength;
    }
  }

  dispose(): void {
    this.ringGeo.dispose();
    this.gemGeo.dispose();
    for (const m of this.mats) m.dispose();
    this.root.removeFromParent();
  }
}
