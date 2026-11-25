import * as THREE from 'three';
import type { Civilian } from './Civilian';
import type { QueueSystem } from '../election/queue/QueueSystem';

const SHIRTS = [0xc9a227, 0x7a5c99, 0xb5533c, 0x3f7d7a, 0xd9d4c5, 0x6b8e4e];
const SKINS = [0x5a3a28, 0x7a4e35, 0x3f2a1e, 0x8a5a40];
const PANTS = [0x2b2f3a, 0x3d3a34, 0x1f2d3d];

/** Small deterministic hash so idle variation differs per civilian but never changes between runs. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface Figure {
  readonly civilian: Civilian;
  readonly root: THREE.Group;
  readonly body: THREE.Group;
  readonly ballotMesh: THREE.Mesh;
  readonly phase: number;
  /** Fixed sideways offset (metres) so the line is not perfectly ruler-straight. */
  readonly lateral: number;
  readonly swayAmount: number;
}

/**
 * Draws the queue: a blockout figure per civilian, and a ground ring showing
 * the player where their slot is. It only reads `QueueSystem`; it never decides
 * anything. Idle variation (sway, weight shift, a small bob while walking) is
 * visual only and derived from a per-civilian hash, so it is the same every run.
 */
export class QueueView {
  readonly root = new THREE.Group();

  private readonly figures: Figure[] = [];
  private readonly ring: THREE.Mesh;
  private readonly disposables: { dispose(): void }[] = [];
  private elapsed = 0;

  constructor(private readonly queue: QueueSystem) {
    this.root.name = 'QueueView';

    const torsoGeo = new THREE.BoxGeometry(0.5, 0.6, 0.28);
    const legGeo = new THREE.BoxGeometry(0.2, 0.8, 0.22);
    const headGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const ballotGeo = new THREE.BoxGeometry(0.12, 0.16, 0.005);
    const ballotMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.4 });
    this.disposables.push(torsoGeo, legGeo, headGeo, ballotGeo, ballotMat);

    queue.civilians.forEach((civilian, index) => {
      const shirt = new THREE.MeshStandardMaterial({ color: SHIRTS[index % SHIRTS.length], roughness: 0.7 });
      const pants = new THREE.MeshStandardMaterial({ color: PANTS[index % PANTS.length], roughness: 0.8 });
      const skin = new THREE.MeshStandardMaterial({ color: SKINS[index % SKINS.length], roughness: 0.7 });
      this.disposables.push(shirt, pants, skin);

      const body = new THREE.Group();
      const torso = new THREE.Mesh(torsoGeo, shirt);
      torso.position.y = 1.2;
      const legs = new THREE.Mesh(legGeo, pants);
      legs.position.y = 0.4;
      const head = new THREE.Mesh(headGeo, skin);
      head.position.y = 1.72;

      const ballot = new THREE.Mesh(ballotGeo, ballotMat);
      ballot.position.set(0.18, 1.05, 0.18);
      ballot.rotation.set(0.2, 0, -0.15);
      ballot.visible = false;

      for (const m of [torso, legs, head, ballot]) m.castShadow = true;
      body.add(torso, legs, head, ballot);

      const root = new THREE.Group();
      root.name = `Civilian_${civilian.id}`;
      root.add(body);
      this.root.add(root);

      this.figures.push({
        civilian,
        root,
        body,
        ballotMesh: ballot,
        phase: hash01(index + 1) * Math.PI * 2,
        lateral: (hash01(index + 11) - 0.5) * 0.16,
        swayAmount: 0.025 + hash01(index + 21) * 0.03,
      });
    });

    const ringGeo = new THREE.RingGeometry(0.42, 0.55, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3ddc84,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(ringGeo, ringMat);
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.name = 'PlayerSlotRing';
    this.ring.visible = false;
    this.root.add(this.ring);

    this.sync();
  }

  update(dt: number): void {
    if (dt > 0) this.elapsed += dt;
    this.sync();
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.figures.length = 0;
    this.root.clear();
  }

  private sync(): void {
    const t = this.elapsed;
    for (const f of this.figures) {
      const c = f.civilian;
      f.root.visible = c.state !== 'departed';
      f.ballotMesh.visible = c.hasBallot;
      f.root.position.set(c.x + (c.state === 'queued' ? f.lateral : 0), 0, c.z);
      if (c.isMoving) {
        // Walking: a quick little bob.
        f.body.position.y = Math.abs(Math.sin(t * 7 + f.phase)) * 0.05;
        f.body.rotation.set(0, 0, Math.sin(t * 7 + f.phase) * 0.03);
        f.root.rotation.y = c.yaw;
      } else {
        // Standing: a slow weight shift and a tiny turn of the shoulders.
        f.body.position.y = 0;
        f.body.rotation.set(0, Math.sin(t * 0.5 + f.phase) * f.swayAmount * 2, Math.sin(t * 0.7 + f.phase) * f.swayAmount);
        f.root.rotation.y = c.yaw;
      }
    }

    const slot = this.queue.playerSlotPose();
    this.ring.visible = slot !== null;
    if (slot) {
      this.ring.position.set(slot.x, 0.03, slot.z);
      const pulse = 1 + Math.sin(t * 3) * 0.06;
      this.ring.scale.set(pulse, 1, pulse);
    }
  }
}
