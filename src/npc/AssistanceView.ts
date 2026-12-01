import * as THREE from 'three';
import type { VoterAssistance } from '../election/assistance/VoterAssistance';

export interface MarkerGuidance {
  /** Metres within which markers show (null: always). */
  readonly helpMarkerRange: number | null;
  readonly helpMarkerScale: number;
}

const DEFAULT_MARKER_GUIDANCE: MarkerGuidance = { helpMarkerRange: null, helpMarkerScale: 1 };

export interface DynamicMarker {
  readonly id: string;
  readonly x: number;
  readonly z: number;
}

/**
 * Draws a small floating marker over each roster voter a procedural scenario has put in need of help (the voter
 * itself is drawn by `QueueView` like everyone else). Only reads `VoterAssistance`; no gameplay lives here.
 */
export class AssistanceView {
  readonly root = new THREE.Group();

  private readonly disposables: { dispose(): void }[] = [];
  private readonly activeMarkerMat = new THREE.MeshBasicMaterial({ color: 0x7ee787 });
  private readonly idleMarkerMat = new THREE.MeshBasicMaterial({ color: 0xffd60a });
  private readonly dynamicMarkers: THREE.Mesh[] = [];
  private markerGeo!: THREE.OctahedronGeometry;
  private elapsed = 0;

  /** How visible "someone needs help" markers are (from the difficulty profile; read every frame). */
  private markerGuidance: () => MarkerGuidance = () => DEFAULT_MARKER_GUIDANCE;

  setMarkerGuidance(get: () => MarkerGuidance): void {
    this.markerGuidance = get;
  }

  /** Whether the marker should show at this distance from the player. The person stays visible regardless. */
  private markerInRange(x: number, z: number, px: number, pz: number): boolean {
    const range = this.markerGuidance().helpMarkerRange;
    return range === null || Math.hypot(x - px, z - pz) <= range;
  }

  constructor(private readonly assistance: VoterAssistance) {
    this.root.name = 'AssistanceView';

    const markerGeo = new THREE.OctahedronGeometry(0.14);
    this.markerGeo = markerGeo;
    this.disposables.push(markerGeo, this.activeMarkerMat, this.idleMarkerMat);
  }

  /** Floating markers over scenario voters (they are drawn as ordinary voters; only the marker lives here). */
  private updateDynamic(targets: readonly DynamicMarker[], px: number, pz: number): void {
    const activeId = this.assistance.activeRequestId;
    const k = this.markerGuidance().helpMarkerScale;
    while (this.dynamicMarkers.length < targets.length) {
      const m = new THREE.Mesh(this.markerGeo, this.idleMarkerMat);
      m.scale.set(1, 1.5, 1);
      this.root.add(m);
      this.dynamicMarkers.push(m);
    }
    this.dynamicMarkers.forEach((m, i) => {
      const t = targets[i];
      m.visible = !!t && (activeId === t.id || this.markerInRange(t.x, t.z, px, pz));
      if (!t) return;
      m.scale.set(k, 1.5 * k, k);
      m.material = activeId === t.id ? this.activeMarkerMat : this.idleMarkerMat;
      m.position.set(t.x, 2.35 + Math.sin(this.elapsed * 2.4 + i) * 0.06, t.z);
      m.rotation.y = this.elapsed * 1.6;
    });
  }

  update(dt: number, playerX: number, playerZ: number, dynamic: readonly DynamicMarker[] = []): void {
    this.elapsed += dt;
    this.updateDynamic(dynamic, playerX, playerZ);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.dynamicMarkers.length = 0;
    this.root.clear();
  }
}
