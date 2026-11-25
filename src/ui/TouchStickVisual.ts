import type { StickVisual } from '../input/PointerControlsSource';

/** Draws the floating touch stick under the player's thumb. Purely visual. */
export class TouchStickVisual implements StickVisual {
  private baseEl: HTMLDivElement | null;
  private knobEl: HTMLDivElement | null;

  constructor(parent: HTMLElement) {
    const base = document.createElement('div');
    base.className = 'touch-stick-base';
    base.style.display = 'none';
    const knob = document.createElement('div');
    knob.className = 'touch-stick-knob';
    base.appendChild(knob);
    parent.appendChild(base);
    this.baseEl = base;
    this.knobEl = knob;
  }

  show(x: number, y: number): void {
    if (!this.baseEl || !this.knobEl) return;
    this.baseEl.style.left = `${x}px`;
    this.baseEl.style.top = `${y}px`;
    this.baseEl.style.display = 'block';
    this.knobEl.style.transform = 'translate(-50%, -50%)';
  }

  move(dx: number, dy: number): void {
    if (!this.knobEl) return;
    this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  hide(): void {
    if (this.baseEl) this.baseEl.style.display = 'none';
  }

  dispose(): void {
    this.baseEl?.remove();
    this.baseEl = null;
    this.knobEl = null;
  }
}
