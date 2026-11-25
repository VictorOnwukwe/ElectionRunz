import { PLAYER_RADIUS } from '../world/collision';
import * as THREE from 'three';
import type { QueueSystem } from '../election/queue/QueueSystem';
import type { CollisionWorld } from '../world/collision';

const MAX_PEOPLE = 48;
const MAX_ROUTE_SEGMENTS = 400;

/**
 * Development-only. Draws what the pedestrian movement rules see:
 * - colliders: every wall/obstacle box, plus a ring for each person's body radius
 *   (green normally, red while that person is held up by someone/something; yellow for the player);
 * - routes: a line from each walking person through the waypoints they still have to reach.
 * Toggled live with `setColliders` / `setRoutes` (the game wires these to F6 / F7).
 * Queue slot positions, reservation state and queue index labels live in `QueueDebugView`.
 */
export class PedestrianDebugView {
  readonly root = new THREE.Group();

  private readonly colliderGroup = new THREE.Group();
  private readonly ringGroup = new THREE.Group();
  private readonly rings: THREE.Mesh[] = [];
  private readonly playerRing: THREE.Mesh;
  private readonly routeLines: THREE.LineSegments;
  private readonly routePositions: Float32Array;
  private readonly ringGeometry = new THREE.RingGeometry(0.31, 0.35, 20).rotateX(-Math.PI / 2);
  private readonly materials = {
    ok: new THREE.MeshBasicMaterial({ color: 0x3ddc84, depthTest: false, transparent: true, opacity: 0.9 }),
    blocked: new THREE.MeshBasicMaterial({ color: 0xff3b30, depthTest: false, transparent: true, opacity: 0.95 }),
    player: new THREE.MeshBasicMaterial({ color: 0xffd60a, depthTest: false, transparent: true, opacity: 0.95 }),
  };
  private readonly lineMaterial = new THREE.LineBasicMaterial({ color: 0xffb703, depthTest: false });
  private readonly edgeMaterial = new THREE.LineBasicMaterial({ color: 0xff7a00, depthTest: false });
  private readonly disposables: { dispose(): void }[] = [];
  private collidersOn = false;
  private routesOn = false;

  constructor(
    private readonly queue: QueueSystem,
    world: CollisionWorld,
    options: { colliders: boolean; routes: boolean },
  ) {
    this.root.name = 'PedestrianDebugView';

    for (const c of world.all) {
      const w = c.maxX - c.minX;
      const d = c.maxZ - c.minZ;
      const box = new THREE.BoxGeometry(w, 0.12, d);
      const edges = new THREE.EdgesGeometry(box);
      box.dispose();
      const line = new THREE.LineSegments(edges, this.edgeMaterial);
      line.position.set((c.minX + c.maxX) / 2, 0.08, (c.minZ + c.maxZ) / 2);
      line.renderOrder = 998;
      this.colliderGroup.add(line);
      this.disposables.push(edges);
    }

    this.playerRing = new THREE.Mesh(this.ringGeometry, this.materials.player);
    this.playerRing.scale.setScalar(PLAYER_RADIUS / 0.35);
    this.playerRing.renderOrder = 999;
    this.ringGroup.add(this.playerRing);
    for (let i = 0; i < MAX_PEOPLE; i++) {
      const ring = new THREE.Mesh(this.ringGeometry, this.materials.ok);
      ring.renderOrder = 999;
      ring.visible = false;
      this.ringGroup.add(ring);
      this.rings.push(ring);
    }

    this.routePositions = new Float32Array(MAX_ROUTE_SEGMENTS * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.routePositions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    this.routeLines = new THREE.LineSegments(geo, this.lineMaterial);
    this.routeLines.frustumCulled = false;
    this.routeLines.renderOrder = 998;
    this.disposables.push(geo);

    this.root.add(this.colliderGroup, this.ringGroup, this.routeLines);
    this.setColliders(options.colliders);
    this.setRoutes(options.routes);
  }

  get collidersVisible(): boolean {
    return this.collidersOn;
  }

  get routesVisible(): boolean {
    return this.routesOn;
  }

  setColliders(on: boolean): void {
    this.collidersOn = on;
    this.colliderGroup.visible = on;
    this.ringGroup.visible = on;
  }

  setRoutes(on: boolean): void {
    this.routesOn = on;
    this.routeLines.visible = on;
  }

  update(playerX: number, playerZ: number): void {
    if (!this.collidersOn && !this.routesOn) return;
    const people = this.queue.civilians.filter((c) => c.state !== 'departed');

    if (this.collidersOn) {
      this.playerRing.position.set(playerX, 0.06, playerZ);
      this.rings.forEach((ring, i) => {
        const c = people[i];
        ring.visible = c !== undefined;
        if (!c) return;
        ring.position.set(c.x, 0.06, c.z);
        ring.material = c.blockedBy !== null ? this.materials.blocked : this.materials.ok;
      });
    }

    if (this.routesOn) {
      let n = 0;
      const pos = this.routePositions;
      for (const c of people) {
        let ax = c.x;
        let az = c.z;
        for (const p of c.remainingPath) {
          if (n >= MAX_ROUTE_SEGMENTS) break;
          pos[n * 6] = ax;
          pos[n * 6 + 1] = 0.15;
          pos[n * 6 + 2] = az;
          pos[n * 6 + 3] = p.x;
          pos[n * 6 + 4] = 0.15;
          pos[n * 6 + 5] = p.z;
          ax = p.x;
          az = p.z;
          n++;
        }
      }
      const attr = this.routeLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
      this.routeLines.geometry.setDrawRange(0, n * 2);
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.ringGeometry.dispose();
    Object.values(this.materials).forEach((m) => m.dispose());
    this.lineMaterial.dispose();
    this.edgeMaterial.dispose();
    this.root.clear();
  }
}
