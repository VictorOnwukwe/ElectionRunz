import { TypedEmitter } from '../TypedEmitter';
import type { StorageAdapter } from '../settings/SettingsStore';
import { MemoryStorage, SafeLocalStorage } from '../settings/SettingsStore';
import type { Act1Phase, Act2Phase } from '../../election/acts';
import { ACT1_PHASES, isPhaseOf } from '../../election/acts';
import { isPersistedInvestigation, type PersistedInvestigation } from '../../investigation/ScenarioSession';
import { sanitisePhoneSnapshot, type PhoneSnapshot } from '../../ui/phone/PhoneInbox';

export const CHECKPOINT_STORAGE_KEY = 'election_day_checkpoint_v1';
export const CURRENT_SAVE_SCHEMA_VERSION = 1;

export type CheckpointSpawnId = 'player_spawn' | 'accreditation_point' | 'ballot_collection_point' | 'voting_booth_point' | 'ballot_deposit_point';

/**
 * Persistable gameplay state for Act 1 checkpoints.
 * Never stores Three.js object references, DOM nodes, or party choices after ballot deposit.
 */
/** Acts a checkpoint can belong to, with their phases. A later act adds a row here, without a schema bump. */
export type CheckpointProgress =
  | { readonly act: 'act1_vote'; readonly phase: Act1Phase }
  | { readonly act: 'act2_polling'; readonly phase: Act2Phase };

export type CheckpointAct = CheckpointProgress['act'];
const CHECKPOINT_ACTS: readonly CheckpointAct[] = ['act1_vote', 'act2_polling'];

export interface CheckpointFields {
  readonly isAccredited: boolean;
  readonly hasBallot: boolean;
  readonly hasSelectedVote: boolean;
  readonly hasVoted: boolean;
  readonly spawnId: CheckpointSpawnId;
  /** Transient selection retained only between voting booth and deposit. Cleared once deposited or run ends. */
  readonly pendingPartyId?: string | null;
  /**
   * Act 2 only: Polling Unit Readiness per dimension (plain numbers). Absent in Act 1 saves and in
   * saves written before readiness existed; the readiness service validates and clamps it on restore.
   */
  readonly readiness?: Readonly<Record<string, number>>;
  /** Fictional election-clock seconds elapsed when saved. Absent in older saves (the clock then starts fresh). */
  readonly clockSeconds?: number;
  /**
   * Run seed, investigation variant and revision (every act), plus what the player has learned (Act 2 only).
   * Absent in older saves: the run then gets a fresh seed. Optional and additive, so the schema stays v1.
   */
  readonly investigation?: PersistedInvestigation;
  /**
   * Act 2 only (Prompt 44): the phone's messages, their read state and the seen keys that stop a message repeating.
   * Player-known text keys only; never a ballot choice. Absent in older saves (the phone then starts empty).
   */
  readonly phone?: PhoneSnapshot;
  readonly timestamp: number;
}

/**
 * Persistable gameplay state for checkpoints.
 * Never stores Three.js object references, DOM nodes, or party choices after ballot deposit.
 * Saves written before `act` existed are Act 1; saves from an act this build does not know are dropped.
 * Any save past Act 1 is a voted save (accredited, voted, no ballot in hand, no party id).
 */
export type PersistedGameplayState = CheckpointProgress & CheckpointFields;

/** What callers pass to `save()`: `act` defaults to Act 1, and the timestamp is added here. */
export type CheckpointInput = Omit<CheckpointFields, 'timestamp'> &
  ({ readonly act?: 'act1_vote'; readonly phase: Act1Phase } | { readonly act: 'act2_polling'; readonly phase: Act2Phase });

export interface SaveDataV1 {
  readonly version: 1;
  readonly gameplay: PersistedGameplayState | null;
}

export interface CheckpointEvents {
  saved: { readonly state: PersistedGameplayState };
  cleared: Record<string, never>;
}

export interface CheckpointStoreOptions {
  storage?: StorageAdapter;
  storageKey?: string;
}

export function isValidCheckpointPhase(phase: unknown): phase is Act1Phase {
  return typeof phase === 'string' && (ACT1_PHASES as readonly string[]).includes(phase);
}

export function isValidSpawnId(id: unknown): id is CheckpointSpawnId {
  return (
    id === 'player_spawn' ||
    id === 'accreditation_point' ||
    id === 'ballot_collection_point' ||
    id === 'voting_booth_point' ||
    id === 'ballot_deposit_point'
  );
}

/**
 * Simple, robust Act 1 checkpoint/resume manager.
 * Persists gameplay progress at clear milestones (after setup, after accreditation,
 * after ballot collection, after voting, and after ballot deposit).
 *
 * Privacy rules:
 * - Party choice is transient and never stored beyond ballot deposit or run end.
 *
 * Resilience:
 * - Automatically falls back to null/safe default on schema mismatch, corruption, or missing keys.
 * - Reset clears gameplay checkpoint while preserving user setup (language/appearance).
 */
export class CheckpointStore {
  readonly events = new TypedEmitter<CheckpointEvents>();
  private readonly storage: StorageAdapter;
  private readonly storageKey: string;
  private currentSave: SaveDataV1;
  private clockProvider: (() => number) | null = null;
  private investigationProvider: (() => PersistedInvestigation | null) | null = null;
  private phoneProvider: (() => PhoneSnapshot | null) | null = null;

  constructor(options?: CheckpointStoreOptions) {
    this.storage =
      options?.storage ??
      (typeof window !== 'undefined' && window.localStorage
        ? new SafeLocalStorage()
        : new MemoryStorage());
    this.storageKey = options?.storageKey ?? CHECKPOINT_STORAGE_KEY;
    this.currentSave = this.load();
  }

  get hasCheckpoint(): boolean {
    return this.currentSave.gameplay !== null;
  }

  get state(): PersistedGameplayState | null {
    return this.currentSave.gameplay ? { ...this.currentSave.gameplay } : null;
  }

  /** Every save then carries the election clock's elapsed time, so callers need not pass it. */
  setClockProvider(provider: (() => number) | null): void {
    this.clockProvider = provider;
  }

  /** Every save then carries the run seed / investigation state, so callers need not pass it. */
  setInvestigationProvider(provider: (() => PersistedInvestigation | null) | null): void {
    this.investigationProvider = provider;
  }

  /** Every Act 2 save then carries the phone's messages, so callers need not pass them. */
  setPhoneProvider(provider: (() => PhoneSnapshot | null) | null): void {
    this.phoneProvider = provider;
  }

  save(gameplay: CheckpointInput): boolean {
    const clockSeconds = this.clockProvider?.() ?? gameplay.clockSeconds;
    const investigation = sanitiseInvestigation(this.investigationProvider?.() ?? gameplay.investigation, gameplay.act ?? 'act1_vote');
    const act: CheckpointAct = gameplay.act ?? 'act1_vote';
    if (!isPhaseOf(act, gameplay.phase)) return false;
    // Act 2 is only reached after voting, so its saves always say so. Political privacy guarantee:
    // once the vote is cast, the party id is never stored.
    const voted = act !== 'act1_vote' || !!gameplay.hasVoted;
    const validated = {
      act,
      phase: gameplay.phase,
      isAccredited: (act !== 'act1_vote') || !!gameplay.isAccredited,
      hasBallot: !voted && !!gameplay.hasBallot,
      hasSelectedVote: (act !== 'act1_vote') || !!gameplay.hasSelectedVote,
      hasVoted: voted,
      spawnId: isValidSpawnId(gameplay.spawnId) ? gameplay.spawnId : 'player_spawn',
      pendingPartyId: voted ? null : (gameplay.pendingPartyId ?? null),
      ...(act === 'act2_polling' && gameplay.readiness ? { readiness: numbersOnly(gameplay.readiness) } : {}),
      ...(typeof clockSeconds === 'number' && Number.isFinite(clockSeconds) && clockSeconds >= 0 ? { clockSeconds } : {}),
      ...(investigation ? { investigation } : {}),
      ...(() => {
        const phone = act === 'act2_polling' ? sanitisePhoneSnapshot(this.phoneProvider?.() ?? gameplay.phone) : null;
        return phone ? { phone } : {};
      })(),
      timestamp: Date.now(),
    } as PersistedGameplayState;

    this.currentSave = {
      version: CURRENT_SAVE_SCHEMA_VERSION,
      gameplay: validated,
    };

    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.currentSave));
      this.events.emit('saved', { state: validated });
      return true;
    } catch {
      return false;
    }
  }

  clear(): void {
    this.currentSave = {
      version: CURRENT_SAVE_SCHEMA_VERSION,
      gameplay: null,
    };
    try {
      this.storage.removeItem(this.storageKey);
      this.events.emit('cleared', {});
    } catch {
      // Ignored
    }
  }

  dispose(): void {
    this.events.clear();
  }

  private load(): SaveDataV1 {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) {
      return { version: CURRENT_SAVE_SCHEMA_VERSION, gameplay: null };
    }

    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.version === 1 && parsed.gameplay && typeof parsed.gameplay === 'object') {
          const g = parsed.gameplay;
          // A save from an act this build does not know is dropped, not misread as Act 1.
          const rawAct: unknown = g.act === undefined ? 'act1_vote' : g.act;
          const act = (CHECKPOINT_ACTS as readonly unknown[]).includes(rawAct) ? (rawAct as CheckpointAct) : null;
          if (act && isPhaseOf(act, g.phase) && typeof g.isAccredited === 'boolean') {
            const hasVoted = act !== 'act1_vote' || !!g.hasVoted;
            return {
              version: 1,
              gameplay: {
                act,
                phase: g.phase,
                // (act/phase pair validated just above)
                isAccredited: act !== 'act1_vote' || g.isAccredited,
                hasBallot: !hasVoted && !!g.hasBallot,
                hasSelectedVote: act !== 'act1_vote' || !!g.hasSelectedVote,
                hasVoted,
                spawnId: isValidSpawnId(g.spawnId) ? g.spawnId : 'player_spawn',
                // Privacy: if hasVoted, ensure no partyId is kept
                pendingPartyId: hasVoted ? null : (typeof g.pendingPartyId === 'string' ? g.pendingPartyId : null),
                ...(act === 'act2_polling' && g.readiness && typeof g.readiness === 'object' ? { readiness: numbersOnly(g.readiness) } : {}),
                ...(typeof g.clockSeconds === 'number' && Number.isFinite(g.clockSeconds) && g.clockSeconds >= 0 ? { clockSeconds: g.clockSeconds } : {}),
                ...(() => {
                  const investigation = sanitiseInvestigation(g.investigation, act);
                  return investigation ? { investigation } : {};
                })(),
                ...(() => {
                  const phone = act === 'act2_polling' ? sanitisePhoneSnapshot(g.phone) : null;
                  return phone ? { phone } : {};
                })(),
                timestamp: typeof g.timestamp === 'number' ? g.timestamp : Date.now(),
              },
            };
          }
        }
      }
    } catch {
      // JSON parse error or malformed schema: safe fallback
    }

    return { version: CURRENT_SAVE_SCHEMA_VERSION, gameplay: null };
  }
}

/**
 * Keeps only the known investigation fields. The learned-state snapshot belongs to Act 2; an Act 1 save keeps only
 * seed, variant and revision. A malformed value is dropped (the run then starts a fresh scenario).
 */
function sanitiseInvestigation(v: unknown, act: CheckpointAct): PersistedInvestigation | null {
  if (!isPersistedInvestigation(v)) return null;
  return {
    seed: v.seed,
    variantId: v.variantId,
    revision: v.revision,
    ...(act === 'act2_polling' && v.snapshot ? { snapshot: v.snapshot } : {}),
    ...(act === 'act2_polling' && v.cover ? { cover: v.cover } : {}),
  };
}

/** Keeps only finite numeric entries, so a save can never carry anything else under `readiness`. */
function numbersOnly(o: Readonly<Record<string, unknown>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  return out;
}
