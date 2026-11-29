import { describe, it, expect, beforeEach } from 'vitest';
import {
  CheckpointStore,
  CHECKPOINT_STORAGE_KEY,
  CURRENT_SAVE_SCHEMA_VERSION,
  isValidCheckpointPhase,
  isValidSpawnId,
} from './CheckpointStore';
import { MemoryStorage } from '../settings/SettingsStore';

describe('CheckpointStore', () => {
  let storage: MemoryStorage;
  let store: CheckpointStore;

  beforeEach(() => {
    storage = new MemoryStorage();
    store = new CheckpointStore({ storage });
  });

  describe('schema and validators', () => {
    it('validates Act 1 phases correctly', () => {
      expect(isValidCheckpointPhase('setup')).toBe(true);
      expect(isValidCheckpointPhase('arrival')).toBe(true);
      expect(isValidCheckpointPhase('queue')).toBe(true);
      expect(isValidCheckpointPhase('accreditation')).toBe(true);
      expect(isValidCheckpointPhase('ballot_received')).toBe(true);
      expect(isValidCheckpointPhase('voting')).toBe(true);
      expect(isValidCheckpointPhase('ballot_cast')).toBe(true);
      expect(isValidCheckpointPhase('complete')).toBe(true);
      expect(isValidCheckpointPhase('invalid_phase')).toBe(false);
      expect(isValidCheckpointPhase(123)).toBe(false);
      expect(isValidCheckpointPhase(null)).toBe(false);
    });

    it('validates spawn IDs correctly', () => {
      expect(isValidSpawnId('player_spawn')).toBe(true);
      expect(isValidSpawnId('accreditation_point')).toBe(true);
      expect(isValidSpawnId('ballot_collection_point')).toBe(true);
      expect(isValidSpawnId('voting_booth_point')).toBe(true);
      expect(isValidSpawnId('ballot_deposit_point')).toBe(true);
      expect(isValidSpawnId('random_marker')).toBe(false);
      expect(isValidSpawnId(null)).toBe(false);
    });
  });

  describe('initial state and saving', () => {
    it('initializes empty when no save exists', () => {
      expect(store.hasCheckpoint).toBe(false);
      expect(store.state).toBeNull();
    });

    it('saves valid gameplay state and persists to storage', () => {
      const stateToSave = {
        phase: 'arrival' as const,
        isAccredited: false,
        hasBallot: false,
        hasSelectedVote: false,
        hasVoted: false,
        spawnId: 'player_spawn' as const,
      };

      let eventFired = false;
      store.events.on('saved', ({ state }) => {
        eventFired = true;
        expect(state.phase).toBe('arrival');
        expect(state.spawnId).toBe('player_spawn');
      });

      const ok = store.save(stateToSave);
      expect(ok).toBe(true);
      expect(eventFired).toBe(true);
      expect(store.hasCheckpoint).toBe(true);

      const loaded = store.state;
      expect(loaded).not.toBeNull();
      expect(loaded?.phase).toBe('arrival');
      expect(loaded?.isAccredited).toBe(false);
      expect(loaded?.hasBallot).toBe(false);
      expect(loaded?.hasVoted).toBe(false);
      expect(loaded?.spawnId).toBe('player_spawn');
      expect(loaded?.timestamp).toBeGreaterThan(0);

      // Verify raw storage content
      const raw = JSON.parse(storage.getItem(CHECKPOINT_STORAGE_KEY)!);
      expect(raw.version).toBe(CURRENT_SAVE_SCHEMA_VERSION);
      expect(raw.gameplay.phase).toBe('arrival');
    });

    it('falls back to default spawnId when an invalid spawnId is provided', () => {
      store.save({
        phase: 'arrival',
        isAccredited: false,
        hasBallot: false,
        hasSelectedVote: false,
        hasVoted: false,
        // @ts-expect-error testing invalid spawnId
        spawnId: 'invalid_marker',
      });

      expect(store.state?.spawnId).toBe('player_spawn');
    });
  });

  describe('political privacy guarantees', () => {
    it('preserves pendingPartyId transiently before voting is completed', () => {
      store.save({
        phase: 'voting',
        isAccredited: true,
        hasBallot: true,
        hasSelectedVote: true,
        hasVoted: false,
        spawnId: 'voting_booth_point',
        pendingPartyId: 'party_progressive',
      });

      expect(store.state?.pendingPartyId).toBe('party_progressive');
    });

    it('strips pendingPartyId once vote is cast/deposited', () => {
      store.save({
        phase: 'ballot_cast',
        isAccredited: true,
        hasBallot: false,
        hasSelectedVote: true,
        hasVoted: true,
        spawnId: 'ballot_deposit_point',
        pendingPartyId: 'party_progressive', // Attempting to persist after vote cast
      });

      expect(store.state?.pendingPartyId).toBeNull();
      expect(store.state?.hasVoted).toBe(true);

      const raw = JSON.parse(storage.getItem(CHECKPOINT_STORAGE_KEY)!);
      expect(raw.gameplay.pendingPartyId).toBeNull();
    });

    it('erases party choice from stale storage if hasVoted is true on reload', () => {
      const tampered = {
        version: 1,
        gameplay: {
          phase: 'ballot_cast',
          isAccredited: true,
          hasBallot: false,
          hasSelectedVote: true,
          hasVoted: true,
          spawnId: 'ballot_deposit_point',
          pendingPartyId: 'party_leak_attempt',
          timestamp: Date.now(),
        },
      };
      storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify(tampered));

      const reloadedStore = new CheckpointStore({ storage });
      expect(reloadedStore.state?.hasVoted).toBe(true);
      expect(reloadedStore.state?.pendingPartyId).toBeNull();
    });
  });

  describe('safe fallback on malformed/stale data', () => {
    it('safely handles non-JSON raw storage', () => {
      storage.setItem(CHECKPOINT_STORAGE_KEY, 'not valid json {{{');
      const s = new CheckpointStore({ storage });
      expect(s.hasCheckpoint).toBe(false);
      expect(s.state).toBeNull();
    });

    it('safely handles outdated or future schema versions', () => {
      storage.setItem(
        CHECKPOINT_STORAGE_KEY,
        JSON.stringify({ version: 2, gameplay: { phase: 'arrival' } }),
      );
      const s = new CheckpointStore({ storage });
      expect(s.hasCheckpoint).toBe(false);
      expect(s.state).toBeNull();
    });

    it('records the act, and reads saves written before the act was recorded as Act 1', () => {
      const s = new CheckpointStore({ storage });
      s.save({ phase: 'complete', isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, spawnId: 'ballot_deposit_point' });
      expect(JSON.parse(storage.getItem(CHECKPOINT_STORAGE_KEY)!).gameplay.act).toBe('act1_vote');

      storage.setItem(
        CHECKPOINT_STORAGE_KEY,
        JSON.stringify({ version: 1, gameplay: { phase: 'complete', isAccredited: true, hasVoted: true, spawnId: 'ballot_deposit_point' } }),
      );
      const old = new CheckpointStore({ storage });
      expect(old.state?.act).toBe('act1_vote');
      expect(old.state?.phase).toBe('complete');
    });

    it('drops a save from an act this build does not know, instead of misreading it as Act 1', () => {
      storage.setItem(
        CHECKPOINT_STORAGE_KEY,
        JSON.stringify({ version: 1, gameplay: { act: 'act3_count', phase: 'complete', isAccredited: true } }),
      );
      expect(new CheckpointStore({ storage }).state).toBeNull();
    });

    it('saves and reloads Act 2, always as a voted save with no ballot and no party id', () => {
      const s = new CheckpointStore({ storage });
      expect(
        s.save({ act: 'act2_polling', phase: 'pressure_building', isAccredited: false, hasBallot: true, hasSelectedVote: false, hasVoted: false, spawnId: 'ballot_deposit_point', pendingPartyId: 'x' }),
      ).toBe(true);
      const back = new CheckpointStore({ storage }).state!;
      expect(back).toMatchObject({ act: 'act2_polling', phase: 'pressure_building', isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, pendingPartyId: null });
    });

    it('keeps Polling Unit Readiness in Act 2 saves only, as plain numbers', () => {
      const s = new CheckpointStore({ storage });
      const base = { isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, spawnId: 'ballot_deposit_point' } as const;
      s.save({ ...base, act: 'act2_polling', phase: 'observe_polling', readiness: { crowd_stability: 41, junk: Number.NaN } as Record<string, number> });
      expect(new CheckpointStore({ storage }).state!.readiness).toEqual({ crowd_stability: 41 });
      s.save({ ...base, phase: 'complete', readiness: { crowd_stability: 41 } });
      expect(new CheckpointStore({ storage }).state!.readiness).toBeUndefined();
      // Act 2 saves written before readiness existed still load.
      storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify({ version: 1, gameplay: { ...base, act: 'act2_polling', phase: 'stabilization' } }));
      const old = new CheckpointStore({ storage }).state!;
      expect(old.phase).toBe('stabilization');
      expect(old.readiness).toBeUndefined();
      storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify({ version: 1, gameplay: { ...base, act: 'act2_polling', phase: 'stabilization', readiness: { crowd_stability: '<script>' } } }));
      expect(new CheckpointStore({ storage }).state!.readiness).toEqual({});
    });

    it('stores the election clock time from the provider (or the input), validated, in any act', () => {
      const base = { isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, spawnId: 'ballot_deposit_point' } as const;
      const s = new CheckpointStore({ storage });
      s.save({ ...base, act: 'act2_polling', phase: 'observe_polling' });
      expect(new CheckpointStore({ storage }).state!.clockSeconds).toBeUndefined(); // old-style save: clock starts fresh
      let t = 1234.5;
      s.setClockProvider(() => t);
      s.save({ ...base, act: 'act2_polling', phase: 'observe_polling' });
      expect(new CheckpointStore({ storage }).state!.clockSeconds).toBe(1234.5);
      s.save({ isAccredited: false, hasBallot: false, hasSelectedVote: false, hasVoted: false, spawnId: 'player_spawn', phase: 'arrival' });
      expect(new CheckpointStore({ storage }).state!.clockSeconds).toBe(1234.5);
      t = Number.NaN;
      s.save({ ...base, act: 'act2_polling', phase: 'observe_polling' });
      expect(new CheckpointStore({ storage }).state!.clockSeconds).toBeUndefined();
      storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify({ version: 1, gameplay: { ...base, act: 'act2_polling', phase: 'stabilization', clockSeconds: -3 } }));
      expect(new CheckpointStore({ storage }).state!.clockSeconds).toBeUndefined();
    });

    it('refuses a phase that belongs to a different act, on save and on load', () => {
      const s = new CheckpointStore({ storage });
      // @ts-expect-error: queue is an Act 1 phase
      expect(s.save({ act: 'act2_polling', phase: 'queue', isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, spawnId: 'player_spawn' })).toBe(false);
      storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify({ version: 1, gameplay: { act: 'act2_polling', phase: 'queue', isAccredited: true } }));
      expect(new CheckpointStore({ storage }).state).toBeNull();
      storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify({ version: 1, gameplay: { phase: 'stabilization', isAccredited: true } }));
      expect(new CheckpointStore({ storage }).state).toBeNull(); // no act = Act 1, and that is not an Act 1 phase
    });

    it('safely handles invalid phase in stored data', () => {
      storage.setItem(
        CHECKPOINT_STORAGE_KEY,
        JSON.stringify({
          version: 1,
          gameplay: {
            phase: 'non_existent_act2_phase',
            isAccredited: true,
            hasBallot: false,
            hasSelectedVote: false,
            hasVoted: false,
            spawnId: 'player_spawn',
          },
        }),
      );
      const s = new CheckpointStore({ storage });
      expect(s.hasCheckpoint).toBe(false);
      expect(s.state).toBeNull();
    });
  });

  describe('clearing and reset', () => {
    it('clears checkpoint and fires cleared event', () => {
      store.save({
        phase: 'accreditation',
        isAccredited: true,
        hasBallot: false,
        hasSelectedVote: false,
        hasVoted: false,
        spawnId: 'accreditation_point',
      });
      expect(store.hasCheckpoint).toBe(true);

      let clearedFired = false;
      store.events.on('cleared', () => {
        clearedFired = true;
      });

      store.clear();
      expect(store.hasCheckpoint).toBe(false);
      expect(store.state).toBeNull();
      expect(clearedFired).toBe(true);
      expect(storage.getItem(CHECKPOINT_STORAGE_KEY)).toBeNull();
    });

    it('gracefully handles storage setItem exception', () => {
      const failingStorage = {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {},
      };

      const failingStore = new CheckpointStore({ storage: failingStorage });
      const ok = failingStore.save({
        phase: 'arrival',
        isAccredited: false,
        hasBallot: false,
        hasSelectedVote: false,
        hasVoted: false,
        spawnId: 'player_spawn',
      });

      expect(ok).toBe(false);
    });
  });
});
