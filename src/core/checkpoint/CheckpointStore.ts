import { TypedEmitter } from '../TypedEmitter';
import type { StorageAdapter } from '../settings/SettingsStore';
import { MemoryStorage, SafeLocalStorage } from '../settings/SettingsStore';
import type { Act1Phase } from '../../election/acts';
import { ACT1_PHASES } from '../../election/acts';

export const CHECKPOINT_STORAGE_KEY = 'election_day_checkpoint_v1';
export const CURRENT_SAVE_SCHEMA_VERSION = 1;

export type CheckpointSpawnId = 'player_spawn' | 'accreditation_point' | 'ballot_collection_point' | 'voting_booth_point' | 'ballot_deposit_point';

/**
 * Persistable gameplay state for Act 1 checkpoints.
 * Never stores Three.js object references, DOM nodes, or party choices after ballot deposit.
 */
export interface PersistedGameplayState {
  /**
   * The act the checkpoint belongs to. Only Act 1 saves exist so far; a later act widens this
   * (and adds its own fields) without a schema bump. Saves written before this field existed are Act 1.
   */
  readonly act: 'act1_vote';
  readonly phase: Act1Phase;
  readonly isAccredited: boolean;
  readonly hasBallot: boolean;
  readonly hasSelectedVote: boolean;
  readonly hasVoted: boolean;
  readonly spawnId: CheckpointSpawnId;
  /** Transient selection retained only between voting booth and deposit. Cleared once deposited or run ends. */
  readonly pendingPartyId?: string | null;
  readonly timestamp: number;
}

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

  save(gameplay: Omit<PersistedGameplayState, 'timestamp' | 'act'> & { readonly act?: 'act1_vote' }): boolean {
    // Political privacy guarantee: if vote is cast/deposited, never store party ID
    const pendingPartyId = gameplay.hasVoted ? null : (gameplay.pendingPartyId ?? null);

    const validated: PersistedGameplayState = {
      act: 'act1_vote',
      phase: gameplay.phase,
      isAccredited: !!gameplay.isAccredited,
      hasBallot: !!gameplay.hasBallot,
      hasSelectedVote: !!gameplay.hasSelectedVote,
      hasVoted: !!gameplay.hasVoted,
      spawnId: isValidSpawnId(gameplay.spawnId) ? gameplay.spawnId : 'player_spawn',
      pendingPartyId,
      timestamp: Date.now(),
    };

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
          const actOk = g.act === undefined || g.act === 'act1_vote';
          if (actOk && isValidCheckpointPhase(g.phase) && typeof g.isAccredited === 'boolean') {
            const hasVoted = !!g.hasVoted;
            return {
              version: 1,
              gameplay: {
                act: 'act1_vote',
                phase: g.phase,
                isAccredited: g.isAccredited,
                hasBallot: !hasVoted && !!g.hasBallot,
                hasSelectedVote: !!g.hasSelectedVote,
                hasVoted,
                spawnId: isValidSpawnId(g.spawnId) ? g.spawnId : 'player_spawn',
                // Privacy: if hasVoted, ensure no partyId is kept
                pendingPartyId: hasVoted ? null : (typeof g.pendingPartyId === 'string' ? g.pendingPartyId : null),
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
