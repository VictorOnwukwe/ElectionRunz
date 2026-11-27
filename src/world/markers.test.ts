import { describe, expect, it } from 'vitest';
import {
  getMarker,
  getMarkerRadius,
  isWithinMarker,
  getMarkersByType,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getQueueSlots,
  PU01_MARKERS,
  type MarkerType,
} from './markers';

describe('Gameplay Markers data architecture', () => {
  it('defines all required gameplay markers for Act 1 PU-01', () => {
    const requiredTypes: MarkerType[] = [
      'player_spawn',
      'queue_start',
      'queue_end',
      'queue_slot',
      'accreditation',
      'ballot_collection',
      'voting_booth',
      'ballot_deposit',
      'official',
      'civilian_spawn',
      'security',
      'incident_entry',
      'flee_point',
    ];

    for (const type of requiredTypes) {
      const markers = getMarkersByType(type);
      expect(markers.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('guarantees each marker has unique id, label, and valid 3D coordinates', () => {
    const ids = new Set<string>();

    for (const m of PU01_MARKERS) {
      expect(ids.has(m.id)).toBe(false);
      ids.add(m.id);

      expect(m.label.length).toBeGreaterThan(0);
      expect(typeof m.position.x).toBe('number');
      expect(typeof m.position.y).toBe('number');
      expect(typeof m.position.z).toBe('number');

      // Finite non-NaN coordinates
      expect(Number.isFinite(m.position.x)).toBe(true);
      expect(Number.isFinite(m.position.y)).toBe(true);
      expect(Number.isFinite(m.position.z)).toBe(true);
    }
  });

  it('retrieves specific markers by id', () => {
    const playerSpawn = getMarker('player_spawn');
    expect(playerSpawn).toBeDefined();
    expect(playerSpawn?.type).toBe('player_spawn');
    expect(playerSpawn?.position.z).toBeGreaterThan(15); // Outside roadside approach

    const votingBooth = getMarker('voting_booth_point');
    expect(votingBooth).toBeDefined();
    expect(votingBooth?.type).toBe('voting_booth');

    const ballotBox = getMarker('ballot_deposit_point');
    expect(ballotBox).toBeDefined();
    expect(ballotBox?.type).toBe('ballot_deposit');

    const nonExistent = getMarker('does_not_exist');
    expect(nonExistent).toBeUndefined();
  });

  it('provides sequentially ordered queue slots', () => {
    const slots = getQueueSlots();
    expect(slots.length).toBe(6);

    for (let i = 0; i < slots.length; i++) {
      expect(slots[i].metadata?.slotIndex).toBe(i + 1);
    }

    // Slot 1 is closer to the official desk (lower Z) than Slot 6 (higher Z)
    expect(slots[0].position.z).toBeLessThan(slots[slots.length - 1].position.z);
  });

  it('defines officials with expected administrative roles', () => {
    const officials = getMarkersByType('official');
    expect(officials.length).toBe(3);

    const roles = officials.map((o) => o.metadata?.role);
    expect(roles).toContain('PO');
    expect(roles).toContain('APO1_BVAS');
    expect(roles).toContain('APO2_BALLOT');
  });

  it('defines future incident entry and evacuation flee points', () => {
    const incidentEntries = getMarkersByType('incident_entry');
    expect(incidentEntries.length).toBeGreaterThanOrEqual(2);

    const fleePoints = getMarkersByType('flee_point');
    expect(fleePoints.length).toBeGreaterThanOrEqual(2);
  });

  it('defines the tutorial arrival zone and notice board, inside the gate', () => {
    const zone = getMarker('arrival_zone');
    expect(zone?.type).toBe('arrival_zone');
    expect(getMarkerRadius(zone!)).toBeGreaterThan(0);
    // The front wall and gate are at z = 15; the zone must be on the compound side.
    expect(zone!.position.z).toBeLessThan(15);

    const board = getMarker('info_board_point');
    expect(board?.type).toBe('information');
    expect(board!.position.z).toBeLessThan(15);
  });

  it('isWithinMarker and getMarkerRadius behave at the edges', () => {
    const zone = getMarker('arrival_zone')!;
    const r = getMarkerRadius(zone)!;
    expect(isWithinMarker(zone, zone.position.x, zone.position.z, r)).toBe(true);
    expect(isWithinMarker(zone, zone.position.x + r + 0.01, zone.position.z, r)).toBe(false);
    expect(getMarkerRadius(getMarker('player_spawn')!)).toBeUndefined();
  });

  it('the player can reach the arrival zone and board from spawn (not inside a collider)', async () => {
    const { PollingUnitBlockout } = await import('./PollingUnitBlockout');
    const { CollisionWorld } = await import('./collision');
    const world = new CollisionWorld(new PollingUnitBlockout().colliders);
    for (const id of ['arrival_zone', 'info_board_point', 'queue_start']) {
      const m = getMarker(id)!;
      expect(world.isBlocked(m.position.x, m.position.z)).toBe(false);
    }
  });
});

describe('queue marker helpers', () => {
  it('slot poses are front first, evenly stepped and match the slot markers', () => {
    const poses = getQueueSlotPoses();
    expect(poses.length).toBe(getQueueSlots().length);
    expect(poses[0]).toMatchObject({ x: 3.5, z: -1.8 });
    for (let i = 1; i < poses.length; i++) expect(poses[i]!.z).toBeGreaterThan(poses[i - 1]!.z);
  });

  it('the departure route runs from the accreditation point to the voting booth', () => {
    const route = getQueueDepartureRoute();
    expect(route).toEqual([
      { x: getMarker('accreditation_point')!.position.x, z: getMarker('accreditation_point')!.position.z },
      { x: getMarker('voting_booth_point')!.position.x, z: getMarker('voting_booth_point')!.position.z },
    ]);
  });

  it('getEntranceRouteTo routes roadside spawns (Z > 14.8) through the front gate opening at Z=15', async () => {
    const { getEntranceRouteTo } = await import('./markers');
    const spawnOutside = { x: 8.0, z: 22.0 };
    const queueTarget = { x: 3.5, z: 5.5 };
    const route = getEntranceRouteTo(spawnOutside, queueTarget);

    expect(route.length).toBeGreaterThan(0);
    // Entering voters use the west half of the 4 m opening (x from -2 to 2), clear of the posts.
    const gatePoint = route.find((p) => Math.abs(p.z - 15) <= 1.0);
    expect(gatePoint).toBeDefined();
    expect(gatePoint!.x).toBeLessThan(-0.5);
    expect(gatePoint!.x).toBeGreaterThan(-1.3);

    // Spawns already inside the compound (Z <= 14.8) don't need the gate detour
    const spawnInside = { x: 2.0, z: 10.0 };
    const insideRoute = getEntranceRouteTo(spawnInside, queueTarget);
    expect(insideRoute).toEqual([queueTarget]);
  });

  it('getVoterExitRoute navigates south around queue before exiting through the gate', async () => {
    const { getVoterExitRoute } = await import('./markers');
    const exitRoute = getVoterExitRoute();
    expect(exitRoute.length).toBeGreaterThanOrEqual(3);

    // Starts south of ballot box area
    expect(exitRoute[0]!.z).toBeGreaterThan(0);
    // Leaves through the east half of the gate opening, so arrivals and leavers never meet head-on.
    const gatePoint = exitRoute.find((p) => Math.abs(p.z - 15.0) <= 0.5);
    expect(gatePoint).toBeDefined();
    expect(gatePoint!.x).toBeGreaterThan(0.5);
    expect(gatePoint!.x).toBeLessThan(1.3);
    // Ends offscreen on roadside
    expect(exitRoute[exitRoute.length - 1]!.z).toBeGreaterThan(20);
  });
});
