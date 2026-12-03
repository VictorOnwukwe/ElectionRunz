import * as THREE from 'three';
import type { Civilian } from './Civilian';
import type { QueueSystem } from '../election/queue/QueueSystem';
import type { PollingPopulationDirector } from './PollingPopulationDirector';

const SHIRTS = [0xc9a227, 0x7a5c99, 0xb5533c, 0x3f7d7a, 0xd9d4c5, 0x6b8e4e];
const SKINS = [0x5a3a28, 0x7a4e35, 0x3f2a1e, 0x8a5a40];
const PANTS = [0x2b2f3a, 0x3d3a34, 0x1f2d3d];

/** Small deterministic hash so idle variation differs per civilian but never changes between runs. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Stable appearance key for a civilian, from its id (`civ_07` -> 6), never from its position in the crowd list.
 * A person who leaves and returns is removed from that list and re-added elsewhere, so index-based outfits made a
 * returning witness come back in different clothes. Non-numeric ids fall back to a string hash.
 */
export function appearanceIndex(civilianId: string): number {
  const m = /(\d+)$/.exec(civilianId);
  if (m) return Math.max(0, Number(m[1]) - 1);
  let h = 0;
  for (let i = 0; i < civilianId.length; i++) h = (h * 31 + civilianId.charCodeAt(i)) >>> 0;
  return h;
}

interface Figure {
  civilian: Civilian;
  readonly root: THREE.Group;
  readonly body: THREE.Group;
  readonly ballotMesh: THREE.Mesh;
  readonly caneMesh: THREE.Mesh;
  readonly phoneMesh: THREE.Mesh;
  readonly phase: number;
  readonly swayAmount: number;
  /** Visual-only reaction (Prompt 43): the person turns away from the player until this time. */
  reactUntil?: number;
}

/** How long a guarded person keeps their shoulder turned. */
const REACTION_SECONDS = 4;
/** How far they turn away (radians). */
const REACTION_TURN = Math.PI * 0.6;

/**
 * Draws the queue and ambient civilians: a blockout figure per civilian, and a ground ring showing
 * the player where their slot is. It only reads `QueueSystem` and `PollingPopulationDirector`;
 * it never decides gameplay logic. Geometries and materials are shared.
 */
export class QueueView {
  readonly root = new THREE.Group();

  private readonly figures: Figure[] = [];
  private readonly figuresByCivilianId = new Map<string, Figure>();
  private readonly ring: THREE.Mesh;
  private readonly disposables: { dispose(): void }[] = [];
  private readonly torsoGeo: THREE.BoxGeometry;
  private readonly legGeo: THREE.BoxGeometry;
  private readonly headGeo: THREE.SphereGeometry;
  private readonly ballotGeo: THREE.BoxGeometry;
  private readonly ballotMat: THREE.MeshStandardMaterial;
  private readonly caneGeo: THREE.CylinderGeometry;
  private readonly caneMat: THREE.MeshStandardMaterial;
  private readonly phoneGeo: THREE.BoxGeometry;
  private readonly phoneMat: THREE.MeshStandardMaterial;
  private readonly shirtMats: THREE.MeshStandardMaterial[] = [];
  private readonly pantsMats: THREE.MeshStandardMaterial[] = [];
  private readonly skinMats: THREE.MeshStandardMaterial[] = [];
  private elapsed = 0;
  /** How much people standing still fidget (1 = baseline). Set from the crowd's mood; read every frame. */
  private fidget: () => number = () => 1;
  /** The fidget level people have eased to (changes gradually, so a change of mood never makes anyone jump). */
  private fidgetNow = 1;
  private swayClock = 0;

  constructor(
    private readonly queue: QueueSystem,
    private readonly director?: PollingPopulationDirector,
  ) {
    this.root.name = 'QueueView';

    this.torsoGeo = new THREE.BoxGeometry(0.5, 0.6, 0.28);
    this.legGeo = new THREE.BoxGeometry(0.2, 0.8, 0.22);
    this.headGeo = new THREE.SphereGeometry(0.16, 12, 10);
    this.ballotGeo = new THREE.BoxGeometry(0.12, 0.16, 0.005);
    this.ballotMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.4 });
    this.caneGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6);
    this.caneMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9 });
    this.phoneGeo = new THREE.BoxGeometry(0.07, 0.13, 0.015);
    this.phoneMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.3 });
    this.disposables.push(
      this.torsoGeo, this.legGeo, this.headGeo, this.ballotGeo, this.ballotMat,
      this.caneGeo, this.caneMat, this.phoneGeo, this.phoneMat,
    );

    for (const color of SHIRTS) {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
      this.shirtMats.push(mat);
      this.disposables.push(mat);
    }
    for (const color of PANTS) {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
      this.pantsMats.push(mat);
      this.disposables.push(mat);
    }
    for (const color of SKINS) {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
      this.skinMats.push(mat);
      this.disposables.push(mat);
    }

    const initialCivilians = this.director ? this.director.civilians : this.queue.civilians;
    for (const civilian of initialCivilians) this.ensureFigure(civilian);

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

  setFidget(get: () => number): void {
    this.fidget = get;
  }

  /**
   * Visual only: the person turns their shoulder away for a few seconds (a guarded reaction). Changes no state:
   * position, yaw, routine and queue place stay with the population owner. Unknown ids are ignored.
   */
  react(civilianId: string, seconds = REACTION_SECONDS): void {
    const f = this.figuresByCivilianId.get(civilianId);
    if (f) f.reactUntil = this.elapsed + seconds;
  }

  update(dt: number): void {
    if (dt > 0) {
      this.elapsed += dt;
      const target = Math.max(0, this.fidget());
      this.fidgetNow += (target - this.fidgetNow) * Math.min(1, dt * 1.5);
      // A restless crowd shifts about more, and a little faster.
      this.swayClock += dt * (1 + (this.fidgetNow - 1) * 0.5);
    }
    this.sync();
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.figures.length = 0;
    this.figuresByCivilianId.clear();
    this.root.clear();
  }

  private ensureFigure(civilian: Civilian): Figure {
    const existing = this.figuresByCivilianId.get(civilian.id);
    if (existing) {
      existing.civilian = civilian;
      return existing;
    }
    // Outfit and idle motion follow the person, so they look the same after leaving and coming back.
    const index = appearanceIndex(civilian.id);

    const shirt = this.shirtMats[index % this.shirtMats.length]!;
    const pants = this.pantsMats[index % this.pantsMats.length]!;
    const skin = this.skinMats[index % this.skinMats.length]!;

    const body = new THREE.Group();
    const torso = new THREE.Mesh(this.torsoGeo, shirt);
    torso.position.y = 1.2;
    const legs = new THREE.Mesh(this.legGeo, pants);
    legs.position.y = 0.4;
    const head = new THREE.Mesh(this.headGeo, skin);
    head.position.y = 1.72;

    const ballot = new THREE.Mesh(this.ballotGeo, this.ballotMat);
    ballot.position.set(0.18, 1.05, 0.18);
    ballot.rotation.set(0.2, 0, -0.15);
    ballot.visible = false;

    const cane = new THREE.Mesh(this.caneGeo, this.caneMat);
    cane.position.set(0.34, 0.42, 0.12);
    cane.visible = false;
    const phone = new THREE.Mesh(this.phoneGeo, this.phoneMat);
    phone.position.set(-0.22, 1.25, 0.2);
    phone.rotation.set(-0.3, 0, 0.1);
    phone.visible = false;

    for (const m of [torso, legs, head, ballot, cane]) m.castShadow = true;
    body.add(torso, legs, head, ballot, cane, phone);

    const root = new THREE.Group();
    root.name = `Civilian_${civilian.id}`;
    root.add(body);
    this.root.add(root);

    const figure: Figure = {
      civilian,
      root,
      body,
      ballotMesh: ballot,
      caneMesh: cane,
      phoneMesh: phone,
      phase: hash01(index + 1) * Math.PI * 2,
      swayAmount: 0.025 + hash01(index + 21) * 0.03,
    };

    this.figures.push(figure);
    this.figuresByCivilianId.set(civilian.id, figure);
    return figure;
  }

  private sync(): void {
    const t = this.elapsed;
    const fidget = this.fidgetNow;
    const sway = this.swayClock;
    const civilians = this.director ? this.director.civilians : this.queue.civilians;

    for (const c of civilians) this.ensureFigure(c);

    for (let i = this.figures.length - 1; i >= 0; i--) {
      const f = this.figures[i]!;
      if (this.queue.getCivilian(f.civilian.id) !== f.civilian) {
        this.root.remove(f.root);
        this.figures.splice(i, 1);
        this.figuresByCivilianId.delete(f.civilian.id);
        continue;
      }
      const c = f.civilian;
      f.root.visible = c.state !== 'departed';
      if (!f.root.visible) continue;

      f.ballotMesh.visible = c.hasBallot;
      f.caneMesh.visible = c.carrying === 'cane';
      f.phoneMesh.visible = c.carrying === 'phone';
      f.root.position.set(c.x, 0, c.z);
      if (c.isMoving) {
        // Walking: a quick little bob.
        f.body.position.y = Math.abs(Math.sin(t * 7 + f.phase)) * 0.05;
        f.body.rotation.set(0, 0, Math.sin(t * 7 + f.phase) * 0.03);
        f.root.rotation.y = c.yaw;
        // Walking off ends the shoulder-turn: they face where they are going.
        f.reactUntil = undefined;
      } else {
        // Standing: a slow weight shift and a tiny turn of the shoulders.
        f.body.position.y = 0;
        f.body.rotation.set(
          0,
          Math.sin(sway * 0.5 + f.phase) * f.swayAmount * 2 * fidget,
          Math.sin(sway * 0.7 + f.phase) * f.swayAmount * fidget,
        );
        f.root.rotation.y = c.yaw;
        if (f.reactUntil !== undefined) {
          const left = f.reactUntil - t;
          if (left <= 0) f.reactUntil = undefined;
          else {
            // Ease in over the first half second and back out over the last one; a slight lean back.
            const k = Math.min(1, (REACTION_SECONDS - left) / 0.5, left / 1);
            f.root.rotation.y = c.yaw + REACTION_TURN * k;
            f.body.rotation.x = -0.08 * k;
          }
        }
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
