import * as THREE from 'three';
import { getMarker } from '../../world/markers';
import type { OfficialService } from '../../election/officials/OfficialService';

interface OfficialFigure {
  readonly id: string;
  readonly role: 'accreditation' | 'ballot' | 'presiding';
  readonly root: THREE.Group;
  readonly body: THREE.Group;
  readonly basePosition: { x: number; y: number; z: number };
  readonly phase: number;
}

/**
 * 3D humanoid visualization of election officials under the polling canopy.
 * Officials remain near assigned markers, face relevant interaction areas,
 * and use subtle idle/work behavior.
 */
export class OfficialView {
  readonly root = new THREE.Group();

  private readonly figures: OfficialFigure[] = [];
  private readonly disposables: { dispose(): void }[] = [];
  private elapsed = 0;

  /** World positions of each official, by marker id (used by dev-only name tags). */
  positions(): { id: string; x: number; y: number; z: number }[] {
    return this.figures.map((f) => ({ id: f.id, x: f.root.position.x, y: f.root.position.y, z: f.root.position.z }));
  }

  constructor(private readonly service?: OfficialService) {
    this.root.name = 'OfficialView';

    const torsoGeo = new THREE.BoxGeometry(0.5, 0.6, 0.28);
    const vestGeo = new THREE.BoxGeometry(0.52, 0.52, 0.3);
    const legGeo = new THREE.BoxGeometry(0.2, 0.8, 0.22);
    const headGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const badgeGeo = new THREE.BoxGeometry(0.08, 0.1, 0.01);
    this.disposables.push(torsoGeo, vestGeo, legGeo, headGeo, badgeGeo);

    // Uniform materials: white/cream shirt, election green vest, dark pants
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.6 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.5 }); // Electoral emerald green vest
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x5a3a28, roughness: 0.7 });
    const badgeMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.3 }); // Yellow credential badge
    this.disposables.push(shirtMat, vestMat, pantsMat, skinMat, badgeMat);

    const configs = [
      {
        id: 'official_apo_accreditation',
        role: 'accreditation' as const,
        markerId: 'official_apo_accreditation',
        fallback: { x: 3.5, y: 0, z: -4.8 },
        phase: 0.0,
      },
      {
        id: 'official_apo_ballot',
        role: 'ballot' as const,
        markerId: 'official_apo_ballot',
        fallback: { x: 4.5, y: 0, z: -4.8 },
        phase: 1.5,
      },
      {
        id: 'official_presiding_officer',
        role: 'presiding' as const,
        markerId: 'official_presiding_officer',
        fallback: { x: 2.5, y: 0, z: -4.8 },
        phase: 3.0,
      },
    ];

    for (const c of configs) {
      const marker = getMarker(c.markerId);
      const pos = marker?.position ? { x: marker.position.x, y: marker.position.y, z: marker.position.z } : c.fallback;
      const yaw = marker?.rotation?.yaw ?? 0; // Facing South towards table

      const body = new THREE.Group();

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 1.2;
      torso.castShadow = true;

      const vest = new THREE.Mesh(vestGeo, vestMat);
      vest.position.set(0, 1.2, 0);
      vest.castShadow = true;

      const badge = new THREE.Mesh(badgeGeo, badgeMat);
      badge.position.set(0.14, 1.28, 0.16);

      const legs = new THREE.Mesh(legGeo, pantsMat);
      legs.position.y = 0.4;
      legs.castShadow = true;

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.72;
      head.castShadow = true;

      body.add(torso, vest, badge, legs, head);

      const root = new THREE.Group();
      root.name = c.id;
      root.position.set(pos.x, pos.y, pos.z);
      root.rotation.y = yaw;
      root.add(body);
      this.root.add(root);

      this.figures.push({
        id: c.id,
        role: c.role,
        root,
        body,
        basePosition: pos,
        phase: c.phase,
      });
    }
  }

  update(dt: number, playerX?: number, playerZ?: number): void {
    if (dt > 0) this.elapsed += dt;
    const t = this.elapsed;

    for (const f of this.figures) {
      // Subtle idle breathing and slight weight shifting
      const breathe = Math.sin(t * 1.2 + f.phase) * 0.008;
      f.body.position.y = breathe;

      let targetYaw = 0; // Facing South by default

      // When player is near interaction zone, look toward them
      if (playerX !== undefined && playerZ !== undefined && playerZ > -4.5 && playerZ < -1.5) {
        const isRoleActive =
          (f.role === 'accreditation' && (this.service?.isAccreditationEligible() ?? true)) ||
          (f.role === 'ballot' && (this.service?.isBallotEligible() ?? true));

        if (isRoleActive && Math.abs(playerX - f.basePosition.x) < 1.6) {
          const dx = playerX - f.basePosition.x;
          const dz = playerZ - f.basePosition.z;
          targetYaw = Math.atan2(dx, dz);
        }
      }

      // Smooth turn toward target yaw
      const currentYaw = f.root.rotation.y;
      f.root.rotation.y = THREE.MathUtils.lerp(currentYaw, targetYaw, 0.08);

      // Subtle head/shoulder movement
      f.body.rotation.y = Math.sin(t * 0.6 + f.phase) * 0.04;
      f.body.rotation.x = Math.sin(t * 0.8 + f.phase) * 0.02;
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.figures.length = 0;
    this.root.clear();
  }
}
