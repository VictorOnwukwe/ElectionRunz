import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { CheckpointStore } from './CheckpointStore';
import { MemoryStorage } from '../settings/SettingsStore';
import type { JournalObjectiveView, JournalView } from '../../investigation/journal';
import { PhoneInbox, type PhoneSnapshot } from '../../ui/phone/PhoneInbox';

/**
 * The phone is part of the Act 2 checkpoint, but only a new message used to trigger a save. Reading messages and
 * silently marking keys seen also change the snapshot, so those changes must save too — after the whole inbox change
 * has landed, so the checkpoint never records half of a journal derivation.
 */
describe('Act 2 phone checkpoint state', () => {
  const base = {
    isAccredited: true,
    hasBallot: false,
    hasSelectedVote: true,
    hasVoted: true,
    spawnId: 'ballot_deposit_point' as const,
  };

  let storage: MemoryStorage;
  let store: CheckpointStore;

  beforeEach(() => {
    storage = new MemoryStorage();
    store = new CheckpointStore({ storage });
  });

  /** Mirrors Game's wiring: the provider reads the live inbox and every inbox change saves an Act 2 checkpoint. */
  function bind(inbox: PhoneInbox, onSaved?: (phone: PhoneSnapshot) => void): void {
    store.setPhoneProvider(() => inbox.snapshot());
    inbox.events.on('changed', () => {
      store.save({ act: 'act2_polling', phase: 'observe_polling', ...base });
      onSaved?.(store.state!.phone!);
    });
  }

  function objective(objectiveId: string, status: JournalObjectiveView['status']): JournalObjectiveView {
    return { objectiveId, missionId: 'mission', textKey: 'inv.obj.hear_concern', status, kind: 'find_out', accounts: 0 };
  }

  function journal(...objectives: JournalObjectiveView[]): JournalView {
    return { missions: [], clues: [], objectives, evidence: [], observations: [] };
  }

  it('saves the read state when the player reads messages', () => {
    const inbox = new PhoneInbox();
    inbox.push([
      { key: 'm1', kind: 'task', text: { key: 'phone.msg.welcome' }, atSeconds: 1 },
      { key: 'm2', kind: 'evidence', text: { key: 'phone.msg.welcome' }, atSeconds: 2 },
    ]);
    const saved: PhoneSnapshot[] = [];
    bind(inbox, (phone) => saved.push(phone));

    inbox.markAllRead();

    expect(saved).toHaveLength(1);
    expect(saved[0]!.messages.every((m) => m.read)).toBe(true);
    const reloaded = new CheckpointStore({ storage }).state!;
    expect(reloaded.phone).toBeDefined();
    expect(reloaded.phone!.messages.every((m) => m.read)).toBe(true);
  });

  it('saves silently added seen keys even when no message is added', () => {
    const inbox = new PhoneInbox();
    const saved: PhoneSnapshot[] = [];
    bind(inbox, (phone) => saved.push(phone));

    inbox.markSeen(['silent:task_open']);

    expect(saved).toHaveLength(1);
    expect(saved[0]!.messages).toEqual([]);
    expect(saved[0]!.seen).toEqual(['silent:task_open']);
    expect(new CheckpointStore({ storage }).state!.phone!.seen).toEqual(['silent:task_open']);
  });

  it('saves one complete inbox after a journal sync that marks keys seen and adds a message', () => {
    const inbox = new PhoneInbox();
    const saved: PhoneSnapshot[] = [];
    bind(inbox, (phone) => saved.push(phone));

    // First sight: a new task message and its silent status key.
    inbox.syncJournal(journal(objective('obj_a', 'available')), 600, 100);
    expect(saved).toHaveLength(1);
    expect(saved[0]!.messages.map((m) => m.key)).toContain('obj:obj_a:open');
    expect(saved[0]!.seen).toContain('obj:obj_a:available');

    // The task becomes active (silent) while a second task appears (message): one save, both facts present.
    inbox.syncJournal(journal(objective('obj_a', 'active'), objective('obj_b', 'available')), 601, 101);
    expect(saved).toHaveLength(2);
    expect(saved[1]!.messages.map((m) => m.key)).toEqual(expect.arrayContaining(['obj:obj_a:open', 'obj:obj_b:open']));
    expect(saved[1]!.seen).toEqual(expect.arrayContaining(['obj:obj_a:available', 'obj:obj_a:active', 'obj:obj_b:open']));
    expect(new CheckpointStore({ storage }).state!.phone!.seen).toEqual(expect.arrayContaining(['obj:obj_a:active', 'obj:obj_b:open']));
  });

  it('wires Game to save on every inbox change, not only new messages', () => {
    const src = readFileSync(new URL('../Game.ts', import.meta.url), 'utf8');
    expect(src).toContain("this.phoneInbox.events.on('changed'");
    expect(src).not.toContain("this.phoneInbox.events.on('added'");
  });
});
