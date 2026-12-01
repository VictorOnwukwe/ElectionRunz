import * as THREE from 'three';

/** One labelled person, in world space. */
export interface NpcTagAnchor {
  /** Stable key for DOM reuse (body id, e.g. `civ_06` or `official_apo_ballot`). */
  readonly key: string;
  readonly x: number;
  /** Height of the label above the ground (just over the head). */
  readonly y: number;
  readonly z: number;
  readonly text: string;
  /** Highlights people the dev scenario has cast (hidden truth: dev builds only). */
  readonly cast?: boolean;
}

export interface NpcTagViewOptions {
  readonly parent: HTMLElement;
  /** Where the on/off button goes (the dev overlay's bar). */
  readonly toolbar: HTMLElement;
  readonly camera: () => THREE.Camera;
  readonly anchors: () => readonly NpcTagAnchor[];
  /** Labels farther than this from the camera are hidden to keep the view readable. */
  readonly maxDistance?: number;
}

const ON_KEY = 'election_day_dev_npc_tags';
const REFRESH_SECONDS = 0.05;

/**
 * DEV-ONLY floating name tags (`civ_06 · observer · witness_a`) over every NPC, so a developer can tell who is who
 * while simulating play. Created only behind `import.meta.env.DEV`, so production builds never contain it.
 * Plain HTML labels projected from world positions: no meshes, materials or per-frame allocation.
 */
export class NpcTagView {
  private readonly layer: HTMLDivElement;
  private readonly button: HTMLButtonElement;
  private readonly tags = new Map<string, HTMLDivElement>();
  private readonly v = new THREE.Vector3();
  private readonly camPos = new THREE.Vector3();
  private on: boolean;
  private accum = REFRESH_SECONDS;

  constructor(private readonly options: NpcTagViewOptions) {
    this.on = readOn();
    this.layer = document.createElement('div');
    this.layer.className = 'npc-tag-layer';
    options.parent.appendChild(this.layer);
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'debug-overlay-toggle npc-tag-toggle interactive';
    this.button.addEventListener('click', () => this.setOn(!this.on));
    options.toolbar.appendChild(this.button);
    this.renderButton();
  }

  get isOn(): boolean {
    return this.on;
  }

  setOn(on: boolean): void {
    this.on = on;
    try {
      localStorage.setItem(ON_KEY, on ? '1' : '0');
    } catch {
      // Storage unavailable: the toggle still works for this session.
    }
    this.layer.hidden = !on;
    this.renderButton();
    this.accum = REFRESH_SECONDS;
  }

  update(dt: number): void {
    if (!this.on) return;
    this.accum += dt;
    if (this.accum < REFRESH_SECONDS) return;
    this.accum = 0;

    const camera = this.options.camera();
    camera.getWorldPosition(this.camPos);
    const w = this.layer.clientWidth || window.innerWidth;
    const h = this.layer.clientHeight || window.innerHeight;
    const max = this.options.maxDistance ?? 30;
    const seen = new Set<string>();
    for (const a of this.options.anchors()) {
      seen.add(a.key);
      let el = this.tags.get(a.key);
      if (!el) {
        el = document.createElement('div');
        el.className = 'npc-tag';
        this.layer.appendChild(el);
        this.tags.set(a.key, el);
      }
      this.v.set(a.x, a.y, a.z);
      const dist = this.v.distanceTo(this.camPos);
      this.v.project(camera);
      const visible = dist <= max && this.v.z > -1 && this.v.z < 1 && Math.abs(this.v.x) <= 1.1 && Math.abs(this.v.y) <= 1.1;
      el.hidden = !visible;
      if (!visible) continue;
      if (el.textContent !== a.text) el.textContent = a.text;
      el.classList.toggle('cast', a.cast === true);
      el.style.transform = `translate(${((this.v.x + 1) / 2) * w}px, ${((1 - this.v.y) / 2) * h}px) translate(-50%, -100%)`;
      el.style.zIndex = String(1000 - Math.round(dist * 10));
    }
    for (const [key, el] of this.tags) {
      if (seen.has(key)) continue;
      el.remove();
      this.tags.delete(key);
    }
  }

  private renderButton(): void {
    this.button.textContent = `tags ${this.on ? 'on' : 'off'}`;
    this.button.setAttribute('aria-pressed', String(this.on));
    this.button.title = this.on ? 'Hide NPC name tags' : 'Show NPC name tags';
    this.layer.hidden = !this.on;
  }

  dispose(): void {
    this.layer.remove();
    this.button.remove();
    this.tags.clear();
  }
}

function readOn(): boolean {
  try {
    return localStorage.getItem(ON_KEY) !== '0';
  } catch {
    return true;
  }
}
