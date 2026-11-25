import * as THREE from 'three';
import type { GameConfig } from '../core/config';

/**
 * Owns the main camera. The third-person follow behaviour will live here later;
 * for now it only holds a fixed development view.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;

  constructor(settings: GameConfig['camera']) {
    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, settings.near, settings.far);
    this.camera.position.set(settings.position.x, settings.position.y, settings.position.z);
    this.camera.lookAt(settings.lookAt.x, settings.lookAt.y, settings.lookAt.z);
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(_delta: number): void {
    // Third-person follow / orbit goes here in the movement + camera prompt.
  }
}
