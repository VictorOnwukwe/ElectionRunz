import { describe, expect, it } from 'vitest';
import { TEST_FIXED_REQUESTS as ASSISTANCE_REQUESTS } from './assistanceTestFixtures';
import { VoterAssistance, type DismissReason } from './VoterAssistance';

const A = ASSISTANCE_REQUESTS[0]!;
const B = ASSISTANCE_REQUESTS[1]!;
const C = ASSISTANCE_REQUESTS[2]!;

function make() {
  const va = new VoterAssistance({ fixed: ASSISTANCE_REQUESTS });
  const log = { opened: [] as string[], helped: [] as string[], dismissed: [] as [string, DismissReason][], resets: 0 };
  va.events.on('opened', ({ id }) => log.opened.push(id));
  va.events.on('helped', ({ id }) => log.helped.push(id));
  va.events.on('dismissed', ({ id, reason }) => log.dismissed.push([id, reason]));
  va.events.on('reset', () => log.resets++);
  return { va, log };
}

/** Advances time with the player standing next to the given request. */
function tick(va: VoterAssistance, seconds: number, at: { x: number; z: number } = A, step = 0.1): void {
  for (let t = 0; t < seconds - 1e-9; t += step) va.update(step, at.x, at.z);
}

describe('VoterAssistance', () => {
  it('offers at least two interactions, each starting available with nothing open', () => {
    const { va } = make();
    expect(ASSISTANCE_REQUESTS.length).toBeGreaterThanOrEqual(2);
    for (const r of ASSISTANCE_REQUESTS) expect(va.statusOf(r.id)).toBe('available');
    expect(va.isActive).toBe(false);
    expect(va.helpedCount).toBe(0);
  });

  it('opens one conversation at a time', () => {
    const { va, log } = make();
    expect(va.open(A.id)).toBe(true);
    expect(va.statusOf(A.id)).toBe('active');
    expect(va.open(B.id)).toBe(false);
    expect(va.open(A.id)).toBe(false);
    expect(log.opened).toEqual([A.id]);
    expect(va.canOpen(B.id)).toBe(false);
  });

  it('rejects unknown ids', () => {
    const { va } = make();
    expect(va.open('nobody')).toBe(false);
    expect(va.statusOf('nobody')).toBeNull();
  });

  it('is optional: "not now" closes it, helps nobody, and the person can be asked again', () => {
    const { va, log } = make();
    va.open(A.id);
    expect(va.dismiss('skipped')).toBe(true);
    expect(va.isActive).toBe(false);
    expect(va.statusOf(A.id)).toBe('available');
    expect(va.helpedCount).toBe(0);
    expect(log.helped).toEqual([]);
    expect(log.dismissed).toEqual([[A.id, 'skipped']]);
    expect(va.open(A.id)).toBe(true);
  });

  it('dismiss and help do nothing when no conversation is open', () => {
    const { va, log } = make();
    expect(va.dismiss()).toBe(false);
    expect(va.help()).toBe(false);
    expect(log.dismissed).toEqual([]);
    expect(log.helped).toEqual([]);
  });

  it('closes itself after ~20 seconds, well inside the "under about 20 seconds" budget', () => {
    const { va, log } = make();
    va.open(A.id);
    tick(va, 19.5);
    expect(va.isActive).toBe(true);
    tick(va, 1);
    expect(va.isActive).toBe(false);
    expect(log.dismissed).toEqual([[A.id, 'timeout']]);
    expect(va.statusOf(A.id)).toBe('available');
  });

  it('closes when the player walks away, and keeps going while they stay close', () => {
    const { va, log } = make();
    va.open(A.id);
    tick(va, 5, { x: A.x + 2, z: A.z });
    expect(va.isActive).toBe(true);
    tick(va, 0.2, { x: A.x + 10, z: A.z });
    expect(va.isActive).toBe(false);
    expect(log.dismissed).toEqual([[A.id, 'walked_away']]);
  });

  it('completes with one helpful action: marks it helped, fires once, shows a thank-you, then clears it', () => {
    const { va, log } = make();
    va.open(A.id);
    expect(va.help()).toBe(true);
    expect(va.statusOf(A.id)).toBe('helped');
    expect(va.helpedCount).toBe(1);
    expect(log.helped).toEqual([A.id]);
    expect(va.snapshot().active).toBeNull();
    expect(va.snapshot().result).toBe(A.id);
    tick(va, 4.5);
    expect(va.snapshot().result).toBe(A.id);
    tick(va, 1);
    expect(va.snapshot().result).toBeNull();
  });

  it('cannot be completed twice in one run, so there is nothing to farm', () => {
    const { va, log } = make();
    va.open(A.id);
    va.help();
    expect(va.canOpen(A.id)).toBe(false);
    expect(va.open(A.id)).toBe(false);
    expect(va.help()).toBe(false);
    expect(log.helped).toEqual([A.id]);
    expect(va.helpedCount).toBe(1);
  });

  it('hammering open / help / skip can only ever help each person once', () => {
    const { va, log } = make();
    for (let round = 0; round < 50; round++) {
      for (const r of ASSISTANCE_REQUESTS) {
        va.open(r.id);
        if (round % 2 === 0) va.dismiss('skipped');
        else va.help();
        va.help();
      }
    }
    expect(va.helpedCount).toBe(ASSISTANCE_REQUESTS.length);
    expect(log.helped.length).toBe(ASSISTANCE_REQUESTS.length);
    expect(new Set(log.helped).size).toBe(ASSISTANCE_REQUESTS.length);
  });

  it('skipping one person does not stop the others, and each can be completed', () => {
    const { va } = make();
    va.open(A.id);
    va.dismiss('skipped');
    const ids: string[] = [B.id, C.id, A.id];
    for (const id of ids) {
      expect(va.open(id)).toBe(true);
      expect(va.help()).toBe(true);
    }
    expect(va.helpedCount).toBe(3);
    expect(va.snapshot().helped).toEqual([B.id, C.id, A.id]);
  });

  it('opening someone new replaces a lingering thank-you', () => {
    const { va } = make();
    va.open(A.id);
    va.help();
    expect(va.snapshot().result).toBe(A.id);
    va.open(B.id);
    expect(va.snapshot().result).toBeNull();
    expect(va.snapshot().active?.id).toBe(B.id);
  });

  it('reset makes everyone need help again and clears any open conversation or thank-you', () => {
    const { va, log } = make();
    va.open(A.id);
    va.help();
    va.open(B.id);
    va.reset();
    expect(log.resets).toBe(1);
    expect(va.isActive).toBe(false);
    expect(va.helpedCount).toBe(0);
    expect(va.snapshot().result).toBeNull();
    for (const r of ASSISTANCE_REQUESTS) expect(va.statusOf(r.id)).toBe('available');
    // and a person helped before the reset can be helped again in the new run
    expect(va.open(A.id)).toBe(true);
    expect(va.help()).toBe(true);
    expect(va.helpedCount).toBe(1);
  });

  it('never needs the player to stop: it has no movement lock to hold or release', () => {
    const { va } = make();
    va.open(A.id);
    // Time only advances through update(); nothing is blocked while it runs.
    tick(va, 3);
    expect(va.isActive).toBe(true);
    va.dismiss('interrupted');
    expect(va.isActive).toBe(false);
  });
});
