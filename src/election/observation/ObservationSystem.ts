import { TypedEmitter } from '../../core/TypedEmitter';
import type { ChatterItem } from '../../npc/chatterData';
import type {
  NoticedEvent,
  ObservationCategory,
  ObservationCues,
  ObservationDefinition,
  ObservationMarker,
  ObservationSnapshot,
  ObservationTuning,
  ObservationWorld,
  ObservedSituation,
} from './observationTypes';

export interface ObservationEvents {
  /** A situation has lasted long enough to count. It may not have been noticed yet. */
  situationStarted: { readonly situationId: string; readonly category: ObservationCategory };
  situationEnded: { readonly situationId: string; readonly category: ObservationCategory; readonly wasNoticed: boolean };
  /** The player kept a situation in view long enough to notice it. Fires once per situation. */
  noticed: NoticedEvent;
  /** Someone nearby said something about a situation. */
  clueSpoken: { readonly situationId: string; readonly category: ObservationCategory; readonly clueId: string };
  reset: Record<string, never>;
}

export interface PlayerView {
  readonly x: number;
  readonly z: number;
  /** Camera heading in radians; 0 looks toward -Z, as in PlayerController. */
  readonly yaw: number;
}

export interface ObservationSystemOptions {
  readonly definitions: readonly ObservationDefinition[];
  readonly tuning: ObservationTuning;
  /** The world as plain data. Called at the scan rate, not every frame. */
  readonly world: () => ObservationWorld;
  /** How loud the cues are right now (the difficulty profile; read live). */
  readonly cues: () => ObservationCues;
  /** False while the player cannot be observing: before voting, behind a card, in a dialogue. */
  readonly canObserve: () => boolean;
  /** Has someone near the situation say `item`. Returns whether anyone did (so it can be tried again later). */
  readonly deliverClue: (situation: ObservedSituation, item: ChatterItem) => boolean;
  /** Dice for choosing between a definition's clues. Defaults to Math.random. */
  readonly random?: () => number;
}

interface Tracked {
  situation: ObservedSituation;
  def: ObservationDefinition;
  /** Seconds it has been true without a break. */
  presence: number;
  /** Seconds since it was last true (0 while it is). */
  absent: number;
  active: boolean;
  dwell: number;
  noticed: boolean;
  noticedAt: number;
  clued: boolean;
}

const DEG = Math.PI / 180;
/** Closer than this the player is standing at it, whichever way the camera points. */
const AT_IT_METRES = 1.5;

/**
 * Lightweight observation: after voting, trouble at the polling unit can be noticed by looking at it for a
 * moment. It reads the world through a plain-data view, keeps a small record of what is going on, and
 * says what the player noticed. It never pauses or changes the simulation, never draws anything, and
 * never decides what a situation means.
 *
 * Cues come in layers. In-world cues (someone nearby speaking up) are the same at every difficulty. On top
 * of that Easy adds a marker and a line, Medium a brief marker and a line, Hard nothing: the player has to
 * read the people and the surroundings. Noticing is not a detective sense: it needs the player to be close,
 * facing it, for a moment, and it only ever reports things that are really happening.
 *
 * Time moves only through `update(dt, view)`.
 */
export class ObservationSystem {
  readonly events = new TypedEmitter<ObservationEvents>();

  private readonly definitions: ObservationDefinition[];
  private readonly tuning: ObservationTuning;
  private readonly readWorld: () => ObservationWorld;
  private readonly readCues: () => ObservationCues;
  private readonly canObserve: () => boolean;
  private readonly deliverClue: (s: ObservedSituation, item: ChatterItem) => boolean;
  private readonly random: () => number;

  private readonly tracked = new Map<string, Tracked>();
  private readonly scratch: ObservedSituation[] = [];
  private readonly noticedCats = new Set<ObservationCategory>();
  private readonly markerList: ObservationMarker[] = [];
  private elapsed = 0;
  private sinceScan = 0;
  private lastLineAt = -Infinity;
  private lastClueAt = -Infinity;

  constructor(options: ObservationSystemOptions) {
    this.definitions = [...options.definitions];
    this.tuning = options.tuning;
    this.readWorld = options.world;
    this.readCues = options.cues;
    this.canObserve = options.canObserve;
    this.deliverClue = options.deliverClue;
    this.random = options.random ?? Math.random;
  }

  /** Teaches observation a new kind of issue. A later definition with the same id replaces the earlier one. */
  register(def: ObservationDefinition): void {
    const at = this.definitions.findIndex((d) => d.id === def.id);
    if (at >= 0) this.definitions[at] = def;
    else this.definitions.push(def);
  }

  /** Categories the player has noticed at least once this run. */
  get noticedCategories(): readonly ObservationCategory[] {
    return [...this.noticedCats];
  }

  snapshot(): ObservationSnapshot {
    const situations = [...this.tracked.values()].map((t) => ({
      id: t.situation.id,
      category: t.situation.category,
      active: t.active,
      noticed: t.noticed,
      x: t.situation.x,
      z: t.situation.z,
      severity: t.situation.severity,
    }));
    return { situations, noticedCategories: this.noticedCategories };
  }

  /**
   * Markers to draw this frame (at most `maxMarkers`, nearest first). Empty while the player cannot be
   * observing. The list is reused: read it, do not keep it.
   */
  markers(): readonly ObservationMarker[] {
    return this.markerList;
  }

  update(dt: number, view: PlayerView): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this.elapsed += dt;
    this.sinceScan += dt;
    if (this.sinceScan >= this.tuning.scanIntervalSeconds) {
      this.scan(this.sinceScan);
      this.sinceScan = 0;
    }

    const allowed = this.canObserve();
    if (!allowed) {
      for (const t of this.tracked.values()) t.dwell = 0;
      this.markerList.length = 0;
      return;
    }

    const cues = this.readCues();
    const fx = -Math.sin(view.yaw);
    const fz = -Math.cos(view.yaw);
    const cosCone = Math.cos(cues.coneHalfAngleDegrees * DEG);

    for (const t of this.tracked.values()) {
      if (!t.active) continue;
      const dx = t.situation.x - view.x;
      const dz = t.situation.z - view.z;
      const dist = Math.hypot(dx, dz);

      this.tryClue(t, dist);
      if (t.noticed) continue;

      const range = cues.noticeRadius * (t.def.rangeScale ?? 1);
      const facing = dist <= AT_IT_METRES || (dx * fx + dz * fz) / dist >= cosCone;
      if (dist <= range && facing) {
        t.dwell += dt;
        if (t.dwell >= cues.dwellSeconds) this.markNoticed(t, cues);
      } else {
        // Looking away lets it slip from mind, a little faster than it built up.
        t.dwell = Math.max(0, t.dwell - dt * 2);
      }
    }

    this.buildMarkers(view, cues);
  }

  /** A new run: forget everything that was going on and everything that was noticed. */
  reset(): void {
    this.tracked.clear();
    this.noticedCats.clear();
    this.markerList.length = 0;
    this.scratch.length = 0;
    this.elapsed = 0;
    this.sinceScan = 0;
    this.lastLineAt = -Infinity;
    this.lastClueAt = -Infinity;
    this.events.emit('reset', {});
  }

  dispose(): void {
    this.tracked.clear();
    this.events.clear();
  }

  // ---------------------------------------------------------------- internals

  private scan(interval: number): void {
    const world = this.readWorld();
    const found = this.scratch;
    found.length = 0;
    for (const def of this.definitions) def.detect(world, this.tuning, found);

    const seen = new Set<string>();
    for (const s of found) {
      seen.add(s.id);
      const def = this.definitions.find((d) => d.id === s.definitionId);
      if (!def) continue;
      let t = this.tracked.get(s.id);
      if (!t) {
        t = { situation: s, def, presence: 0, absent: 0, active: false, dwell: 0, noticed: false, noticedAt: 0, clued: false };
        this.tracked.set(s.id, t);
      }
      t.situation = s; // positions move (people walk), so keep the latest
      t.absent = 0;
      t.presence += interval;
      if (!t.active && t.presence >= this.tuning.startDelaySeconds) {
        t.active = true;
        this.events.emit('situationStarted', { situationId: s.id, category: s.category });
      }
    }

    for (const [id, t] of this.tracked) {
      if (seen.has(id)) continue;
      t.absent += interval;
      // A break before it ever counted starts it over; a break that outlasts the grace ends it.
      if (!t.active) t.presence = 0;
      if (t.absent >= this.tuning.endGraceSeconds) {
        this.tracked.delete(id);
        if (t.active) this.events.emit('situationEnded', { situationId: id, category: t.situation.category, wasNoticed: t.noticed });
      }
    }
    found.length = 0;
  }

  private markNoticed(t: Tracked, cues: ObservationCues): void {
    t.noticed = true;
    t.noticedAt = this.elapsed;
    this.noticedCats.add(t.situation.category);
    let line: NoticedEvent['line'] = null;
    if (cues.contextLine && this.elapsed - this.lastLineAt >= this.tuning.minLineGapSeconds) {
      line = t.def.noticeKey;
      this.lastLineAt = this.elapsed;
    }
    const s = t.situation;
    this.events.emit('noticed', { situationId: s.id, definitionId: s.definitionId, category: s.category, x: s.x, z: s.z, severity: s.severity, line });
  }

  private tryClue(t: Tracked, dist: number): void {
    if (t.clued || t.def.clues.length === 0) return;
    if (dist > this.tuning.clueRadius) return;
    if (this.elapsed - this.lastClueAt < this.tuning.clueGapSeconds) return;
    const item = t.def.clues[Math.floor(this.random() * t.def.clues.length) % t.def.clues.length]!;
    if (!this.deliverClue(t.situation, item)) return; // nobody could say it just now; try again soon
    t.clued = true;
    this.lastClueAt = this.elapsed;
    this.events.emit('clueSpoken', { situationId: t.situation.id, category: t.situation.category, clueId: item.id });
  }

  private buildMarkers(view: PlayerView, cues: ObservationCues): void {
    const out = this.markerList;
    out.length = 0;
    if (cues.marker === 'none') return;
    const candidates: { m: ObservationMarker; d: number }[] = [];
    for (const t of this.tracked.values()) {
      if (!t.active || !t.def.marker) continue;
      const d = Math.hypot(t.situation.x - view.x, t.situation.z - view.z);
      let strength = 0;
      if (cues.marker === 'strong') {
        if (d <= this.tuning.strongMarkerRange) strength = 1;
      } else if (t.noticed) {
        const age = (this.elapsed - t.noticedAt) / this.tuning.briefMarkerSeconds;
        if (age < 1) strength = 1 - age * age;
      }
      if (strength <= 0) continue;
      candidates.push({ m: { id: t.situation.id, category: t.situation.category, x: t.situation.x, z: t.situation.z, strength }, d });
    }
    candidates.sort((a, b) => a.d - b.d);
    for (const c of candidates.slice(0, this.tuning.maxMarkers)) out.push(c.m);
  }
}
