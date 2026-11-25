import * as THREE from 'three';
import type { GameConfig } from '../core/config';
import { PlayerCharacter } from '../player/PlayerCharacter';

/**
 * Technical verification scene: lights, ground, two primitives, and player character.
 * Not the final polling unit. Replace once PU-01 blockout exists.
 */
export class DevScene {
  readonly scene = new THREE.Scene();
  readonly player: PlayerCharacter;

  private readonly box: THREE.Mesh;
  private readonly disposables: { dispose(): void }[] = [];

  constructor(settings: GameConfig) {
    const { scene } = this;
    scene.background = new THREE.Color(settings.renderer.clearColor);
    scene.fog = new THREE.Fog(settings.renderer.clearColor, 30, 90);

    // Player character instance
    this.player = new PlayerCharacter();
    this.player.root.position.set(0, 0, 0);
    scene.add(this.player.root);

    // Lighting: sky/ground fill + one shadow-casting sun.
    const hemi = new THREE.HemisphereLight(0xdfefff, 0x8a7a5a, 1.2);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
    sun.position.set(8, 14, 6);
    sun.castShadow = settings.renderer.shadows;
    sun.shadow.mapSize.set(settings.renderer.shadowMapSize, settings.renderer.shadowMapSize);
    const s = sun.shadow.camera;
    s.left = -12;
    s.right = 12;
    s.top = 12;
    s.bottom = -12;
    s.near = 1;
    s.far = 40;
    scene.add(sun);

    // Ground: neutral laterite-ish tone.
    const groundGeo = new THREE.PlaneGeometry(settings.world.groundSize, settings.world.groundSize);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xb59a76, roughness: 1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    this.disposables.push(groundGeo, groundMat);

    // Primitives so rendering is visibly working.
    const boxGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.6 });
    this.box = new THREE.Mesh(boxGeo, boxMat);
    this.box.position.set(-1.2, 0.75, 0);
    this.box.castShadow = true;
    scene.add(this.box);
    this.disposables.push(boxGeo, boxMat);

    const sphereGeo = new THREE.SphereGeometry(0.7, 32, 16);
    const sphereMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.position.set(1.4, 0.7, 0.4);
    sphere.castShadow = true;
    scene.add(sphere);
    this.disposables.push(sphereGeo, sphereMat);

    const grid = new THREE.GridHelper(settings.world.groundSize, settings.world.groundSize, 0x6b5a45, 0x8f7c62);
    grid.position.y = 0.01;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    scene.add(grid);
    this.disposables.push(grid.geometry, grid.material as THREE.Material);
  }

  update(delta: number): void {
    // Slow spin purely to show the loop is running.
    this.box.rotation.y += delta * 0.6;
  }

  dispose(): void {
    this.player.dispose();
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.scene.clear();
  }
}
