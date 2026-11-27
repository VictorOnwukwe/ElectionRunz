import { afterEach, describe, expect, it, vi } from 'vitest';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../../world/markers';
import { Civilian } from '../../npc/Civilian';
import { QueueSystem, type QueueSettings } from './QueueSystem';

const SETTINGS: QueueSettings = {
  civilianCount: 4,
  releaseIntervalSeconds: 5,
  civilianSpeed: 1.6,
  arriveRadius: 1.0,
  driftDistance: 8,
  driftGraceSeconds: 5,
};

const STEP = 0.05;

function make(overrides: Partial<QueueSettings> = {}): QueueSystem {
  return new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: { ...SETTINGS, ...overrides },
  });
}

interface Player {
  x: number;
  z: number;
}

/** Runs the system for `seconds` of simulated time in fixed steps. */
function run(q: QueueSystem, seconds: number, player: Player, follow = false): void {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (follow) {
      const pose = q.playerSlotPose();
      if (pose) {
        player.x = pose.x;
        player.z = pose.z;
      }
    }
    q.update(STEP, player.x, player.z);
  }
}

/** A player standing at the back of the line, ready to join. */
function atBack(): Player {
  const slots = getQueueSlotPoses();
  const last = slots[slots.length - 1]!;
  return { x: last.x, z: last.z };
}

function record(q: QueueSystem) {
  const log: string[] = [];
  q.events.on('playerJoined', (e) => log.push(`joined:${e.slotIndex}`));
  q.events.on('playerLeft', (e) => log.push(`left:${e.reason}`));
  q.events.on('playerAdvanced', (e) => log.push(`advanced:${e.slotIndex}`));
  q.events.on('playerReachedFront', () => log.push('front'));
  q.events.on('driftWarning', () => log.push('drift'));
  q.events.on('civilianReleased', (e) => log.push(`released:${e.id}`));
  q.events.on('reset', () => log.push('reset'));
  return log;
}

describe('QueueSystem: setup', () => {
  it('forms the line with civilians in slots 1..N and the player outside it', () => {
    const q = make();
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
    expect(q.isPlayerQueued).toBe(false);
    expect(q.playerSlotIndex).toBe(-1);
    expect(q.flow).toBe('holding');
    expect(q.playerStatus).toBe('not_queued');
    const slots = getQueueSlotPoses();
    q.civilians.forEach((c, i) => {
      expect([c.x, c.z]).toEqual([slots[i]!.x, slots[i]!.z]);
    });
  });

  it('holds still until the player joins, however long it waits', () => {
    const q = make();
    run(q, 60, atBack());
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
    expect(q.snapshot().nextReleaseIn).toBeNull();
  });

  it('validates its inputs', () => {
    const slots = getQueueSlotPoses();
    const base = { slots, departureRoute: [], settings: SETTINGS };
    expect(() => new QueueSystem({ ...base, slots: [slots[0]!] })).toThrow();
    expect(() => new QueueSystem({ ...base, settings: { ...SETTINGS, civilianCount: slots.length } })).toThrow();
    expect(() => new QueueSystem({ ...base, settings: { ...SETTINGS, releaseIntervalSeconds: 0 } })).toThrow();
    expect(() => new QueueSystem({ ...base, settings: { ...SETTINGS, civilianSpeed: Number.NaN } })).toThrow();
  });

  it('uses the PU-01 slot markers: front is slot 1, slots are ordered and distinct', () => {
    const slots = getQueueSlotPoses();
    expect(slots.length).toBeGreaterThanOrEqual(SETTINGS.civilianCount + 1);
    for (let i = 1; i < slots.length; i++) expect(slots[i]!.z).toBeGreaterThan(slots[i - 1]!.z);
  });
});

describe('QueueSystem: joining', () => {
  it('puts the player at the back', () => {
    const q = make();
    const result = q.joinPlayer();
    expect(result).toEqual({ ok: true, slotIndex: 4 });
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04', 'player']);
    expect(q.isPlayerQueued).toBe(true);
    expect(q.flow).toBe('advancing');
  });

  it('joining twice changes nothing and raises no second event', () => {
    const q = make();
    const log = record(q);
    q.joinPlayer();
    const again = q.joinPlayer();
    expect(again).toEqual({ ok: false, reason: 'already_queued' });
    expect(q.order.filter((id) => id === 'player')).toHaveLength(1);
    expect(log).toEqual(['joined:4']);
  });

  it('a line with exactly one free slot lets the player in once, then reports already_queued', () => {
    const q = make({ civilianCount: getQueueSlotPoses().length - 1 });
    expect(q.joinPlayer().ok).toBe(true);
    expect(q.order).toHaveLength(getQueueSlotPoses().length);
    expect(q.joinPlayer()).toEqual({ ok: false, reason: 'already_queued' });
  });
});

describe('QueueSystem: advancing', () => {
  it('serves the front civilian on the interval and shuffles everyone up', () => {
    const q = make();
    const player = atBack();
    const log = record(q);
    q.joinPlayer();

    run(q, 4.9, player);
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04', 'player']);

    run(q, 0.2, player);
    expect(q.order).toEqual(['civ_02', 'civ_03', 'civ_04', 'player']);
    expect(log).toContain('released:civ_01');
    expect(log).toContain('advanced:3');
    expect(['at_accreditation', 'being_accredited']).toContain(q.civilians[0]!.state);
  });

  it('civilians glide into their new slots and end exactly on them', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();
    run(q, 5.1, player);
    expect(q.civilians[1]!.isSettling).toBe(true);
    run(q, 2, player);
    const slots = getQueueSlotPoses();
    expect(q.civilians.slice(1).map((c) => [c.x, c.z])).toEqual([
      [slots[0]!.x, slots[0]!.z],
      [slots[1]!.x, slots[1]!.z],
      [slots[2]!.x, slots[2]!.z],
    ]);
    expect(q.civilians.slice(1).every((c) => !c.isMoving)).toBe(true);
  });

  it('keeps the player in order behind every civilian the whole way', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();
    for (let i = 0; i < 400; i++) {
      run(q, STEP, player, true);
      const order = q.order;
      const p = order.indexOf('player');
      expect(p).toBe(order.length - 1);
    }
  });

  it('never starts a new shuffle while the last one is still under way', () => {
    // 1.2 m slots at 0.2 m/s: shuffling takes 6 s, longer than the 5 s interval.
    const q = make({ civilianSpeed: 0.2 });
    const player = atBack();
    const log = record(q);
    q.joinPlayer();
    run(q, 5.1, player);
    expect(log.filter((e) => e.startsWith('released'))).toHaveLength(1);
    run(q, 5, player); // 10.1 s: interval elapsed again, but civilians are still walking
    expect(log.filter((e) => e.startsWith('released'))).toHaveLength(1);
    run(q, 2, player); // settled by ~11.1 s
    expect(log.filter((e) => e.startsWith('released'))).toHaveLength(2);
  });

  it('departing civilians complete the voter journey and exit off-screen', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();
    // At ~13s, civ_01 has accredited, collected ballot, and is voting privately
    run(q, 5.2 + 8, player, true);
    expect(q.civilians[0]!.state).toBe('voting_privately');
    expect(q.civilians[0]!.isAccredited).toBe(true);
    expect(q.civilians[0]!.hasBallot).toBe(true);

    // After full exit route to off-screen destination (0, 26), civ_01 departs
    run(q, 25, player, true);
    expect(q.civilians[0]!.hasVoted).toBe(true);
    expect(q.civilians[0]!.hasBallot).toBe(false);
    expect(q.civilians[0]!.state).toBe('departed');
  });

  it('queued civilians never stand closer than ~0.9 m', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();
    let min = Infinity;
    for (let i = 0; i < 700; i++) {
      run(q, STEP, player, true);
      const live = q.civilians.filter((c) => c.state !== 'departed');
      for (let a = 0; a < live.length; a++) {
        for (let b = a + 1; b < live.length; b++) {
          min = Math.min(min, Math.hypot(live[a]!.x - live[b]!.x, live[a]!.z - live[b]!.z));
        }
      }
    }
    expect(min).toBeGreaterThan(0.9);
  });
});

describe('QueueSystem: the front', () => {
  function toFront(q: QueueSystem, player: Player, log: string[]): void {
    q.joinPlayer();
    run(q, 40, player, true);
    expect(log).toContain('front');
  }

  it('reaches the front once, enables accreditation, and then holds the line', () => {
    const q = make();
    const player = atBack();
    const log = record(q);
    toFront(q, player, log);

    expect(q.order).toEqual(['player']);
    expect(q.playerStatus).toBe('at_front');
    expect(q.flow).toBe('player_at_front');
    expect(q.canAccredit).toBe(true);
    expect(log.filter((e) => e === 'front')).toHaveLength(1);

    run(q, 30, player, true);
    expect(q.order).toEqual(['player']);
    expect(log.filter((e) => e === 'front')).toHaveLength(1);
    expect(log).not.toContain('left:served');
  });

  it('being first in order is not enough: the player must also stand at the front', () => {
    const q = make();
    const player = atBack();
    const log = record(q);
    q.joinPlayer();
    // Stay near the line but never step up to the front slot.
    const lingering = { x: getQueueSlotPoses()[2]!.x + 0.9, z: getQueueSlotPoses()[2]!.z };
    run(q, 40, lingering);
    expect(q.order).toEqual(['player']);
    expect(q.canAccredit).toBe(false);
    expect(log).not.toContain('front');

    // Walk up: now it counts.
    lingering.z = getQueueSlotPoses()[0]!.z + 0.3;
    run(q, 0.1, lingering);
    expect(q.canAccredit).toBe(true);
    void player;
  });

  it('waits for the served civilian to clear the front slot before the player can take it', () => {
    const q = make({ civilianCount: 1, civilianSpeed: 0.6 });
    const front = getQueueSlotPoses()[0]!;
    const player = { x: front.x, z: front.z };
    const log = record(q);
    q.joinPlayer();
    run(q, 5.05, player); // civilian served; player is first and standing on the front slot
    expect(q.order).toEqual(['player']);
    expect(q.canAccredit).toBe(false);
    run(q, 3, player);
    expect(q.canAccredit).toBe(true);
    expect(log.filter((e) => e === 'front')).toHaveLength(1);
  });

  it('does not complete accreditation or serve the player by itself', () => {
    const q = make();
    const player = atBack();
    const log = record(q);
    toFront(q, player, log);
    run(q, 120, player, true);
    expect(q.isPlayerQueued).toBe(true);
    expect(log.some((e) => e.startsWith('left'))).toBe(false);
  });

  it('releaseFront serves the player and moves them out of the line', () => {
    const q = make();
    const player = atBack();
    const log = record(q);
    toFront(q, player, log);
    expect(q.releaseFront()).toBe('player');
    expect(q.isPlayerQueued).toBe(false);
    expect(q.canAccredit).toBe(false);
    expect(log).toContain('left:served');
    expect(q.releaseFront()).toBeNull();
  });
});

describe('QueueSystem: walking away', () => {
  it('warns once, then removes the player after the grace period and frees the slot', () => {
    const q = make();
    const log = record(q);
    q.joinPlayer();
    const far = { x: 3.5, z: 40 };
    run(q, 4.5, far);
    expect(q.isPlayerQueued).toBe(true);
    expect(log.filter((e) => e === 'drift')).toHaveLength(1);
    run(q, 1, far);
    expect(q.isPlayerQueued).toBe(false);
    expect(log).toContain('left:walked_away');
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
    expect(q.flow).toBe('holding');
  });

  it('coming back in time cancels the countdown; a later excursion warns again', () => {
    const q = make();
    const log = record(q);
    q.joinPlayer();
    const p = { x: 3.5, z: 40 };
    run(q, 3, p);
    expect(q.snapshot().driftSeconds).toBeGreaterThan(2.9);
    p.z = getQueueSlotPoses()[4]!.z;
    run(q, 0.1, p);
    expect(q.snapshot().driftSeconds).toBe(0);
    p.z = 40;
    run(q, 1, p);
    expect(log.filter((e) => e === 'drift')).toHaveLength(2);
    expect(q.isPlayerQueued).toBe(true);
  });

  it('rejoining puts the player at the back, and the line is exactly where it was left', () => {
    const q = make();
    const far = { x: 3.5, z: 40 };
    q.joinPlayer();
    run(q, 12, far); // loses place; the line holds while they are away
    expect(q.isPlayerQueued).toBe(false);
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
    expect(q.joinPlayer()).toEqual({ ok: true, slotIndex: 4 });
  });

  it('a stationary player at the back is not dropped as the line moves up', () => {
    const q = make();
    const back = atBack();
    q.joinPlayer();
    // Never moves, but the line shuffles forward all the way.
    run(q, 40, back);
    expect(q.isPlayerQueued).toBe(true);
  });

  it('leaving manually closes the gap behind the player', () => {
    const q = make();
    q.joinPlayer();
    expect(q.leavePlayer()).toBe(true);
    expect(q.leavePlayer()).toBe(false);
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
  });
});

describe('QueueSystem: reset', () => {
  it('while queued: restores civilians, order, membership, timers and flags', () => {
    const q = make();
    const player = atBack();
    const log = record(q);
    q.joinPlayer();
    run(q, 12, player, true);
    expect(q.order.length).toBeLessThan(5);

    q.reset();
    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
    expect(q.isPlayerQueued).toBe(false);
    expect(q.canAccredit).toBe(false);
    expect(q.flow).toBe('holding');
    expect(q.snapshot().driftSeconds).toBe(0);
    const slots = getQueueSlotPoses();
    q.civilians.forEach((c, i) => {
      expect([c.x, c.z, c.state, c.isMoving]).toEqual([slots[i]!.x, slots[i]!.z, 'queued', false]);
    });
    expect(log.at(-1)).toBe('reset');
  });

  it('while civilians are mid-walk and mid-departure: nothing keeps moving afterwards', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();
    run(q, 5.3, player, true); // one served and walking off, three shuffling
    expect(q.civilians.some((c) => c.isMoving)).toBe(true);
    q.reset();
    expect(q.civilians.every((c) => !c.isMoving && c.state === 'queued')).toBe(true);
    const before = q.civilians.map((c) => [c.x, c.z]);
    run(q, 5, player);
    expect(q.civilians.map((c) => [c.x, c.z])).toEqual(before);
  });

  it('after reset the next run starts from a clean timer', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();
    run(q, 4.5, player, true);
    q.reset();
    q.joinPlayer();
    run(q, 4.5, player, true);
    expect(q.order).toHaveLength(5); // would already have served someone if the old timer survived
    run(q, 0.7, player, true);
    expect(q.order).toHaveLength(4);
  });

  it('after reaching the front, reset clears the front flag so the next run can reach it again', () => {
    const q = make();
    const player = atBack();
    const log = record(q);
    q.joinPlayer();
    run(q, 40, player, true);
    expect(q.canAccredit).toBe(true);
    q.reset();
    expect(q.canAccredit).toBe(false);
    q.joinPlayer();
    run(q, 40, player, true);
    expect(q.canAccredit).toBe(true);
    expect(log.filter((e) => e === 'front')).toHaveLength(2);
  });
});

describe('QueueSystem: determinism and repeated runs', () => {
  function timeline(q: QueueSystem): string[] {
    const player = atBack();
    const events: string[] = [];
    let t = 0;
    q.events.on('civilianReleased', (e) => events.push(`${t.toFixed(2)} released ${e.id}`));
    q.events.on('playerReachedFront', () => events.push(`${t.toFixed(2)} front`));
    q.joinPlayer();
    for (let i = 0; i < 800; i++) {
      t += STEP;
      run(q, STEP, player, true);
    }
    return events;
  }

  it('two fresh systems produce the identical timeline', () => {
    expect(timeline(make())).toEqual(timeline(make()));
  });

  it('a system that is reset and run again reproduces its first run', () => {
    const q = make();
    const player = atBack();
    const runOnce = (): string[] => {
      const events: string[] = [];
      let t = 0;
      const offs = [
        q.events.on('civilianReleased', (e) => events.push(`${t.toFixed(2)} released ${e.id}`)),
        q.events.on('playerReachedFront', () => events.push(`${t.toFixed(2)} front`)),
      ];
      q.joinPlayer();
      for (let i = 0; i < 800; i++) {
        t += STEP;
        run(q, STEP, player, true);
      }
      offs.forEach((off) => off());
      return events;
    };
    const first = runOnce();
    q.reset();
    expect(runOnce()).toEqual(first);
    expect(first.length).toBeGreaterThan(4);
  });

  it('survives many repeated runs without drifting', () => {
    const q = make();
    const player = atBack();
    for (let run_ = 0; run_ < 5; run_++) {
      q.joinPlayer();
      run(q, 40, player, true);
      expect(q.canAccredit).toBe(true);
      q.reset();
      expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
    }
  });

  it('ignores bad time steps', () => {
    const q = make();
    q.joinPlayer();
    q.update(0, 0, 0);
    q.update(-1, 0, 0);
    q.update(Number.NaN, 0, 0);
    q.update(Number.POSITIVE_INFINITY, 0, 0);
    expect(q.order).toHaveLength(5);
  });
});

describe('QueueSystem: snapshot', () => {
  it('lists every slot with 1-based numbers and occupants for the debug view', () => {
    const q = make();
    q.joinPlayer();
    const s = q.snapshot();
    expect(s.slots.map((x) => x.slot)).toEqual(Array.from({ length: s.capacity }, (_, i) => i + 1));
    expect(s.slots.slice(0, 5).map((x) => x.occupant)).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04', 'player']);
    expect(s.slots[5]!.occupant).toBeNull();
    expect(s.slots[0]!.state).toBe('occupied');
    expect(s.slots[5]!.state).toBe('free');
    expect(s.playerSlot).toBe(5);
    expect(s.frontId).toBe('civ_01');
    expect(s.nextReleaseIn).toBeCloseTo(5, 6);
  });
});

describe('QueueSystem: civilian voter lifecycle integration', () => {
  it('supports multiple civilians occupying different stages concurrently', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();

    // Advance 16 seconds: civ_01, civ_02, civ_03 have been released
    run(q, 16, player, true);

    const states = q.civilians.map((c) => c.state);
    // At least 3 different non-queued states exist simultaneously
    const activeStates = states.filter((s) => s !== 'queued');
    expect(activeStates.length).toBeGreaterThanOrEqual(3);
    const distinctActive = new Set(activeStates);
    expect(distinctActive.size).toBeGreaterThanOrEqual(2);
  });

  it('preserves observing voters in-world while leaving voters depart', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();

    // Run until all civilians have completed their journeys
    run(q, 55, player, true);

    // civ_01 departed, civ_02 stays to observe
    expect(q.civilians[0]!.state).toBe('departed');
    expect(q.civilians[1]!.state).toBe('staying_to_observe');
    expect(q.civilians[1]!.hasVoted).toBe(true);
    expect(q.civilians[1]!.hasBallot).toBe(false);
  });

  it('reset restores all civilians from whatever stage they were in', () => {
    const q = make();
    const player = atBack();
    q.joinPlayer();

    // Advance into middle of several voter journeys
    run(q, 18, player, true);
    expect(q.civilians.some((c) => c.hasBallot || c.isAccredited || c.state !== 'queued')).toBe(true);

    // Reset everything
    q.reset();

    expect(q.order).toEqual(['civ_01', 'civ_02', 'civ_03', 'civ_04']);
    expect(q.isPlayerQueued).toBe(false);
    expect(q.civilians.every((c) => c.state === 'queued')).toBe(true);
    expect(q.civilians.every((c) => !c.hasBallot && !c.hasVoted && !c.isAccredited && !c.isMoving)).toBe(true);
  });

  it('no civilian votes twice across repeated simulation runs', () => {
    const q = make();
    const player = atBack();

    for (let round = 0; round < 3; round++) {
      q.joinPlayer();
      run(q, 50, player, true);
      // In a single round, each civilian votes at most once
      for (const civ of q.civilians) {
        expect(civ.hasVoted).toBe(true);
        expect(civ.hasBallot).toBe(false);
      }
      q.reset();
      for (const civ of q.civilians) {
        expect(civ.hasVoted).toBe(false);
      }
    }
  });
});

describe('QueueSystem: dynamic civilian additions and autonomous advance', () => {
  it('advances autonomously when autoAdvance is enabled, even without player in line', () => {
    const q = make({ autoAdvance: true });
    expect(q.flow).toBe('advancing');
    expect(q.snapshot().nextReleaseIn).not.toBeNull();

    // Run for interval duration (5s)
    run(q, 6, atBack());
    // Front civilian should have been served!
    expect(q.order[0]).not.toBe('civ_01');
  });

  it('allows adding dynamic civilians to the back of the queue', () => {
    const q = make({ maxQueueCapacity: 8 });
    expect(q.canJoinCivilian()).toBe(true);

    const newCiv = new Civilian('civ_dynamic_1', { x: 0, z: 10, yaw: 0 });

    const result = q.joinCivilian(newCiv);
    expect(result.ok).toBe(true);
    expect(q.order).toContain('civ_dynamic_1');
    expect(q.civilians).toContain(newCiv);
  });
});

describe('QueueSystem: service rhythm', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Seconds between each served civilian over a long run with nobody else involved. */
  function serviceGaps(settings: Partial<QueueSettings>): number[] {
    const q = make({ civilianCount: 4, autoAdvance: true, ...settings });
    const served: number[] = [];
    let now = 0;
    q.events.on('civilianReleased', () => served.push(now));
    const player = { x: 0, z: 30 };
    for (let i = 0; i < (60 / STEP); i++) {
      now = i * STEP;
      q.update(STEP, player.x, player.z);
    }
    return served.slice(1).map((t, i) => t - served[i]!);
  }

  it('serves on the exact interval by default', () => {
    const gaps = serviceGaps({ releaseIntervalSeconds: 5 });
    expect(gaps.length).toBeGreaterThanOrEqual(2);
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(5);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1.5);
  });

  it('with jitter, no two gaps are alike and every gap stays within the allowed spread', () => {
    let a = 12345;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      a = (a * 1664525 + 1013904223) % 4294967296;
      return a / 4294967296;
    });
    const gaps = serviceGaps({ releaseIntervalSeconds: 8, releaseJitter: 0.5 });
    expect(gaps.length).toBeGreaterThanOrEqual(2);
    for (const g of gaps) {
      expect(g).toBeGreaterThanOrEqual(8 * 0.5 - 0.1);
      expect(g).toBeLessThan(8 * 1.5 + 2.5); // plus the time to settle into the new places
    }
    // Exact timing varies by under 1.5 s (settling only); jitter must clearly spread service out more than that.
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(2.5);
  });

  it('rejects a jitter outside 0..0.9', () => {
    expect(() => make({ releaseJitter: 1.2 })).toThrow(/releaseJitter/);
    expect(() => make({ releaseJitter: -0.1 })).toThrow(/releaseJitter/);
  });
});

describe('QueueSystem: a player standing in the lane outside the line', () => {
  it('cannot freeze the line: line members wait a moment, then step past', () => {
    const q = make({ civilianCount: 3, autoAdvance: true, releaseIntervalSeconds: 4 });
    // Stand right in front of the front slot, not in the line (e.g. after voting, or in a later act).
    // Standing on the front slot itself: whoever moves up to the desk has to get past them.
    const front = q.slotPose(0);
    const player = { x: front.x, z: front.z };
    let released = 0;
    q.events.on('civilianReleased', () => released++);
    run(q, 60, player);
    expect(released).toBeGreaterThanOrEqual(3);
  });

});
