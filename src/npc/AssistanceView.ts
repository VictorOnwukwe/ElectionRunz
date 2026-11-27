import * as THREE from 'three';
import { ASSISTANCE_REQUESTS, type AssistanceRequestDef, type AssistanceRequestId } from '../election/assistance/assistanceRequests';
import type { VoterAssistance } from '../election/assistance/VoterAssistance';

interface Figure {
  readonly def: AssistanceRequestDef;
  readonly root: THREE.Group;
  readonly marker: THREE.Mesh;
  yaw: number;
}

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

const OUTFITS: Record<AssistanceRequestId, { shirt: number; skin: number; pants: number; scale: number; cane: boolean }> = {
  lost_voter_queue: { shirt: 0x3a6ea5, skin: 0x7a4e35, pants: 0x2b2f3a, scale: 1, cane: false },
  first_time_voter_steps: { shirt: 0xd98e3f, skin: 0x5a3a28, pants: 0x1f2d3d, scale: 0.97, cane: false },
  elderly_voter_waiting: { shirt: 0xd9d4c5, skin: 0x3f2a1e, pants: 0x3d3a34, scale: 0.92, cane: true },
};

/**
 * Draws the people who may ask the player for help: a blockout figure each (shared geometry),
 * a small floating marker while they still need help, and a gentle turn toward the player when
 * the player is near. Only reads `VoterAssistance`; no gameplay lives here.
 */
export class AssistanceView {
  readonly root = new THREE.Group();

  private readonly figures: Figure[] = [];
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

    const torsoGeo = new THREE.BoxGeometry(0.5, 0.6, 0.28);
    const legGeo = new THREE.BoxGeometry(0.2, 0.8, 0.22);
    const headGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const caneGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6);
    const markerGeo = new THREE.OctahedronGeometry(0.14);
    this.markerGeo = markerGeo;
    this.disposables.push(torsoGeo, legGeo, headGeo, caneGeo, markerGeo, this.activeMarkerMat, this.idleMarkerMat);

    for (const def of ASSISTANCE_REQUESTS) {
      const outfit = OUTFITS[def.id];
      const shirt = new THREE.MeshStandardMaterial({ color: outfit.shirt, roughness: 0.7 });
      const skin = new THREE.MeshStandardMaterial({ color: outfit.skin, roughness: 0.7 });
      const pants = new THREE.MeshStandardMaterial({ color: outfit.pants, roughness: 0.8 });
      const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9 });
      this.disposables.push(shirt, skin, pants, wood);

      const root = new THREE.Group();
      root.name = `assist_${def.id}`;
      root.position.set(def.x, 0, def.z);
      root.rotation.y = def.yaw;
      const body = new THREE.Group();
      body.scale.setScalar(outfit.scale);
      const legs = new THREE.Mesh(legGeo, pants);
      legs.position.y = 0.4;
      legs.scale.set(2.1, 1, 1); // one block reads as two legs at this size
      const torso = new THREE.Mesh(torsoGeo, shirt);
      torso.position.y = 1.1;
      const head = new THREE.Mesh(headGeo, skin);
      head.position.y = 1.58;
      body.add(legs, torso, head);
      if (outfit.cane) {
        const cane = new THREE.Mesh(caneGeo, wood);
        cane.position.set(0.34, 0.42, 0.12);
        body.add(cane);
      }
      for (const m of body.children) m.castShadow = true;
      root.add(body);

      const marker = new THREE.Mesh(markerGeo, this.idleMarkerMat);
      marker.position.y = 2.15;
      marker.scale.set(1, 1.5, 1);
      root.add(marker);

      this.root.add(root);
      this.figures.push({ def, root, marker, yaw: def.yaw });
    }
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
    const k = this.markerGuidance().helpMarkerScale;
    const activeId = this.assistance.activeRequestId;
    for (const f of this.figures) {
      const status = this.assistance.statusOf(f.def.id);
      f.marker.visible = status !== 'helped' && (status === 'active' || this.markerInRange(f.def.x, f.def.z, playerX, playerZ));
      f.marker.scale.set(k, 1.5 * k, k);
      f.marker.material = status === 'active' ? this.activeMarkerMat : this.idleMarkerMat;
      f.marker.position.y = 2.15 + Math.sin(this.elapsed * 2.4 + f.def.x) * 0.06;
      f.marker.rotation.y = this.elapsed * 1.6;

      // Turn toward the player when they are close (or being talked to); otherwise settle back.
      const dx = playerX - f.def.x;
      const dz = playerZ - f.def.z;
      const near = Math.hypot(dx, dz) < 6 || activeId === f.def.id;
      const target = near ? Math.atan2(dx, dz) : f.def.yaw;
      let diff = target - f.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      f.yaw += diff * Math.min(1, dt * 4);
      f.root.rotation.y = f.yaw;
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.figures.length = 0;
    this.dynamicMarkers.length = 0;
    this.root.clear();
  }
}
