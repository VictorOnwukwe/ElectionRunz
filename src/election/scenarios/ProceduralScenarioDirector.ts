import { TypedEmitter } from '../../core/TypedEmitter';
import type { TranslationKey } from '../../core/i18n/translations';
import type { Civilian, Point2 } from '../../npc/Civilian';
import type { PollingPopulationDirector } from '../../npc/PollingPopulationDirector';
import { getPollingStationPoses, type PollingStationPoses } from '../../world/markers';
import type { AssistanceCategory } from '../assistance/assistanceRequests';
import type { VoterAssistance } from '../assistance/VoterAssistance';
import type { QueueSystem } from '../queue/QueueSystem';
import { SCENARIO_DEFINITIONS } from './scenarioDefinitions';
import {
  SCENARIO_IDS,
  type RolledScenarioId,
  type ScenarioContext,
  type ScenarioDefinition,
  type ScenarioId,
  type ScenarioInstance,
  type ScenarioTuning,
} from './scenarioTypes';

export interface ScenarioEvents {
  started: { readonly instanceId: string; readonly scenarioId: ScenarioId; readonly civilianId: string | null };
  ended: {
    readonly instanceId: string;
    readonly scenarioId: ScenarioId;
    readonly helped: boolean;
    readonly reason: 'done' | 'gone' | 'reset';
  };
  /** A voter is waiting to be helped. The game makes them talk-to-able at this spot. */
  situationStarted: { readonly requestId: string; readonly scenarioId: ScenarioId; readonly x: number; readonly z: number; readonly radius: number };
  situationEnded: { readonly requestId: string };
  /** A short line from the officials. `x`/`z` say where it happened, for "only if the player is near". */
  notice: { readonly key: TranslationKey; readonly x: number | null; readonly z: number | null };
  /** Voters in a delay grumble a little. */
  mood: { readonly kind: 'frustration' };
  /** An ignored case brought the next one forward (difficulty-dependent knock-on). */
  secondaryIssue: { readonly afterScenarioId: ScenarioId };
  cutoffChanged: { readonly closed: boolean };
}

/**
 * Pressure from the difficulty profile, read live. The director never sees the level name; it only scales
 * rates, gaps, overlap and timing. Per-case limits and the cases' outcomes are unaffected.
 */
export interface ScenarioPressure {
  readonly incidentRateMultiplier: number;
  readonly incidentCooldownMultiplier: number;
  readonly maxConcurrentIncidents: number;
  readonly overlapChance: number;
  readonly overlapMinGapSeconds: number;
  readonly interactionTimeAllowance: number;
  readonly frustrationIntervalSeconds: number;
  readonly secondaryIssueChance: number;
  readonly npcCooperation: number;
}

/** Act 1's original behaviour: one case at a time, baseline rates. Used when no difficulty is supplied. */
export const NEUTRAL_SCENARIO_PRESSURE: ScenarioPressure = {
  incidentRateMultiplier: 1,
  incidentCooldownMultiplier: 1,
  maxConcurrentIncidents: 1,
  overlapChance: 0,
  overlapMinGapSeconds: 20,
  interactionTimeAllowance: 1,
  frustrationIntervalSeconds: 5,
  secondaryIssueChance: 0,
  npcCooperation: 1,
};

export interface ProceduralScenarioDirectorOptions {
  readonly queue: QueueSystem;
  readonly population: PollingPopulationDirector;
  readonly assistance: VoterAssistance;
  readonly tuning: ScenarioTuning;
  readonly stations?: PollingStationPoses;
  readonly random?: () => number;
  /** True while the player is free to notice a case: past the tutorial, no card covering the screen. */
  readonly canStart: () => boolean;
  readonly pressure?: () => ScenarioPressure;
}

export type TriggerResult =
  | { readonly ok: true; readonly started: boolean }
  | { readonly ok: false; readonly reason: 'busy' | 'already_active' | 'unknown' };

export interface ScenarioSnapshot {
  readonly armed: ScenarioId | null;
  readonly active: readonly { readonly scenario: ScenarioId; readonly civilianId: string | null; readonly phase: string; readonly waitLeft: number }[];
  readonly cutoff: boolean;
  readonly quietLeft: number;
  readonly nextRollIn: number;
}

const REQUEST_RADIUS = 2.2;
/** After an ignored case knocks on, the next roll can come this soon. */
const SECONDARY_ISSUE_GAP_SECONDS = 6;

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
}
const NPC_CASES = new Set<ScenarioId>([
  'wrong_polling_unit',
  'queue_signage_confusion',
  'priority_assistance',
  'fingerprint_fallback',
  'spoiled_ballot',
  'phone_in_cubicle',
]);

/**
 * Rolls, starts and finishes the polling unit's procedural cases. It sits on top of the Prompt 20
 * assistance framework (it registers requests there; it has no dialogue or UI of its own) and works with
 * the autonomous population: a case borrows one voter at a time and gives them back when it is done.
 *
 * Frequency (all in `tuning`, never in NPC code): a quiet opening, then a roll every so often that only
 * sometimes starts a case; one case at a time; a gap between any two cases, a longer gap per category,
 * a cooldown and a run limit per case, and never the same voter twice.
 */
export class ProceduralScenarioDirector {
  readonly events = new TypedEmitter<ScenarioEvents>();

  private readonly queue: QueueSystem;
  private readonly population: PollingPopulationDirector;
  private readonly assistance: VoterAssistance;
  private readonly tuning: ScenarioTuning;
  private readonly ctx: ScenarioContext;
  private readonly random: () => number;
  private readonly canStart: () => boolean;
  private readonly pressure: () => ScenarioPressure;
  private sinceLastStart = Number.POSITIVE_INFINITY;

  private readonly instances: ScenarioInstance[] = [];
  private armed: { def: ScenarioDefinition; left: number } | null = null;
  private counter = 0;
  private quietLeft: number;
  private rollLeft: number;
  private globalCooldown = 0;
  private readonly categoryCooldown = new Map<AssistanceCategory, number>();
  private readonly caseCooldown = new Map<ScenarioId, number>();
  private readonly runCount = new Map<ScenarioId, number>();
  private readonly usedCivilians = new Set<string>();
  private readonly unsubscribe: (() => void)[] = [];

  constructor(options: ProceduralScenarioDirectorOptions) {
    this.queue = options.queue;
    this.population = options.population;
    this.assistance = options.assistance;
    this.tuning = options.tuning;
    this.random = options.random ?? Math.random;
    this.canStart = options.canStart;
    this.pressure = options.pressure ?? (() => NEUTRAL_SCENARIO_PRESSURE);
    this.quietLeft = this.tuning.openingQuietSeconds;
    this.rollLeft = this.nextRollInterval();
    this.ctx = {
      queue: this.queue,
      population: this.population,
      stations: options.stations ?? getPollingStationPoses(),
      tuning: this.tuning,
      random: this.random,
      responseDelay: () => 1 + (1 - clamp01(this.pressure().npcCooperation)) * 1.5,
      notice: (key, at) => this.events.emit('notice', { key, x: at?.x ?? null, z: at?.z ?? null }),
      isGone: (civ) => civ.state === 'departed' || !this.population.civilians.includes(civ),
    };

    this.unsubscribe.push(
      this.assistance.events.on('helped', ({ id, dynamic }) => {
        if (!dynamic) return;
        const inst = this.instances.find((i) => i.requestId === id);
        if (!inst || inst.phase !== 'waiting') return;
        inst.helped = true;
        this.startResolving(inst, true);
      }),
    );
  }

  // ---- queries -----------------------------------------------------------

  get isIdle(): boolean {
    return this.instances.length === 0 && this.armed === null;
  }

  snapshot(): ScenarioSnapshot {
    return {
      armed: this.armed?.def.id ?? null,
      active: this.instances.map((i) => ({
        scenario: i.def.id,
        civilianId: i.civ?.id ?? null,
        phase: i.phase,
        waitLeft: Math.max(0, i.waitLeft),
      })),
      cutoff: this.queue.isClosed,
      quietLeft: Math.max(0, this.quietLeft),
      nextRollIn: Math.max(0, this.rollLeft),
    };
  }

  /** Where each waiting voter stands now, so a marker can float over them. */
  markerTargets(): readonly { readonly id: string; readonly x: number; readonly z: number }[] {
    const out: { id: string; x: number; z: number }[] = [];
    for (const i of this.instances) {
      if (i.phase === 'waiting' && i.requestId && i.civ) out.push({ id: i.requestId, x: i.civ.x, z: i.civ.z });
    }
    return out;
  }

  /** The voter currently owned by a case, if any. */
  civilianIn(scenario: ScenarioId): Civilian | null {
    return this.instances.find((i) => i.def.id === scenario)?.civ ?? null;
  }

  // ---- simulation --------------------------------------------------------

  update(dt: number): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;

    this.tickCooldowns(dt);
    const free = this.canStart();
    if (free && this.quietLeft > 0) this.quietLeft -= dt;

    for (const inst of [...this.instances]) this.advance(inst, dt);

    if (this.armed) {
      this.armed.left -= dt;
      const civ = this.findEligible(this.armed.def);
      if (civ || NPC_CASES.has(this.armed.def.id) === false) {
        const def = this.armed.def;
        this.armed = null;
        this.start(def, civ);
      } else if (this.armed.left <= 0) {
        this.armed = null;
      }
    }

    if (this.tuning.enabled && free && this.quietLeft <= 0 && this.armed === null && this.roomForAnother()) {
      this.rollLeft -= dt;
      if (this.rollLeft <= 0) {
        this.rollLeft = this.nextRollInterval();
        const p = this.pressure();
        const chance = Math.min(1, this.tuning.triggerProbability * Math.max(0, p.incidentRateMultiplier));
        // While one case is running, whether a second may join it is decided by the overlap chance alone.
        const go = this.instances.length === 0 ? this.random() < chance : this.random() < p.overlapChance;
        if (go) this.roll();
      }
    }
  }

  // ---- debug / explicit triggers ----------------------------------------

  /**
   * Starts a case now, ignoring chance, quiet time and cooldowns (but still one case at a time, and still
   * needing a suitable voter: if there is none it waits for one and nudges the polling unit to produce one).
   */
  trigger(id: string): TriggerResult {
    const def = (SCENARIO_DEFINITIONS as Record<string, ScenarioDefinition | undefined>)[id];
    if (!def || !(SCENARIO_IDS as readonly string[]).includes(id)) return { ok: false, reason: 'unknown' };

    if (def.id === 'queue_cutoff') {
      if (this.queue.isClosed) return { ok: false, reason: 'already_active' };
      def.begin(null, this.ctx);
      this.events.emit('cutoffChanged', { closed: true });
      return { ok: true, started: true };
    }

    if (this.instances.some((i) => i.def.id === def.id)) return { ok: false, reason: 'already_active' };
    if (this.instances.length >= this.maxConcurrent()) return { ok: false, reason: 'busy' };
    this.armed = null;

    if (!NPC_CASES.has(def.id)) {
      this.start(def, null);
      return { ok: true, started: true };
    }
    const civ = this.findEligible(def);
    if (civ) {
      this.start(def, civ);
      return { ok: true, started: true };
    }
    this.armed = { def, left: this.tuning.armTimeoutSeconds * 2 };
    this.nudge(def);
    return { ok: true, started: false };
  }

  triggerWrongPollingUnit(): TriggerResult {
    return this.trigger('wrong_polling_unit');
  }
  triggerSignageConfusion(): TriggerResult {
    return this.trigger('queue_signage_confusion');
  }
  triggerPriorityAssistance(): TriggerResult {
    return this.trigger('priority_assistance');
  }
  triggerFingerprintFallback(): TriggerResult {
    return this.trigger('fingerprint_fallback');
  }
  triggerSpoiledBallot(): TriggerResult {
    return this.trigger('spoiled_ballot');
  }
  triggerPhoneInCubicle(): TriggerResult {
    return this.trigger('phone_in_cubicle');
  }
  triggerBvasMalfunction(): TriggerResult {
    return this.trigger('bvas_malfunction');
  }
  triggerQueueCutoff(): TriggerResult {
    return this.trigger('queue_cutoff');
  }

  /** Reopens the line after a demo cutoff. */
  clearQueueCutoff(): void {
    if (!this.queue.isClosed) return;
    SCENARIO_DEFINITIONS.queue_cutoff.cleanup(undefined as never, this.ctx);
    this.events.emit('cutoffChanged', { closed: false });
  }

  /** Gives everyone back and forgets everything: instances, requests, cooldowns, run counts, cutoff, malfunction. */
  reset(): void {
    for (const inst of [...this.instances]) this.end(inst, 'reset');
    this.armed = null;
    if (this.queue.isClosed) {
      this.queue.reopenQueue();
      this.events.emit('cutoffChanged', { closed: false });
    }
    this.queue.setProgressHeld(false);
    this.globalCooldown = 0;
    this.sinceLastStart = Number.POSITIVE_INFINITY;
    this.categoryCooldown.clear();
    this.caseCooldown.clear();
    this.runCount.clear();
    this.usedCivilians.clear();
    this.quietLeft = this.tuning.openingQuietSeconds;
    this.rollLeft = this.nextRollInterval();
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.instances.length = 0;
    this.armed = null;
    this.events.clear();
  }

  // ---- internals ---------------------------------------------------------

  private nextRollInterval(): number {
    const [lo, hi] = this.tuning.rollIntervalSeconds;
    return lo + this.random() * (hi - lo);
  }

  private maxConcurrent(): number {
    return Math.max(1, Math.floor(this.pressure().maxConcurrentIncidents));
  }

  /** Nothing active and the gap since the last case has passed; or an overlap is allowed and its shorter gap has passed. */
  private roomForAnother(): boolean {
    const n = this.instances.length;
    if (n === 0) return this.globalCooldown <= 0;
    return n < this.maxConcurrent() && this.sinceLastStart >= this.pressure().overlapMinGapSeconds;
  }

  private tickCooldowns(dt: number): void {
    this.sinceLastStart += dt;
    this.globalCooldown = Math.max(0, this.globalCooldown - dt);
    for (const [k, v] of this.categoryCooldown) this.categoryCooldown.set(k, Math.max(0, v - dt));
    for (const [k, v] of this.caseCooldown) this.caseCooldown.set(k, Math.max(0, v - dt));
  }

  /** Picks a case by weight among those not at their limit or on cooldown, then waits for a suitable voter. */
  private roll(): void {
    const candidates: { def: ScenarioDefinition; weight: number }[] = [];
    for (const id of SCENARIO_IDS) {
      if (id === 'queue_cutoff') continue;
      const rid = id as RolledScenarioId;
      const tune = this.tuning.cases[rid];
      const def = SCENARIO_DEFINITIONS[id];
      if (!(tune.weight > 0)) continue;
      if ((this.runCount.get(id) ?? 0) >= tune.perRun) continue;
      if ((this.caseCooldown.get(id) ?? 0) > 0) continue;
      if ((this.categoryCooldown.get(def.category) ?? 0) > 0) continue;
      candidates.push({ def, weight: tune.weight });
    }
    if (candidates.length === 0) return;
    let pick = this.random() * candidates.reduce((sum, c) => sum + c.weight, 0);
    let chosen = candidates[0]!;
    for (const c of candidates) {
      pick -= c.weight;
      if (pick <= 0) {
        chosen = c;
        break;
      }
    }
    this.armed = { def: chosen.def, left: this.tuning.armTimeoutSeconds };
  }

  private findEligible(def: ScenarioDefinition): Civilian | null {
    if (!def.eligible) return null;
    for (const civ of this.population.civilians) {
      if (civ.exception || civ.isHeld || civ.state === 'departed') continue;
      if (this.usedCivilians.has(civ.id)) continue;
      if (def.eligible(civ, this.ctx)) return civ;
    }
    return null;
  }

  /** Debug only: get the polling unit to produce a suitable voter sooner. */
  private nudge(def: ScenarioDefinition): void {
    switch (def.id) {
      case 'wrong_polling_unit':
      case 'queue_signage_confusion':
      case 'priority_assistance':
        this.population.forceArrival(true);
        break;
      default: {
        const front = this.queue.order[0];
        if (front && front !== 'player') this.queue.releaseFront();
      }
    }
  }

  private start(def: ScenarioDefinition, civ: Civilian | null): ScenarioInstance | null {
    const bound = NPC_CASES.has(def.id);
    if (bound && !civ) return null;
    const instanceId = `scn_${++this.counter}`;
    if (civ) civ.exception = { scenarioId: def.id, instanceId };

    const spot = def.begin(civ, this.ctx);
    if (bound && !spot) {
      if (civ) civ.exception = null;
      return null;
    }

    const tune = this.tuningFor(def.id);
    const requestId = def.keys && spot ? `${instanceId}:${def.id}` : null;
    const inst: ScenarioInstance = {
      instanceId,
      def,
      civ,
      requestId,
      phase: 'waiting',
      helped: false,
      // Difficulty changes how long a voter waits for help; equipment trouble lasts as long as it lasts.
      waitLeft: (tune?.waitSeconds ?? 0) * (def.keys ? Math.max(0.3, this.pressure().interactionTimeAllowance) : 1),
      step: 'waiting',
      timer: 0,
    };
    this.instances.push(inst);
    if (civ) this.usedCivilians.add(civ.id);
    this.runCount.set(def.id, (this.runCount.get(def.id) ?? 0) + 1);
    const gap = Math.max(0.2, this.pressure().incidentCooldownMultiplier);
    this.globalCooldown = this.tuning.globalCooldownSeconds * gap;
    this.categoryCooldown.set(def.category, this.tuning.categoryCooldownSeconds * gap);
    if (tune) this.caseCooldown.set(def.id, tune.cooldownSeconds * gap);
    this.sinceLastStart = 0;

    if (requestId && def.keys && spot) {
      this.assistance.register({
        id: requestId,
        category: def.category,
        x: spot.x,
        z: spot.z,
        radius: REQUEST_RADIUS,
        speakerKey: def.keys.speaker,
        situationKey: def.keys.situation,
        askKey: def.keys.ask,
        helpKey: def.keys.help,
        resultKey: def.keys.result,
        civicDelta: tune?.civicDelta ?? 0,
      });
      this.events.emit('situationStarted', { requestId, scenarioId: def.id, x: spot.x, z: spot.z, radius: REQUEST_RADIUS });
    }
    this.events.emit('started', { instanceId, scenarioId: def.id, civilianId: civ?.id ?? null });
    return inst;
  }

  private tuningFor(id: ScenarioId): { waitSeconds: number; cooldownSeconds: number; civicDelta: number } | null {
    return id === 'queue_cutoff' ? null : this.tuning.cases[id as RolledScenarioId];
  }

  private advance(inst: ScenarioInstance, dt: number): void {
    if (inst.civ && this.ctx.isGone(inst.civ) && inst.phase === 'waiting') {
      this.end(inst, 'gone');
      return;
    }
    if (inst.phase === 'waiting') {
      // A conversation in progress holds the clock; otherwise the case waits only so long, then the officials handle it.
      const talking = inst.requestId !== null && this.assistance.activeRequestId === inst.requestId;
      if (!talking) {
        const before = inst.waitLeft;
        inst.waitLeft -= dt;
        // Equipment trouble: voters in the line grumble now and then.
        const every = Math.max(1, this.pressure().frustrationIntervalSeconds);
        if (!inst.requestId && Math.floor(before / every) !== Math.floor(inst.waitLeft / every) && inst.waitLeft > 1) {
          this.events.emit('mood', { kind: 'frustration' });
        }
        if (inst.waitLeft <= 0) this.startResolving(inst, false);
      }
      return;
    }
    if (inst.def.tick(inst, this.ctx, dt)) this.end(inst, 'done');
    else if (inst.civ && this.ctx.isGone(inst.civ) && inst.step !== 'leaving') this.end(inst, 'gone');
  }

  private startResolving(inst: ScenarioInstance, helped: boolean): void {
    inst.phase = 'resolving';
    inst.helped = helped;
    this.withdrawRequest(inst);
    inst.def.resolve(inst, this.ctx, helped);
    // Less cooperative crowds: even a helped voter sometimes stays a little grumpy (chatter only).
    if (helped && this.random() < (1 - clamp01(this.pressure().npcCooperation)) * 0.6) {
      this.events.emit('mood', { kind: 'frustration' });
    }
  }

  private withdrawRequest(inst: ScenarioInstance): void {
    if (inst.requestId === null) return;
    this.assistance.unregister(inst.requestId);
    this.events.emit('situationEnded', { requestId: inst.requestId });
  }

  private end(inst: ScenarioInstance, reason: 'done' | 'gone' | 'reset'): void {
    const idx = this.instances.indexOf(inst);
    if (idx < 0) return;
    this.instances.splice(idx, 1);
    if (inst.phase === 'waiting') this.withdrawRequest(inst);
    inst.def.cleanup(inst, this.ctx);
    if (inst.civ && inst.civ.exception?.instanceId === inst.instanceId) inst.civ.exception = null;
    this.events.emit('ended', { instanceId: inst.instanceId, scenarioId: inst.def.id, helped: inst.helped, reason });
    // An ignored problem can bring the next one forward. Per-run limits and case cooldowns still apply.
    if (reason === 'done' && !inst.helped && inst.requestId && this.random() < this.pressure().secondaryIssueChance) {
      this.globalCooldown = Math.min(this.globalCooldown, SECONDARY_ISSUE_GAP_SECONDS);
      this.rollLeft = Math.min(this.rollLeft, SECONDARY_ISSUE_GAP_SECONDS);
      this.events.emit('mood', { kind: 'frustration' });
      this.events.emit('secondaryIssue', { afterScenarioId: inst.def.id });
    }
  }
}

export type { Point2 };
