import * as THREE from 'three';
import type { GameConfig } from '../core/config';
import { PlayerCharacter } from '../player/PlayerCharacter';
import { CollisionWorld } from './collision';
import { getMarker, PU01_MARKERS, type GameplayMarker } from './markers';
import { MarkerVisualizer } from './MarkerVisualizer';
import { PollingUnitBlockout } from './PollingUnitBlockout';

/**
 * Technical verification scene: Polling Unit 01 (Community Primary School) blockout,
 * data-driven gameplay markers, collision world, lights, and player character.
 */
export class DevScene {
  readonly scene = new THREE.Scene();
  readonly player: PlayerCharacter;
  readonly pollingUnit: PollingUnitBlockout;
  readonly collision: CollisionWorld;
  readonly markers: readonly GameplayMarker[] = PU01_MARKERS;
  readonly markerVisualizer: MarkerVisualizer | null;

  private readonly disposables: { dispose(): void }[] = [];

  constructor(settings: GameConfig) {
    const { scene } = this;
    scene.background = new THREE.Color(settings.renderer.clearColor);
    scene.fog = new THREE.Fog(settings.renderer.clearColor, 40, 120);

    // 1. Polling Unit Environment Blockout
    this.pollingUnit = new PollingUnitBlockout();
    scene.add(this.pollingUnit.root);

    // 2. Collision World
    this.collision = new CollisionWorld(this.pollingUnit.colliders);

    // 3. Gameplay Marker Visualizer (Development mode)
    this.markerVisualizer = settings.debug.showMarkers ? new MarkerVisualizer(PU01_MARKERS) : null;
    if (this.markerVisualizer) scene.add(this.markerVisualizer.root);

    // 4. Player character placed at player spawn marker
    this.player = new PlayerCharacter();
    const spawn = getMarker('player_spawn')?.position ?? { x: 0, y: 0, z: 21 };
    this.player.root.position.set(spawn.x, spawn.y, spawn.z);
    this.player.root.rotation.y = Math.PI; // Facing North towards gate
    scene.add(this.player.root);

    // 5. Lighting: Warm Nigerian midday sun + ambient sky fill
    const hemi = new THREE.HemisphereLight(0xdfefff, 0x8a7a5a, 1.4);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5e4, 2.2);
    sun.position.set(12, 18, 14);
    sun.castShadow = settings.renderer.shadows;
    sun.shadow.mapSize.set(settings.renderer.shadowMapSize, settings.renderer.shadowMapSize);
    const s = sun.shadow.camera;
    s.left = -22;
    s.right = 22;
    s.top = 22;
    s.bottom = -22;
    s.near = 1;
    s.far = 60;
    scene.add(sun);
  }

  update(delta: number): void {
    this.pollingUnit.update(delta);
  }

  dispose(): void {
    this.player.dispose();
    this.pollingUnit.dispose();
    this.markerVisualizer?.dispose();
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.scene.clear();
  }
}
