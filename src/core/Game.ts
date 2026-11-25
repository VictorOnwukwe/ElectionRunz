import { CameraRig } from '../camera/CameraRig';
import { DebugOverlay } from '../debug/DebugOverlay';
import { InputManager } from '../input/InputManager';
import { KeyboardInputSource } from '../input/KeyboardInputSource';
import { AssetLoader } from '../assets/AssetLoader';
import { ActStateMachine } from '../election/ActStateMachine';
import { DevScene } from '../world/DevScene';
import { config, type GameConfig } from './config';
import { GameLoop, type FrameInfo } from './GameLoop';
import { Renderer } from './Renderer';

export interface GameOptions {
  /** Element the canvas is placed in and sized to. */
  container: HTMLElement;
  /** Element for HTML HUD/overlays. */
  hud: HTMLElement;
  config?: GameConfig;
}

/**
 * Top-level coordinator. Creates core services, wires the loop, handles
 * resize and lifecycle. Gameplay systems (acts, player, NPCs, election state)
 * should live in their own modules and be updated from here — not written here.
 */
export class Game {
  readonly config: GameConfig;
  readonly renderer: Renderer;
  readonly cameraRig: CameraRig;
  readonly input: InputManager;
  readonly assets: AssetLoader;
  /** Where the player is in the election (act + phase). State only; no rendering. */
  readonly progress: ActStateMachine;

  private world: DevScene;
  private readonly loop: GameLoop;
  private readonly debug: DebugOverlay | null;
  private readonly resizeObserver: ResizeObserver;
  private disposed = false;
  /** True between start() and stop(); visibility pauses don't change it. */
  private wantsRunning = false;

  constructor(options: GameOptions) {
    this.config = options.config ?? config;

    this.renderer = new Renderer(options.container, this.config.renderer);
    this.cameraRig = new CameraRig(this.config.camera);
    this.input = new InputManager();
    this.input.addSource(new KeyboardInputSource());
    this.assets = new AssetLoader();
    this.progress = new ActStateMachine({ strict: this.config.debug.strictState });
    this.world = new DevScene(this.config);

    this.debug =
      this.config.debug.enabled && this.config.debug.showFps
        ? new DebugOverlay(options.hud, this.input, () => this.debugInfo())
        : null;

    this.loop = new GameLoop(
      { update: (f) => this.update(f), render: (f) => this.render(f) },
      this.config.loop.maxDeltaSeconds,
    );

    // ResizeObserver catches container changes that window 'resize' misses
    // (mobile URL bar, orientation, devtools docking).
    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(options.container);
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.handleResize();
  }

  get running(): boolean {
    return this.loop.running;
  }

  start(): void {
    if (this.disposed) return;
    this.wantsRunning = true;
    if (!document.hidden) this.loop.start();
  }

  stop(): void {
    this.wantsRunning = false;
    this.loop.stop();
    this.input.releaseAll();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.debug?.dispose();
    this.input.dispose();
    this.progress.dispose();
    this.assets.clear();
    this.world.dispose();
    this.renderer.dispose();
  }

  private update(frame: FrameInfo): void {
    // Order: read input → simulate → camera. Future systems slot in here.
    this.world.update(frame.delta);
    this.cameraRig.update(frame.delta);
    this.debug?.update(frame);
    this.input.endFrame();
  }

  private render(_frame: FrameInfo): void {
    this.renderer.render(this.world.scene, this.cameraRig.camera);
  }

  private readonly handleResize = (): void => {
    const { width, height } = this.renderer.resize();
    this.cameraRig.setAspect(width, height);
  };

  private readonly handleVisibility = (): void => {
    // Pause while hidden; the clamped delta covers the rest on resume.
    if (document.hidden) {
      this.input.releaseAll();
      this.loop.stop();
    } else if (this.wantsRunning && !this.disposed) {
      this.loop.start();
    }
  };

  private debugInfo(): string {
    const r = this.renderer.three.info.render;
    const c = this.renderer.canvas;
    const { act, phase } = this.progress.state;
    return `${act} / ${phase ?? '-'}\ndraws ${r.calls}  tris ${r.triangles}\nview ${c.width}x${c.height}`;
  }
}
