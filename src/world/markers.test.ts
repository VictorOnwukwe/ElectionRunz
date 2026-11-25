import { describe, expect, it } from 'vitest';
import {
  getMarker,
  getMarkersByType,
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
});
