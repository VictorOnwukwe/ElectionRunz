import { TypedEmitter } from '../core/TypedEmitter';
import type { InvestigationDomainEvent, NpcAvailability, NpcProfile } from '../investigation/contracts';
import { hashString, RngStream } from '../investigation/rng';
import type { CrowdMoodState } from '../election/mood/crowdMoodTypes';
import type { Civilian } from './Civilian';

export type NpcRole = 'voter' | 'vendor' | 'local_resident' | 'observer' | 'official';
export interface RoutineWindow { readonly from: number; readonly until: number }
export interface NpcRoutine {
  /** Fictional elapsed seconds, read from ElectionClock. Windows are half-open. */
  readonly windows: readonly RoutineWindow[];
  /** Hold ambient departures during a window (never interrupt the voter lifecycle). */
  readonly protected: boolean;
}
export const NPC_ROUTINES: Readonly<Record<NpcRole, NpcRoutine>> = {
  voter: { windows: [{ from: 0, until: 1800 }, { from: 3600, until: 5400 }], protected: false },
  vendor: { windows: [{ from: 0, until: 3600 }, { from: 4200, until: 14400 }], protected: true },
  local_resident: { windows: [{ from: 0, until: 2400 }, { from: 3000, until: 10800 }], protected: true },
  observer: { windows: [{ from: 0, until: 7200 }, { from: 7800, until: 21600 }], protected: true },
  official: { windows: [{ from: 0, until: 86400 }], protected: true },
};
export interface NpcRecord {
  readonly profile: NpcProfile;
  readonly bodyId: string;
  readonly routine: NpcRoutine;
  readonly availability: NpcAvailability;
}
interface Entry { profile: NpcProfile; bodyId: string; routine: NpcRoutine; availability: NpcAvailability; sequence: number; history: string[] }

/** Run identity is independent of render slots. No knowledge/allegiance lives in this public roster;
 * those remain scenario assignments. Dialogue supplies social events keyed by profile.id. */
export class NpcRoster {
  readonly events = new TypedEmitter<{ changed: InvestigationDomainEvent }>();
  private readonly entries = new Map<string, Entry>();
  private readonly bodies = new Map<string, string>();
  private seedValue: string;
  constructor(seed: string, readonly capacity = 256) { this.seedValue = seed; }
  /** The run seed: part of every logical id and of the personality stream. */
  get seed(): string { return this.seedValue; }
  /** A new run with a new seed: forgets everyone (like `reset`); the population then registers people again. */
  reseed(seed: string): void { this.reset(); this.seedValue = seed; }

  register(bodyId: string, role: NpcRole = 'voter'): string | null {
    const existing = this.bodies.get(bodyId);
    if (existing) return existing;
    if (this.entries.size >= this.capacity) return null;
    const id = `npc:${this.seed}:${this.entries.size + 1}`;
    const rng = new RngStream(hashString(`${this.seed}::npc_assignment::${id}`));
    const profile: NpcProfile = Object.freeze({ id, roleId: role,
      personalityId: rng.pick(['warm', 'reserved', 'direct', 'patient']), scheduleId: role });
    this.entries.set(id, { profile, bodyId, routine: NPC_ROUTINES[role], availability: 'busy', sequence: 0, history: [] });
    this.bodies.set(bodyId, id);
    return id;
  }
  /** Rendering adapters may replace a body without replacing its logical person or social history. */
  rebind(id: string, bodyId: string): void {
    const e = this.entries.get(id);
    if (!e) throw new Error('Unknown NPC');
    const occupied = this.bodies.get(bodyId);
    if (occupied && occupied !== id) throw new Error('Body already bound');
    this.bodies.delete(e.bodyId);
    e.bodyId = bodyId;
    this.bodies.set(bodyId, id);
  }
  get size(): number { return this.entries.size; }
  idForBody(bodyId: string): string | undefined { return this.bodies.get(bodyId); }
  get(id: string): NpcRecord | undefined {
    const e = this.entries.get(id);
    return e && { profile: e.profile, bodyId: e.bodyId, routine: e.routine, availability: e.availability };
  }
  records(): NpcRecord[] { return [...this.entries.keys()].map(id => this.get(id)!); }
  availability = (id: string): NpcAvailability => this.entries.get(id)?.availability ?? 'gone';
  /** Authored source windows plug in here; alternative paths remain the mission's resolveSources contract. */
  setRoutine(id: string, routine: NpcRoutine): void {
    let end = -1;
    for (const w of routine.windows) {
      if (!Number.isFinite(w.from) || !Number.isFinite(w.until) || w.from < 0 || w.from < end || w.until <= w.from) throw new Error('Invalid NPC routine windows');
      end = w.until;
    }
    const e = this.entries.get(id);
    if (!e) throw new Error('Unknown NPC');
    e.routine = Object.freeze({ protected: routine.protected, windows: Object.freeze(routine.windows.map(w => Object.freeze({ ...w }))) });
  }
  present(id: string, now: number): boolean {
    return this.entries.get(id)?.routine.windows.some(w => now >= w.from && now < w.until) ?? false;
  }
  nextWindow(id: string, now: number): number | null {
    return this.entries.get(id)?.routine.windows.find(w => w.from > now)?.from ?? null;
  }
  protectedNow(bodyId: string, now: number): boolean {
    const id = this.idForBody(bodyId);
    return !!id && !!this.entries.get(id)?.routine.protected && this.present(id, now);
  }
  updateBody(c: Civilian, now: number): void {
    const id = this.idForBody(c.id);
    if (!id) return;
    const availability: NpcAvailability = c.state === 'departed'
      ? (this.nextWindow(id, now) !== null ? 'away' : 'gone')
      : c.state === 'voting_privately' ? 'private'
      : c.exception || c.isHeld || c.isMoving || !['loitering', 'socializing', 'staying_to_observe'].includes(c.state) ? 'busy' : 'available';
    this.setAvailability(id, availability, now);
  }
  setAvailability(id: string, availability: NpcAvailability, now: number): void {
    const e = this.entries.get(id);
    if (!e || e.availability === availability) return;
    e.availability = availability;
    this.events.emit('changed', { type: 'npc_availability_changed', npcId: id, availability,
      eventId: `${id}:availability:${++e.sequence}`, atSeconds: now, scenarioRevision: 0 });
  }
  /** Bounded per-run social history; no civic/readiness/cover effects. Replays are idempotent. */
  remember(id: string, eventId: string): void {
    const e = this.entries.get(id);
    if (e && eventId && !e.history.includes(eventId) && e.history.length < 64) e.history.push(eventId);
  }
  memory(id: string): { familiarity: number; eventIds: readonly string[] } {
    const history = this.entries.get(id)?.history ?? [];
    return { familiarity: Math.min(8, history.length), eventIds: [...history] };
  }
  /** Mood is transient and independent of seeded personality, social memory and hidden assignments. */
  socialContext(id: string, mood: CrowdMoodState) {
    const profile = this.entries.get(id)?.profile;
    return profile ? { profile, mood, availability: this.availability(id) } : undefined;
  }
  reset(): void { this.entries.clear(); this.bodies.clear(); }
  dispose(): void { this.reset(); this.events.clear(); }
}
