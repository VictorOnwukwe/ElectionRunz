import { TypedEmitter } from '../core/TypedEmitter';
import { INVESTIGATION_SNAPSHOT_VERSION, type InvestigationSnapshotV1 } from './contracts';
import { EMPTY_INVESTIGATION, type InvestigationRuntime } from './InvestigationRuntime';
import {
  generateScenario,
  isValidRunSeed,
  type CastCandidate,
  type GeneratedScenario,
  type GenerateOptions,
  type ScenarioIssue,
  type ScenarioTiming,
} from './ScenarioGenerator';
import { SCHEDULE_PRESETS, type VariantTemplateId } from './scenarioPools';

/**
 * What a checkpoint carries for the investigation (optional field, save schema v1). Seed and variant are enough to
 * rebuild the same scenario without a reroll; the snapshot (Act 2 only) adds what the player has learned.
 * Never contains ballot choice or anything about real people.
 */
export interface PersistedInvestigation {
  readonly seed: string;
  readonly variantId: string;
  readonly revision: number;
  readonly snapshot?: InvestigationSnapshotV1;
}

/** Shape check for data read back from storage. Unknown extra fields are dropped by the caller. */
export function isPersistedInvestigation(v: unknown): v is PersistedInvestigation {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  if (!isValidRunSeed(p.seed) || typeof p.variantId !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(p.variantId)) return false;
  if (typeof p.revision !== 'number' || !Number.isInteger(p.revision) || p.revision < 0) return false;
  if (p.snapshot !== undefined) {
    const s = p.snapshot as Record<string, unknown> | null;
    if (!s || typeof s !== 'object' || s.version !== INVESTIGATION_SNAPSHOT_VERSION) return false;
  }
  return true;
}

export interface ScenarioSessionDeps {
  readonly runtime: InvestigationRuntime;
  /** People present at run start, read from the roster (public identity only). */
  readonly people: () => { readonly candidates: readonly CastCandidate[]; readonly officials: readonly CastCandidate[] };
  /** The population's existing post-vote intention API (Prompt 41). */
  readonly forceIntention: (bodyId: string, intention: 'long_stay' | 'leave_and_return', options: { dwellSeconds?: number; returnAtSeconds?: number }) => void;
  readonly timing: ScenarioTiming;
  readonly hasTextKey?: GenerateOptions['hasTextKey'];
}

export interface ScenarioSessionEvents {
  generated: { readonly scenario: GeneratedScenario };
  failed: { readonly seed: string; readonly issues: readonly ScenarioIssue[] };
  activated: Record<string, never>;
}

/**
 * The investigation scenario owner for one run. It generates the scenario from the run seed when the run begins
 * (people are cast and their schedules handed to the population before anyone votes), and hands the content to the
 * investigation runtime when Act 2 starts. It owns seed, variant and revision; the runtime owns evidence and
 * objectives. Hidden state stays here and in the runtime; the player-facing view is still only `runtime.journal()`.
 */
export class ScenarioSession {
  readonly events = new TypedEmitter<ScenarioSessionEvents>();
  private current: GeneratedScenario | null = null;
  private active = false;
  private issues: readonly ScenarioIssue[] = [];
  private seedValue: string | null = null;

  constructor(private readonly deps: ScenarioSessionDeps) {}

  get seed(): string | null {
    return this.seedValue;
  }

  /** Development diagnostics only: the hidden assignment. Never pass to player-facing UI. */
  get generated(): GeneratedScenario | null {
    return this.current;
  }

  get lastIssues(): readonly ScenarioIssue[] {
    return this.issues;
  }

  get isActive(): boolean {
    return this.active;
  }

  /**
   * Starts a run: generates from `seed` (or runs `variantId` when a save or the dev selector names it), then applies
   * the cast's schedules. The runtime stays empty until `activate()`. A seed that cannot produce a valid scenario
   * leaves the investigation inert (and reports why) rather than running a broken one.
   */
  begin(seed: string, variantId?: VariantTemplateId): boolean {
    this.deactivate();
    this.seedValue = seed;
    const { candidates, officials } = this.deps.people();
    const result = generateScenario(seed, candidates, officials, { ...this.deps.timing, variantId, hasTextKey: this.deps.hasTextKey });
    if (!result.ok) {
      this.current = null;
      this.issues = result.issues;
      this.events.emit('failed', { seed, issues: result.issues });
      return false;
    }
    this.current = result.scenario;
    this.issues = [];
    for (const b of result.scenario.cast) {
      const preset = SCHEDULE_PRESETS[b.schedule];
      if (preset.intention === 'natural') continue;
      this.deps.forceIntention(b.bodyId, preset.intention, { dwellSeconds: preset.dwellSeconds, returnAtSeconds: preset.returnAtSeconds });
    }
    this.events.emit('generated', { scenario: result.scenario });
    return true;
  }

  /** Act 2 began (or a saved Act 2 run resumed): the runtime gets the generated content. Idempotent. */
  activate(): boolean {
    if (!this.current || this.active) return this.active;
    this.deps.runtime.load(this.current.content, this.current.scenario);
    this.active = true;
    this.events.emit('activated', {});
    return true;
  }

  /** Puts back what the player had learned. Refused (false) for another seed or variant: nothing is rerolled. */
  restore(saved: PersistedInvestigation | undefined): boolean {
    if (!this.active || !saved?.snapshot || saved.seed !== this.seedValue) return false;
    return this.deps.runtime.restore(saved.snapshot);
  }

  /** For the checkpoint. The snapshot is included only once Act 2 has started. */
  persisted(): PersistedInvestigation | null {
    if (!this.seedValue) return null;
    const scenario = this.active ? this.deps.runtime.scenarioState : this.current?.scenario;
    const snapshot = this.active ? this.deps.runtime.snapshot() : null;
    return {
      seed: this.seedValue,
      // 'unavailable' (no valid scenario for this seed) regenerates the same way on resume: inert again, never rerolled.
      variantId: scenario?.variantId ?? this.current?.templateId ?? 'unavailable',
      revision: scenario?.revision ?? 0,
      ...(snapshot ? { snapshot } : {}),
    };
  }

  /** Empties the runtime (before a new run). The seed and generated scenario are replaced by the next `begin`. */
  deactivate(): void {
    if (this.active) this.deps.runtime.load(EMPTY_INVESTIGATION, null);
    this.active = false;
  }

  dispose(): void {
    this.deactivate();
    this.events.clear();
  }
}
