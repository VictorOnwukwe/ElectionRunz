import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { CheckpointStore } from './CheckpointStore';
import { MemoryStorage } from '../settings/SettingsStore';
import { ActStateMachine } from '../../election/ActStateMachine';
import { PhoneInbox } from '../../ui/phone/PhoneInbox';

/**
 * Resuming an Act 2 checkpoint must not erase the phone.
 *
 * `progress.restore()` notifies the phase owner, which saves immediately. That save is what makes the restored
 * session reproducible after another reload, so the phone provider has to be registered before the restore runs
 * (see `Game`'s resume block). These tests exercise the save-at-resume seam and guard the wiring order.
 */
describe('Act 2 resume and the phone checkpoint', () => {
  const base = {
    isAccredited: true,
    hasBallot: false,
    hasSelectedVote: true,
    hasVoted: true,
    spawnId: 'ballot_deposit_point' as const,
  };

  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  function seededInbox(): PhoneInbox {
    const inbox = new PhoneInbox();
    inbox.welcome(10);
    inbox.push([{ key: 'evidence:resume_fixture', kind: 'evidence', text: { key: 'phone.msg.welcome' }, atSeconds: 20 }]);
    inbox.markAllRead();
    // One unread task proves the read state is carried too, not just the message list.
    inbox.push([{ key: 'task:resume_fixture', kind: 'task', text: { key: 'phone.msg.welcome' }, atSeconds: 30 }]);
    return inbox;
  }

  it('keeps restored phone.messages and phone.seen when the resume itself saves again', () => {
    const original = seededInbox();
    const originalSnapshot = original.snapshot();
    expect(originalSnapshot.messages.length).toBe(3);
    expect(originalSnapshot.messages.some((m) => !m.read)).toBe(true);

    const seedingStore = new CheckpointStore({ storage });
    expect(
      seedingStore.save({ act: 'act2_polling', phase: 'observe_polling', ...base, phone: originalSnapshot }),
    ).toBe(true);
    const cp = seedingStore.state!;
    expect(cp.phone).toBeDefined();

    // A new session: restore the inbox, then register the provider before the phase owner resumes. This mirrors
    // Game's ordering; registering later would let the resume save overwrite the checkpoint without a phone.
    const restoredInbox = new PhoneInbox();
    expect(restoredInbox.restore(cp.phone)).toBe(true);
    const store = new CheckpointStore({ storage });
    const progress = new ActStateMachine({ strict: false });
    store.setPhoneProvider(() => restoredInbox.snapshot());

    const saves: string[] = [];
    progress.events.on('phaseChanged', ({ act }) => {
      if (act !== 'act2_polling') return;
      saves.push(act);
      store.save({ act: 'act2_polling', phase: 'observe_polling', ...base });
    });

    progress.restore(cp);

    expect(saves).toEqual(['act2_polling']);
    const savedAgain = store.state!;
    expect(savedAgain.phone).toBeDefined();
    expect(savedAgain.phone!.messages).toEqual(originalSnapshot.messages);
    expect(savedAgain.phone!.seen).toEqual(originalSnapshot.seen);
    // Read state survives the save-at-resume as well.
    expect(savedAgain.phone!.messages.filter((m) => m.read).length).toBe(2);
    // And the storage the next reload reads still has it.
    expect(new CheckpointStore({ storage }).state!.phone!.messages).toEqual(originalSnapshot.messages);
  });

  it('registers the phone provider before the Game resume block', () => {
    const src = readFileSync(new URL('../Game.ts', import.meta.url), 'utf8');
    // Exactly one registration, and it sits above `const cp = this.checkpoint.state;`.
    expect(src.split('this.checkpoint.setPhoneProvider').length - 1).toBe(1);
    const providerAt = src.indexOf('this.checkpoint.setPhoneProvider');
    const resumeAt = src.indexOf('const cp = this.checkpoint.state;');
    expect(providerAt).toBeGreaterThanOrEqual(0);
    expect(resumeAt).toBeGreaterThan(providerAt);
  });
});
