import * as THREE from 'three';
import { type GameplayMarker, type MarkerType } from './markers';

/**
 * Color mapping distinguishing gameplay marker types in development mode.
 */
export const MARKER_TYPE_COLORS: Record<MarkerType, number> = {
  player_spawn: 0x00f5d4, // Cyan
  queue_start: 0xfee440, // Yellow
  queue_end: 0xfee440, // Yellow
  queue_slot: 0x00bbf9, // Soft Blue
  accreditation: 0x2ec4b6, // Teal Green
  ballot_collection: 0x52b788, // Green
  voting_booth: 0x38b000, // Emerald Green
  ballot_deposit: 0x007200, // Deep Green
  official: 0xff9f1c, // Amber / Orange
  security: 0x3a0ca3, // Indigo Blue
  civilian_spawn: 0xadb5bd, // Slate Silver
  incident_entry: 0xe63946, // Crimson Red
  flee_point: 0x7209b7, // Violet Purple
  arrival_zone: 0xff5d8f, // Pink
  information: 0xf8f9fa, // White
  route_point: 0xffb703, // Gold
};

/**
 * Development-only visualizer for gameplay markers.
 * Renders distinct colored ground rings, vertical locator pins, and facing pointers
 * to immediately reveal where every interaction, queue slot, official, and spawn point is.
 */
export class MarkerVisualizer {
  readonly root = new THREE.Group();

  private readonly disposables: { dispose(): void }[] = [];

  constructor(markers: readonly GameplayMarker[]) {
    this.root.name = 'MarkerVisualizer';
    this.build(markers);
  }

  get visible(): boolean {
    return this.root.visible;
  }

  set visible(val: boolean) {
    this.root.visible = val;
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.root.clear();
  }

  private build(markers: readonly GameplayMarker[]): void {
    // Reusable geometries
    const ringGeo = new THREE.RingGeometry(0.35, 0.45, 16);
    ringGeo.rotateX(-Math.PI / 2);

    const pinGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8);
    const headGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const pointerGeo = new THREE.ConeGeometry(0.1, 0.25, 6);
    pointerGeo.rotateX(Math.PI / 2);

    this.disposables.push(ringGeo, pinGeo, headGeo, pointerGeo);

    // Cache materials by color
    const materialCache = new Map<number, THREE.MeshBasicMaterial>();

    for (const marker of markers) {
      const color = MARKER_TYPE_COLORS[marker.type] ?? 0xffffff;

      let mat = materialCache.get(color);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        });
        materialCache.set(color, mat);
        this.disposables.push(mat);
      }

      const markerGroup = new THREE.Group();
      markerGroup.name = `Marker_${marker.id}`;
      markerGroup.position.set(marker.position.x, marker.position.y, marker.position.z);

      // Ground ring
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.y = 0.02;
      markerGroup.add(ring);

      // Vertical pin
      const pin = new THREE.Mesh(pinGeo, mat);
      pin.position.y = 0.45;
      const head = new THREE.Mesh(headGeo, mat);
      head.position.y = 0.9;
      markerGroup.add(pin, head);

      // Direction pointer if rotation is provided
      if (marker.rotation !== undefined) {
        const pointer = new THREE.Mesh(pointerGeo, mat);
        pointer.position.set(0, 0.03, 0.48);
        markerGroup.add(pointer);
        markerGroup.rotation.y = marker.rotation.yaw;
      }

      this.root.add(markerGroup);
    }
  }
}
