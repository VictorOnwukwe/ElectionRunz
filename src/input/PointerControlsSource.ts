import type { InputAction } from './actions';
import type { InputSink, InputSource } from './InputManager';

/** The few things the source needs from the element it listens on. Lets tests pass a fake. */
export interface PointerTargetLike {
  addEventListener(type: string, listener: (e: PointerEvent) => void): void;
  removeEventListener(type: string, listener: (e: PointerEvent) => void): void;
  getBoundingClientRect(): { left: number; top: number; width: number; height: number };
  setPointerCapture?(pointerId: number): void;
  hasPointerCapture?(pointerId: number): boolean;
  releasePointerCapture?(pointerId: number): void;
}

export interface BlurTargetLike {
  addEventListener(type: 'blur', listener: () => void): void;
  removeEventListener(type: 'blur', listener: () => void): void;
}

/** Optional visual feedback for the floating touch stick. */
export interface StickVisual {
  show(x: number, y: number): void;
  move(dx: number, dy: number): void;
  hide(): void;
}

export interface PointerControlsOptions {
  target: PointerTargetLike;
  /** Defaults to `window`. */
  blurTarget?: BlurTargetLike;
  visual?: StickVisual | null;
  /** Radians of camera rotation per pixel dragged. */
  mouseLookSensitivity: number;
  touchLookSensitivity: number;
  /** Pixels of drag at which the stick is fully pushed. */
  stickRadius: number;
  /** Fraction of stickRadius below which the stick does nothing. */
  stickDeadzone: number;
  /** Touches starting left of this fraction of the width drive movement; the rest look. */
  stickZoneFraction: number;
}

type Role = 'stick' | 'look';

interface Tracked {
  role: Role;
  originX: number;
  originY: number;
  lastX: number;
  lastY: number;
  sensitivity: number;
}

const SOURCE_ID = 'pointer';
const MOVE_ACTIONS: readonly InputAction[] = [
  'moveForward',
  'moveBackward',
  'moveLeft',
  'moveRight',
  'sprint',
];

/**
 * Mouse and touch controls, expressed as the same semantic input every other
 * device uses:
 *
 *  - mouse: click and drag to look
 *  - touch, left part of the screen: a floating stick that holds the four move
 *    actions (and sprint when pushed to its limit)
 *  - touch, rest of the screen: drag to look
 *
 * Gameplay never learns which device produced the input.
 */
export class PointerControlsSource implements InputSource {
  private sink: InputSink | null = null;
  private readonly pointers = new Map<number, Tracked>();
  private stickId: number | null = null;
  private lookId: number | null = null;

  constructor(private readonly options: PointerControlsOptions) {}

  attach(sink: InputSink): void {
    if (this.sink) return;
    this.sink = sink;
    const { target } = this.options;
    target.addEventListener('pointerdown', this.onDown);
    target.addEventListener('pointermove', this.onMove);
    target.addEventListener('pointerup', this.onUp);
    target.addEventListener('pointercancel', this.onUp);
    target.addEventListener('lostpointercapture', this.onUp);
    this.blurTarget.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (!this.sink) return;
    const { target } = this.options;
    target.removeEventListener('pointerdown', this.onDown);
    target.removeEventListener('pointermove', this.onMove);
    target.removeEventListener('pointerup', this.onUp);
    target.removeEventListener('pointercancel', this.onUp);
    target.removeEventListener('lostpointercapture', this.onUp);
    this.blurTarget.removeEventListener('blur', this.onBlur);
    this.endAll();
    this.sink = null;
  }

  reset(): void {
    this.endAll();
  }

  private get blurTarget(): BlurTargetLike {
    return this.options.blurTarget ?? window;
  }

  private readonly onDown = (e: PointerEvent): void => {
    if (!this.sink || this.pointers.has(e.pointerId)) return;

    let role: Role;
    let sensitivity: number;
    const rect = e.pointerType === 'mouse' ? null : this.options.target.getBoundingClientRect();
    if (!rect) {
      if (e.button !== 0) return;
      role = 'look';
      sensitivity = this.options.mouseLookSensitivity;
    } else {
      const inStickZone = e.clientX - rect.left < rect.width * this.options.stickZoneFraction;
      role = inStickZone ? 'stick' : 'look';
      sensitivity = this.options.touchLookSensitivity;
    }

    // One pointer per role; extra fingers are ignored rather than fighting.
    if (role === 'stick' && this.stickId !== null) return;
    if (role === 'look' && this.lookId !== null) return;

    this.pointers.set(e.pointerId, {
      role,
      originX: e.clientX,
      originY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      sensitivity,
    });
    if (role === 'stick' && rect) {
      this.stickId = e.pointerId;
      this.options.visual?.show(e.clientX - rect.left, e.clientY - rect.top);
    } else {
      this.lookId = e.pointerId;
    }
    this.options.target.setPointerCapture?.(e.pointerId);
  };

  private readonly onMove = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (!p || !this.sink) return;

    if (p.role === 'look') {
      this.sink.addLook((e.clientX - p.lastX) * p.sensitivity, (e.clientY - p.lastY) * p.sensitivity);
      p.lastX = e.clientX;
      p.lastY = e.clientY;
      return;
    }
    this.applyStick(e.clientX - p.originX, e.clientY - p.originY);
  };

  private readonly onUp = (e: PointerEvent): void => {
    this.end(e.pointerId);
  };

  private readonly onBlur = (): void => {
    this.endAll();
  };

  private applyStick(dx: number, dy: number): void {
    const { stickRadius, stickDeadzone } = this.options;
    const len = Math.hypot(dx, dy);
    const clamped = len > stickRadius ? stickRadius / len : 1;
    const nx = (dx * clamped) / stickRadius;
    const ny = (dy * clamped) / stickRadius;
    const live = len / stickRadius >= stickDeadzone;

    // Digital 8-way: the stick drives the same held actions as the keyboard.
    const t = 0.3;
    this.set('moveForward', live && ny < -t);
    this.set('moveBackward', live && ny > t);
    this.set('moveLeft', live && nx < -t);
    this.set('moveRight', live && nx > t);
    this.set('sprint', live && len / stickRadius >= 0.95);
    this.options.visual?.move(nx * stickRadius, ny * stickRadius);
  }

  private set(action: InputAction, down: boolean): void {
    this.sink?.setActionDown(action, SOURCE_ID, down);
  }

  private end(pointerId: number): void {
    const p = this.pointers.get(pointerId);
    if (!p) return;
    this.pointers.delete(pointerId);
    if (this.options.target.hasPointerCapture?.(pointerId) !== false) {
      this.options.target.releasePointerCapture?.(pointerId);
    }
    if (p.role === 'stick') {
      this.stickId = null;
      for (const a of MOVE_ACTIONS) this.set(a, false);
      this.options.visual?.hide();
    } else {
      this.lookId = null;
    }
  }

  private endAll(): void {
    for (const id of [...this.pointers.keys()]) this.end(id);
  }
}
