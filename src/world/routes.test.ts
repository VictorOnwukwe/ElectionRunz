import { afterAll, describe, expect, it } from 'vitest';
import { CollisionWorld } from './collision';
import { PollingUnitBlockout } from './PollingUnitBlockout';
import {
  getArrivalOutsidePoints,
  getBoothToBoxRoute,
  getDeclinedVoterRoute,
  getEntryHelpSpot,
  getPriorityRoute,
  getPriorityWaitingPose,
  getTurnAwayRoute,
  getEntranceRouteTo,
  getObservationPoses,
  getPollingStationPoses,
  getQueueApproachPoint,
  getQueueSlotPoses,
  getRoutePoint,
  getVoterExitRoute,
  getVoterObservationRoute,
  PU01_MARKERS,
} from './markers';
import { LOITER_SPOTS, SOCIAL_ANCHORS } from '../npc/PollingPopulationDirector';

type P = { x: number; z: number };
const RADIUS = 0.35;

const blockout = new PollingUnitBlockout();
const world = new CollisionWorld(blockout.colliders);
afterAll(() => blockout.dispose());

/** The first sampled point along the chain where a walker of NPC radius would be inside a collider, or null. */
function firstBlocked(chain: readonly P[], step = 0.05): { at: P; segment: number; collider: string } | null {
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i]!;
    const b = chain[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const z = a.z + ((b.z - a.z) * k) / n;
      if (world.isBlocked(x, z, RADIUS - 0.01)) {
        const hit = world.all.find((c) => {
          const cx = Math.max(c.minX, Math.min(x, c.maxX));
          const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
          return Math.hypot(x - cx, z - cz) < RADIUS - 0.01;
        });
        return { at: { x, z }, segment: i, collider: hit?.id ?? '?' };
      }
    }
  }
  return null;
}

const expectClear = (label: string, chain: readonly P[]) => {
  const hit = firstBlocked(chain);
  expect(hit, `${label}: segment ${hit?.segment} blocked by ${hit?.collider} near (${hit?.at.x.toFixed(2)}, ${hit?.at.z.toFixed(2)})`).toBeNull();
};

describe('pedestrian routes never cross walls or fixed obstacles', () => {
  const stations = getPollingStationPoses();
  const slots = getQueueSlotPoses();

  it('every route marker stands in open ground', () => {
    for (const m of PU01_MARKERS.filter((x) => x.type === 'route_point')) {
      expect(world.isBlocked(m.position.x, m.position.z, RADIUS), m.id).toBe(false);
    }
  });

  it('the gate opening is wide enough for a walker, and the walls either side are really there', () => {
    const gate = getRoutePoint('route_gate_entry');
    expect(world.isBlocked(gate.x, gate.z, RADIUS)).toBe(false);
    expect(world.isBlocked(gate.x - 3, gate.z, RADIUS)).toBe(true);
    expect(world.isBlocked(gate.x + 3, gate.z, RADIUS)).toBe(true);
  });

  it('a straight line from the road to the queue WOULD cross the wall (so routing is needed)', () => {
    for (const from of getArrivalOutsidePoints()) {
      if (Math.abs(from.x) < 3) continue;
      expect(firstBlocked([from, getQueueApproachPoint()])).not.toBeNull();
    }
  });

  for (const spawn of getArrivalOutsidePoints()) {
    it(`entrance route from road point (${spawn.x}, ${spawn.z}) to the queue approach uses the gate and stays clear`, () => {
      const route = getEntranceRouteTo(spawn, getQueueApproachPoint());
      expectClear('route', [spawn, ...route]);
      expect(route.some((p) => Math.abs(p.z - 15) < 0.01 && p.x < -0.5 && p.x > -1.3)).toBe(true);
    });

    for (const [i, spot] of LOITER_SPOTS.entries()) {
      it(`entrance route from (${spawn.x}, ${spawn.z}) to loiter spot ${i} stays clear`, () => {
        expectClear('route', [spawn, ...getEntranceRouteTo(spawn, spot)]);
      });
    }
  }

  it('the approach into every queue slot (from behind, along the line) is clear', () => {
    const approach = getQueueApproachPoint();
    for (const slot of slots) expectClear('slot', [approach, { x: slot.x, z: slot.z }]);
    expectClear('line', [...slots].reverse().map((s) => ({ x: s.x, z: s.z })));
  });

  it('queue front to accreditation, ballot collection, booth, waiting points and ballot box are clear', () => {
    const chain: P[] = [
      slots[0]!,
      stations.accreditation,
      stations.ballotCollection,
      stations.votingBooth,
      ...getBoothToBoxRoute(stations),
      stations.ballotDeposit,
    ];
    expectClear('stations', chain);
    expectClear('booth waiting', [stations.ballotCollection, stations.boothWaitingPoint, stations.votingBooth]);
    expectClear('to box waiting point', [stations.votingBooth, stations.ballotBoxWaitingPoint]);
    expectClear('box waiting point to box', [stations.ballotBoxWaitingPoint, stations.ballotDeposit]);
  });

  it('the exit route from the ballot box out through the gate is clear', () => {
    expectClear('exit', [stations.ballotDeposit, ...getVoterExitRoute()]);
  });

  it('the post-vote routes from the ballot box to every observation, social and loiter spot are clear', () => {
    const targets: P[] = [...getObservationPoses(), ...LOITER_SPOTS, ...SOCIAL_ANCHORS];
    for (const t of targets) {
      expectClear(`to (${t.x}, ${t.z})`, [stations.ballotDeposit, ...getVoterObservationRoute(t)]);
    }
  });

  it('the exit route passes the queue line with room to spare', () => {
    for (const w of getVoterExitRoute()) {
      for (const s of slots) {
        if (Math.abs(w.z - s.z) < 0.6) expect(Math.abs(w.x - s.x)).toBeGreaterThan(1.0);
      }
    }
  });

  describe('scenario routes and poses', () => {
    it('the entry help spot and priority waiting pose stand in open ground', () => {
      for (const p of [getEntryHelpSpot(), getPriorityWaitingPose()]) {
        expect(world.isBlocked(p.x, p.z, RADIUS), `(${p.x}, ${p.z})`).toBe(false);
      }
    });

    it('the arrival gate to the entry help spot is clear', () => {
      expectClear('to help spot', [...getEntranceRouteTo(getArrivalOutsidePoints()[0]!, getEntryHelpSpot()), getEntryHelpSpot()]);
    });

    it('the priority route is clear, from the help spot to the waiting pose', () => {
      expectClear('priority', [getEntryHelpSpot(), ...getPriorityRoute(), getPriorityWaitingPose()]);
    });

    it('the turn-away route walks out through the gate without crossing a wall', () => {
      expectClear('turn away', [{ x: 3.5, z: 9 }, ...getTurnAwayRoute()]);
    });

    it('a voter the official could not verify can walk from the desk out of the gate', () => {
      expectClear('declined', [stations.accreditation, ...getDeclinedVoterRoute()]);
    });

    it('the priority lane keeps clear of the queue column', () => {
      for (const p of [...getPriorityRoute(), getPriorityWaitingPose()]) {
        for (const s of slots) {
          if (Math.abs(p.z - s.z) < 0.6) expect(Math.abs(p.x - s.x)).toBeGreaterThan(1.0);
        }
      }
    });
  });
});
