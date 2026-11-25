import { CameraRig } from '../camera/CameraRig';
import { DebugOverlay } from '../debug/DebugOverlay';
import { InputManager } from '../input/InputManager';
import { KeyboardInputSource } from '../input/KeyboardInputSource';
import { AssetLoader } from '../assets/AssetLoader';
import { ActStateMachine } from '../election/ActStateMachine';
import { DevScene } from '../world/DevScene';
import { PlayerCharacter } from '../player/PlayerCharacter';
import { LocalizationService } from './i18n/LocalizationService';
import { SettingsStore } from './settings/SettingsStore';
import { LanguageSelectionScreen } from '../ui/LanguageSelectionScreen';
import { CharacterCustomizationScreen } from '../ui/CharacterCustomizationScreen';
import { OpeningMotivationScreen } from '../ui/OpeningMotivationScreen';
import { config, type GameConfig } from './config';
import { GameLoop, type FrameInfo } from './GameLoop';
import { Renderer } from './Renderer';

export interface GameOptions {
  /** Element the canvas is placed in and sized to. */
  container: HTMLElement;
  /** Element for HTML HUD/overlays. */
  hud: HTMLElement;
  config?: GameConfig;
  settings?: SettingsStore;
  i18n?: LocalizationService;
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
  readonly settings: SettingsStore;
  readonly i18n: LocalizationService;

  private world: DevScene;
  private readonly loop: GameLoop;
  private readonly debug: DebugOverlay | null;
  private readonly languageScreen: LanguageSelectionScreen | null;
  private readonly customizationScreen: CharacterCustomizationScreen | null;
  private readonly openingScreen: OpeningMotivationScreen | null;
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
    this.settings = options.settings ?? new SettingsStore();
    this.i18n = options.i18n ?? new LocalizationService(this.settings.getLanguage());

    // Keep i18n synchronized with settings store changes
    this.settings.events.on('languageChanged', ({ language }) => {
      this.i18n.setLanguage(language);
    });

    this.world = new DevScene(this.config);

    // Initialize character appearance from stored settings
    this.world.player.setAppearance(this.settings.getAppearance());
    this.settings.events.on('appearanceChanged', ({ appearance }) => {
      this.world.player.setAppearance(appearance);
    });

    this.debug =
      this.config.debug.enabled && this.config.debug.showFps
        ? new DebugOverlay(options.hud, this.input, () => this.debugInfo())
        : null;

    // Language selection overlay for Act 1 setup phase
    this.languageScreen = new LanguageSelectionScreen({
      parent: options.hud,
      settings: this.settings,
      i18n: this.i18n,
      onConfirm: (_lang) => {
        this.languageScreen?.hide();
        if (this.progress.is('act1_vote', 'setup')) {
          this.customizationScreen?.show();
        }
      },
    });

    // Character customization overlay for Act 1 setup phase
    this.customizationScreen = new CharacterCustomizationScreen({
      parent: options.hud,
      settings: this.settings,
      i18n: this.i18n,
      onAppearanceChanged: (appearance) => {
        this.world.player.setAppearance(appearance);
      },
      onBack: () => {
        this.customizationScreen?.hide();
        this.languageScreen?.show();
      },
      onConfirm: (_appearance) => {
        this.customizationScreen?.hide();
        if (this.progress.is('act1_vote', 'setup')) {
          this.openingScreen?.show();
        }
      },
    });
    this.customizationScreen.hide();

    // Opening motivation sequence overlay
    this.openingScreen = new OpeningMotivationScreen({
      parent: options.hud,
      i18n: this.i18n,
      onContinue: () => {
        if (this.progress.is('act1_vote', 'setup')) {
          this.progress.transitionToPhase('arrival');
        }
      },
    });
    this.openingScreen.hide();

    // React to phase changes and reset
    this.progress.events.on('phaseChanged', ({ to }) => {
      if (to === 'setup') {
        this.openingScreen?.hide();
        this.customizationScreen?.hide();
        this.languageScreen?.show();
      } else {
        this.languageScreen?.hide();
        this.customizationScreen?.hide();
        this.openingScreen?.hide();
      }
    });

    this.progress.events.on('reset', ({ to }) => {
      this.openingScreen?.reset();
      if (to.act === 'act1_vote' && to.phase === 'setup') {
        this.openingScreen?.hide();
        this.customizationScreen?.hide();
        this.languageScreen?.show();
      } else {
        this.languageScreen?.hide();
        this.customizationScreen?.hide();
        this.openingScreen?.hide();
      }
    });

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

  get player(): PlayerCharacter {
    return this.world.player;
  }

  get worldScene(): DevScene {
    return this.world;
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
    this.openingScreen?.dispose();
    this.customizationScreen?.dispose();
    this.languageScreen?.dispose();
    this.settings.dispose();
    this.i18n.dispose();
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
    return `${act} / ${phase ?? '-'} [${this.i18n.language}]\ndraws ${r.calls}  tris ${r.triangles}\nview ${c.width}x${c.height}`;
  }
}
