import * as THREE from 'three';
import type { GameConfig } from './config';

/** Thin wrapper over WebGLRenderer: creation, sizing, disposal. */
export class Renderer {
  readonly three: THREE.WebGLRenderer;

  constructor(
    private readonly container: HTMLElement,
    private readonly settings: GameConfig['renderer'],
  ) {
    this.three = new THREE.WebGLRenderer({
      antialias: settings.antialias,
      powerPreference: 'high-performance',
    });
    this.three.setClearColor(settings.clearColor);
    this.three.outputColorSpace = THREE.SRGBColorSpace;
    this.three.toneMapping = THREE.ACESFilmicToneMapping;
    this.three.shadowMap.enabled = settings.shadows;
    this.three.shadowMap.type = THREE.PCFShadowMap;

    this.three.domElement.tabIndex = 0;
    container.appendChild(this.three.domElement);
  }

  get canvas(): HTMLCanvasElement {
    return this.three.domElement;
  }

  /** Matches the drawing buffer to the container. Returns the new size. */
  resize(): { width: number; height: number } {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    // DPR can change when a window moves between monitors.
    const cap = Math.min(width, height) <= 600
      ? this.settings.smallScreenPixelRatio
      : this.settings.maxPixelRatio;
    const ratio = Math.min(window.devicePixelRatio, cap);
    if (this.three.getPixelRatio() !== ratio) this.three.setPixelRatio(ratio);
    this.three.setSize(width, height, false);
    return { width, height };
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.three.render(scene, camera);
  }

  dispose(): void {
    this.three.dispose();
    this.three.domElement.remove();
  }
}
