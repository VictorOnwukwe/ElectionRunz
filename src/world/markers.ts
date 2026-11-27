/**
 * Data-driven gameplay markers for Act 1 Polling Unit 01 (PU-01).
 * Completely decoupled from Three.js scene hierarchy and mesh names.
 */

export type MarkerType =
  | 'player_spawn'
  | 'queue_start'
  | 'queue_end'
  | 'queue_slot'
  | 'accreditation'
  | 'ballot_collection'
  | 'voting_booth'
  | 'ballot_deposit'
  | 'official'
  | 'civilian_spawn'
  | 'security'
  | 'incident_entry'
  | 'flee_point'
  | 'arrival_zone'
  | 'information'
  | 'route_point';

export interface MarkerPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface MarkerRotation {
  /** Y-axis rotation in radians (facing direction) */
  readonly yaw: number;
}

export interface GameplayMarker {
  readonly id: string;
  readonly type: MarkerType;
  readonly label: string;
  readonly position: MarkerPosition;
  readonly rotation?: MarkerRotation;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Authoritative marker definitions for PU-01 (Community Primary School).
 * Dimensions and coordinates in meters (Three.js world units).
 * Coordinate system:
 * - South (+Z): Roadside approach and main gate entrance
 * - North (-Z): Primary school building mass and shaded polling canopy
 * - East (+X): Polling canopy, voter queue, booth, and ballot box
 * - West (-X): Open compound forecourt, shade trees, and bystander area
 */
export const PU01_MARKERS: readonly GameplayMarker[] = [
  // 1. Player Spawn (Roadside approach outside the school gate)
  {
    id: 'player_spawn',
    type: 'player_spawn',
    label: 'Player Spawn (Roadside)',
    position: { x: 0, y: 0, z: 21 },
    rotation: { yaw: Math.PI }, // Facing North towards gate
  },

  // 1b. Arrival zone: just inside the gate. Reaching it completes the tutorial's
  // "approach the polling unit" step. Radius lives in metadata so it stays data.
  {
    id: 'arrival_zone',
    type: 'arrival_zone',
    label: 'Arrival Zone (Inside the Gate)',
    position: { x: 0, y: 0, z: 11.5 },
    metadata: { radius: 2.5 },
  },

  // 1c. Notice board interaction point: the tutorial's harmless "check the
  // polling information" interaction. The board mesh sits just north of it.
  {
    id: 'info_board_point',
    type: 'information',
    label: 'Polling Unit Notice Board',
    position: { x: -3.5, y: 0, z: 12.6 },
    rotation: { yaw: 0 }, // Player stands here facing +Z, toward the board
  },

  // 2. Queue Markers (Voter line leading towards official accreditation table)
  {
    id: 'queue_start',
    type: 'queue_start',
    label: 'Queue Start (Line Tail)',
    position: { x: 3.5, y: 0, z: 5.5 },
    rotation: { yaw: Math.PI },
  },
  {
    id: 'queue_slot_6',
    type: 'queue_slot',
    label: 'Queue Slot 6',
    position: { x: 3.5, y: 0, z: 4.2 },
    rotation: { yaw: Math.PI },
    metadata: { slotIndex: 6 },
  },
  {
    id: 'queue_slot_5',
    type: 'queue_slot',
    label: 'Queue Slot 5',
    position: { x: 3.5, y: 0, z: 3.0 },
    rotation: { yaw: Math.PI },
    metadata: { slotIndex: 5 },
  },
  {
    id: 'queue_slot_4',
    type: 'queue_slot',
    label: 'Queue Slot 4',
    position: { x: 3.5, y: 0, z: 1.8 },
    rotation: { yaw: Math.PI },
    metadata: { slotIndex: 4 },
  },
  {
    id: 'queue_slot_3',
    type: 'queue_slot',
    label: 'Queue Slot 3',
    position: { x: 3.5, y: 0, z: 0.6 },
    rotation: { yaw: Math.PI },
    metadata: { slotIndex: 3 },
  },
  {
    id: 'queue_slot_2',
    type: 'queue_slot',
    label: 'Queue Slot 2',
    position: { x: 3.5, y: 0, z: -0.6 },
    rotation: { yaw: Math.PI },
    metadata: { slotIndex: 2 },
  },
  {
    id: 'queue_slot_1',
    type: 'queue_slot',
    label: 'Queue Slot 1 (Head of Line)',
    position: { x: 3.5, y: 0, z: -1.8 },
    rotation: { yaw: Math.PI },
    metadata: { slotIndex: 1 },
  },
  {
    id: 'queue_end',
    type: 'queue_end',
    label: 'Queue End (Next for Accreditation)',
    position: { x: 3.5, y: 0, z: -1.8 },
    rotation: { yaw: Math.PI },
  },

  // 3. Official Stations (Under the Green Polling Canopy)
  {
    id: 'official_presiding_officer',
    type: 'official',
    label: 'Presiding Officer (PO)',
    position: { x: 2.5, y: 0, z: -5.0 },
    rotation: { yaw: 0 }, // Facing South towards voters
    metadata: { role: 'PO' },
  },
  {
    id: 'official_apo_accreditation',
    type: 'official',
    label: 'APO 1 (Accreditation / BVAS)',
    position: { x: 3.5, y: 0, z: -5.0 },
    rotation: { yaw: 0 },
    metadata: { role: 'APO1_BVAS' },
  },
  {
    id: 'official_apo_ballot',
    type: 'official',
    label: 'APO 2 (Ballot Paper Issuance)',
    position: { x: 4.5, y: 0, z: -5.0 },
    rotation: { yaw: 0 },
    metadata: { role: 'APO2_BALLOT' },
  },

  // 4. Interaction Points
  {
    id: 'accreditation_point',
    type: 'accreditation',
    label: 'Accreditation Point (BVAS Station)',
    position: { x: 3.5, y: 0, z: -3.0 },
    rotation: { yaw: Math.PI },
  },
  {
    id: 'ballot_collection_point',
    type: 'ballot_collection',
    label: 'Ballot Collection Point',
    position: { x: 4.5, y: 0, z: -3.0 },
    rotation: { yaw: Math.PI },
  },
  {
    id: 'voting_booth_point',
    type: 'voting_booth',
    label: 'Private Voting Booth',
    position: { x: 6.8, y: 0, z: -2.8 },
    rotation: { yaw: Math.PI },
  },
  {
    id: 'ballot_deposit_point',
    type: 'ballot_deposit',
    label: 'Ballot Box Deposit Point',
    position: { x: 5.2, y: 0, z: -0.2 },
    rotation: { yaw: Math.PI },
  },

  // 5. Security Personnel Positions
  {
    id: 'security_gate_officer',
    type: 'security',
    label: 'Police Officer (School Gate)',
    position: { x: -2.8, y: 0, z: 13.8 },
    rotation: { yaw: Math.PI * 0.25 },
    metadata: { agency: 'Police' },
  },
  {
    id: 'security_canopy_officer',
    type: 'security',
    label: 'Civil Defence Officer (Canopy Perimeter)',
    position: { x: 0.8, y: 0, z: -3.5 },
    rotation: { yaw: -Math.PI * 0.25 },
    metadata: { agency: 'NSCDC' },
  },

  // 6. Civilian Spawn & Waiting Positions
  {
    id: 'civilian_tree_shade_1',
    type: 'civilian_spawn',
    label: 'Civilian Waiting (Under Shade Tree)',
    position: { x: -6.5, y: 0, z: 2.5 },
  },
  {
    id: 'civilian_tree_shade_2',
    type: 'civilian_spawn',
    label: 'Civilian Waiting (Tree Bench)',
    position: { x: -6.8, y: 0, z: 0.8 },
  },
  {
    id: 'civilian_courtyard_bystander_1',
    type: 'civilian_spawn',
    label: 'Courtyard Bystander',
    position: { x: -3.5, y: 0, z: 7.0 },
  },
  {
    id: 'civilian_veranda_observer',
    type: 'civilian_spawn',
    label: 'School Veranda Observer',
    position: { x: -5.0, y: 0, z: -11.0 },
  },

  // 6b. Pedestrian route markers. Autonomous voters walk spawn -> gate -> polling area ->
  // queue approach using these, never straight lines through walls. Every segment between
  // them is checked against the world colliders in markers.test.ts.
  {
    id: 'route_arrival_outside_center',
    type: 'route_point',
    label: 'Route: Arrival Outside (Road Centre)',
    position: { x: 0, y: 0, z: 22 },
  },
  {
    id: 'route_arrival_outside_east',
    type: 'route_point',
    label: 'Route: Arrival Outside (Road East)',
    position: { x: 8, y: 0, z: 22 },
  },
  {
    id: 'route_arrival_outside_west',
    type: 'route_point',
    label: 'Route: Arrival Outside (Road West)',
    position: { x: -8, y: 0, z: 22 },
  },
  {
    id: 'route_gate_approach',
    type: 'route_point',
    label: 'Route: Gate Approach (Roadside, entering lane)',
    position: { x: -0.9, y: 0, z: 17.5 },
  },
  {
    id: 'route_gate_entry',
    type: 'route_point',
    label: 'Route: Gate Entry (West half of the Gate Opening)',
    position: { x: -0.9, y: 0, z: 15 },
  },
  {
    id: 'route_polling_area_entry',
    type: 'route_point',
    label: 'Route: Polling Area Entry (Just Inside the Gate)',
    position: { x: -0.9, y: 0, z: 12.5 },
  },
  {
    id: 'route_queue_approach',
    type: 'route_point',
    label: 'Route: Queue Approach (Behind the Last Slot)',
    position: { x: 3.5, y: 0, z: 9 },
  },

  // 7. Future Incident Entry Points
  {
    id: 'incident_entry_main_gate',
    type: 'incident_entry',
    label: 'Incident Entry (Main Gate Road)',
    position: { x: 0, y: 0, z: 18.0 },
    rotation: { yaw: Math.PI },
  },
  {
    id: 'incident_entry_east_wall_breach',
    type: 'incident_entry',
    label: 'Incident Entry (East Wall Breach)',
    position: { x: 19.0, y: 0, z: 1.0 },
    rotation: { yaw: -Math.PI * 0.5 },
  },

  // 8. Future Flee / Evacuation Points
  {
    id: 'flee_point_main_gate',
    type: 'flee_point',
    label: 'Evacuation Exit (Main Gate to Road)',
    position: { x: 0, y: 0, z: 24.0 },
  },
  {
    id: 'flee_point_school_rear_west',
    type: 'flee_point',
    label: 'Evacuation Exit (Behind Classrooms West)',
    position: { x: -16.0, y: 0, z: -19.0 },
  },
  {
    id: 'flee_point_school_rear_east',
    type: 'flee_point',
    label: 'Evacuation Exit (Behind Classrooms East)',
    position: { x: 14.0, y: 0, z: -19.0 },
  },
];

/**
 * Marker registry lookup helpers.
 */

/** True when (x, z) is within `radius` metres of the marker on the ground plane. */
export function isWithinMarker(marker: GameplayMarker, x: number, z: number, radius: number): boolean {
  const dx = x - marker.position.x;
  const dz = z - marker.position.z;
  return dx * dx + dz * dz <= radius * radius;
}

/** The radius stored in a marker's metadata, if it has a valid one. */
export function getMarkerRadius(marker: GameplayMarker): number | undefined {
  const r = marker.metadata?.radius;
  return typeof r === 'number' && Number.isFinite(r) && r > 0 ? r : undefined;
}

export function getMarker(id: string): GameplayMarker | undefined {
  return PU01_MARKERS.find((m) => m.id === id);
}

export function getMarkersByType(type: MarkerType): readonly GameplayMarker[] {
  return PU01_MARKERS.filter((m) => m.type === type);
}

export function getQueueSlots(): readonly GameplayMarker[] {
  return PU01_MARKERS.filter((m) => m.type === 'queue_slot').sort((a, b) => {
    const idxA = (a.metadata?.slotIndex as number) ?? 0;
    const idxB = (b.metadata?.slotIndex as number) ?? 0;
    return idxA - idxB;
  });
}

/** Slot poses for the voter queue, slot 1 (front) first. */
export function getQueueSlotPoses(): readonly { x: number; z: number; yaw: number }[] {
  return getQueueSlots().map((m) => ({ x: m.position.x, z: m.position.z, yaw: m.rotation?.yaw ?? 0 }));
}

/** Poses of the four sequential polling stations and local waiting points. */
export interface PollingStationPoses {
  readonly accreditation: { readonly x: number; readonly z: number; readonly yaw: number };
  readonly ballotCollection: { readonly x: number; readonly z: number; readonly yaw: number };
  readonly votingBooth: { readonly x: number; readonly z: number; readonly yaw: number };
  readonly ballotDeposit: { readonly x: number; readonly z: number; readonly yaw: number };
  readonly boothWaitingPoint: { readonly x: number; readonly z: number };
  readonly ballotBoxWaitingPoint: { readonly x: number; readonly z: number };
}

export function getPollingStationPoses(): PollingStationPoses {
  const acc = getMarker('accreditation_point');
  const bal = getMarker('ballot_collection_point');
  const booth = getMarker('voting_booth_point');
  const dep = getMarker('ballot_deposit_point');

  return {
    accreditation: {
      x: acc?.position.x ?? 3.5,
      z: acc?.position.z ?? -3.0,
      yaw: acc?.rotation?.yaw ?? Math.PI,
    },
    ballotCollection: {
      x: bal?.position.x ?? 4.5,
      z: bal?.position.z ?? -3.0,
      yaw: bal?.rotation?.yaw ?? Math.PI,
    },
    votingBooth: {
      x: booth?.position.x ?? 6.8,
      z: booth?.position.z ?? -2.8,
      yaw: booth?.rotation?.yaw ?? Math.PI,
    },
    ballotDeposit: {
      x: dep?.position.x ?? 5.2,
      z: dep?.position.z ?? -0.2,
      yaw: dep?.rotation?.yaw ?? Math.PI,
    },
    boothWaitingPoint: { x: 5.6, z: -3.0 },
    // Level with the box on its open side, so walking from here to the box never crosses the stand.
    ballotBoxWaitingPoint: { x: 6.8, z: 0.9 },
  };
}

/**
 * Poses where post-vote observers stand in the school compound.
 * Dispersed across tree shade, courtyard, and school veranda.
 */
export function getObservationPoses(): readonly { x: number; z: number; yaw: number }[] {
  return [
    { x: -6.5, z: 2.5, yaw: Math.PI * 0.25 },
    { x: -6.8, z: 0.8, yaw: Math.PI * 0.3 },
    { x: -3.5, z: 7.0, yaw: Math.PI * 0.1 },
    { x: -5.0, z: -11.0, yaw: -Math.PI * 0.1 },
  ];
}

/**
 * Waypoints for departing voters to safely walk out of the polling area
 * through the front gate and toward the off-screen roadside despawn point.
 * Avoids cutting through queue occupants or walls.
 */
export function getVoterExitRoute(): readonly { x: number; z: number }[] {
  return [
    { x: 5.2, z: 1.5 },
    { x: 5.0, z: 6.5 },
    { x: 2.0, z: 9.0 },
    // Leaving uses the east half of the gate opening and arriving the west half, so the two never meet head-on.
    { x: 0.9, z: 13.5 },
    { x: 0.9, z: 15.0 },
    { x: 0.9, z: 16.5 },
    { x: 0.9, z: 26.0 },
  ];
}

/**
 * Route from ballot deposit to west observation area without cutting through the queue.
 */
export function getVoterObservationRoute(targetPose: { x: number; z: number }): readonly { x: number; z: number }[] {
  return [
    { x: 5.2, z: 1.5 },
    { x: 5.0, z: 6.5 },
    { x: 1.0, z: 8.0 },
    { x: 0.0, z: 8.0 },
    { x: targetPose.x, z: targetPose.z },
  ];
}

/** XZ position of a route marker. Throws on an unknown id so a typo fails loudly in tests. */
export function getRoutePoint(id: string): { x: number; z: number } {
  const m = getMarker(id);
  if (!m || m.type !== 'route_point') throw new Error(`Unknown route marker: ${id}`);
  return { x: m.position.x, z: m.position.z };
}

/** The road-side spawn points for arriving voters (the `arrivalOutside` markers). */
export function getArrivalOutsidePoints(): readonly { x: number; z: number; yaw: number }[] {
  return ['route_arrival_outside_center', 'route_arrival_outside_east', 'route_arrival_outside_west'].map((id) => ({
    ...getRoutePoint(id),
    yaw: Math.PI,
  }));
}

/**
 * Where arriving voters wait to be given a queue slot: just behind the last possible
 * slot, in line with the queue. `lastSlotZ` is the z of the final slot; the point never
 * moves closer than the marker.
 */
export function getQueueApproachPoint(lastSlotZ?: number): { x: number; z: number } {
  const base = getRoutePoint('route_queue_approach');
  if (lastSlotZ === undefined) return base;
  return { x: base.x, z: Math.max(base.z, lastSlotZ + 1.8) };
}

/**
 * Waypoints for incoming civilians arriving from the roadside, in order:
 * arrival lane -> gate approach -> gate entry -> polling-area entry -> queue approach -> target.
 * Walking these keeps voters on the road side of the perimeter wall until they reach the
 * gate opening. Spawns already inside the compound walk straight to the target.
 */
export function getEntranceRouteTo(
  spawnPoint: { x: number; z: number },
  targetPoint: { x: number; z: number },
): readonly { x: number; z: number }[] {
  const waypoints: { x: number; z: number }[] = [];

  const gate = getRoutePoint('route_gate_entry');
  if (spawnPoint.z > gate.z - 0.2) {
    const approach = getRoutePoint('route_gate_approach');
    // Slide along the road to the gate's line first, so the wall is never crossed on a diagonal.
    if (Math.abs(spawnPoint.x - approach.x) > 1.5) waypoints.push({ x: spawnPoint.x, z: approach.z + 1.5 });
    waypoints.push(approach, gate, getRoutePoint('route_polling_area_entry'));

    // Heading into the queue area on the east side: pass the queue approach first.
    if (targetPoint.x >= 2.0 && targetPoint.z < 12.0) {
      waypoints.push(getRoutePoint('route_queue_approach'));
    }
  }

  waypoints.push({ x: targetPoint.x, z: targetPoint.z });
  return waypoints;
}

/**
 * Where a voter who needs help stands, just inside the gate and clear of the arrival route, so the
 * player can walk up and talk to them without anyone being in the way.
 */
export function getEntryHelpSpot(): { x: number; z: number; yaw: number } {
  return { x: 0.8, z: 11.2, yaw: Math.PI * 0.85 };
}

/** Where a priority voter waits beside the accreditation desk until the official can see them. */
export function getPriorityWaitingPose(): { x: number; z: number; yaw: number } {
  return { x: 1.9, z: -1.4, yaw: Math.PI };
}

/**
 * Waypoints from the entry help spot to the priority waiting point: down the clear lane west of the
 * queue (the line stands at x = 3.5), never through it.
 */
export function getPriorityRoute(): readonly { x: number; z: number }[] {
  return [
    { x: 1.2, z: 10.5 },
    { x: 1.7, z: 3.0 },
  ];
}

/**
 * Route out for a voter the accreditation official could not verify: from the accreditation desk west
 * to the lane beside the queue, up it, and out through the gate.
 */
export function getDeclinedVoterRoute(): readonly { x: number; z: number }[] {
  return [{ x: 1.9, z: -2.4 }, ...getPriorityRoute().slice().reverse(), ...getTurnAwayRoute()];
}

/**
 * Walk-out route for someone who is turned away or leaves before voting: from the front courtyard
 * straight to the gate and out to the road. (The tail of the post-vote exit route, which already
 * clears the gate opening.)
 */
export function getTurnAwayRoute(): readonly { x: number; z: number }[] {
  return getVoterExitRoute().slice(3);
}

/**
 * Waypoints for walking from the voting booth to the ballot box. The box's stand sits between
 * them, so a straight line clips it; this steps out level with the box first and then walks in
 * along the open side.
 */
export function getBoothToBoxRoute(stations: PollingStationPoses): readonly { x: number; z: number }[] {
  return [{ x: stations.votingBooth.x, z: stations.ballotDeposit.z }];
}

/** Where a served civilian walks before leaving the scene (retained for backward compatibility). */
export function getQueueDepartureRoute(): readonly { x: number; z: number }[] {
  const route: { x: number; z: number }[] = [];
  for (const id of ['accreditation_point', 'voting_booth_point']) {
    const m = getMarker(id);
    if (m) route.push({ x: m.position.x, z: m.position.z });
  }
  return route;
}
