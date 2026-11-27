import type { ObservationDefinition, ObservationTuning, ObservationWorld, ObservedSituation } from './observationTypes';

const IDLE_STATES = new Set(['loitering', 'socializing', 'staying_to_observe']);
const IN_LINE_STATES = new Set(['queued', 'moving_forward']);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** A line long enough to be a worry, or any line that cannot move with people standing in it. */
const queuePressure: ObservationDefinition = {
  id: 'queue_pressure',
  category: 'queue_pressure',
  detect(world, t, out) {
    const q = world.queue;
    const long = q.length >= t.queuePressureLength;
    const stuck = q.held && q.length >= 2;
    if (!long && !stuck) return;
    out.push({
      id: 'queue_pressure',
      definitionId: 'queue_pressure',
      category: 'queue_pressure',
      x: q.tail.x,
      z: q.tail.z,
      severity: clamp01(q.length / Math.max(1, q.capacity)),
      civilianId: null,
    });
  },
  noticeKey: 'observe.queuePressure',
  clues: [
    { id: 'obs_queue_01', category: 'observation', text: { en: 'The line keeps growing, and nobody has told us how long this will take.', pcm: 'Di line dey grow, and nobody tell us how long e go take.' } },
    { id: 'obs_queue_02', category: 'observation', text: { en: 'We have been standing here a while now. Is the line even moving?', pcm: 'We don stand here for some time now. Di line dey even move?' } },
  ],
  marker: true,
  rangeScale: 1.2,
};

/** Anyone who still needs help: the fixed figures and the voters a procedural case has put in front of the player. */
const distressedVoter: ObservationDefinition = {
  id: 'distressed_voter',
  category: 'distressed_voter',
  detect(world, _t, out) {
    for (const r of world.needingHelp) {
      out.push({ id: `distressed:${r.id}`, definitionId: 'distressed_voter', category: 'distressed_voter', x: r.x, z: r.z, severity: 0.5, civilianId: r.civilianId });
    }
  },
  noticeKey: 'observe.distressedVoter',
  clues: [
    { id: 'obs_help_01', category: 'observation', text: { en: 'Excuse me... is anybody around? I do not know what to do.', pcm: 'Abeg... anybody dey? I no know wetin I go do.' } },
    { id: 'obs_help_02', category: 'observation', text: { en: 'Please, can someone help me? I think something is not right.', pcm: 'Abeg, person fit help me? I think say something no correct.' } },
  ],
  // They already have their own floating help marker.
  marker: false,
};

/** The line has been closed, so people still arriving are turned away at the door. */
const lineClosed: ObservationDefinition = {
  id: 'line_closed',
  category: 'blocked_access',
  detect(world, _t, out) {
    if (!world.queue.closed) return;
    out.push({ id: 'line_closed', definitionId: 'line_closed', category: 'blocked_access', x: world.places.queueStart.x, z: world.places.queueStart.z, severity: 0.7, civilianId: null });
  },
  noticeKey: 'observe.lineClosed',
  clues: [
    { id: 'obs_closed_01', category: 'observation', text: { en: 'They say the line is closed. What about those of us still outside?', pcm: 'Dem talk say dem don close di line. Wetin about us wey dey outside?' } },
  ],
  marker: true,
};

/** Two or more people held up in each other's way, away from the line. */
const gateJam: ObservationDefinition = {
  id: 'gate_jam',
  category: 'blocked_access',
  detect(world, t, out) {
    const stuck = world.people.filter((p) => p.blockedSeconds >= t.blockedSeconds && !IN_LINE_STATES.has(p.state));
    if (stuck.length < 2) return;
    const first = stuck[0]!;
    const near = stuck.filter((p) => Math.hypot(p.x - first.x, p.z - first.z) <= 3.5);
    if (near.length < 2) return;
    let x = 0;
    let z = 0;
    for (const p of near) {
      x += p.x;
      z += p.z;
    }
    out.push({ id: 'gate_jam', definitionId: 'gate_jam', category: 'blocked_access', x: x / near.length, z: z / near.length, severity: clamp01(near.length / 4), civilianId: first.id });
  },
  noticeKey: 'observe.gateJam',
  clues: [
    { id: 'obs_jam_01', category: 'observation', text: { en: 'Please, let us pass! We are stuck here.', pcm: 'Abeg, make una give us road! We don jam for here.' } },
  ],
  marker: true,
};

/** Several people standing close together who are not in the line. */
const unusualCrowd: ObservationDefinition = {
  id: 'unusual_crowd',
  category: 'unusual_crowd',
  detect(world, t, out) {
    const idle = world.people.filter((p) => IDLE_STATES.has(p.state));
    if (idle.length < t.crowdSize) return;
    let best: { x: number; z: number; n: number; lead: string } | null = null;
    for (const a of idle) {
      let n = 0;
      let sx = 0;
      let sz = 0;
      for (const b of idle) {
        if (Math.hypot(a.x - b.x, a.z - b.z) <= t.crowdRadius) {
          n++;
          sx += b.x;
          sz += b.z;
        }
      }
      if (n >= t.crowdSize && (!best || n > best.n)) best = { x: sx / n, z: sz / n, n, lead: a.id };
    }
    if (!best) return;
    out.push({ id: 'unusual_crowd', definitionId: 'unusual_crowd', category: 'unusual_crowd', x: best.x, z: best.z, severity: clamp01(best.n / (t.crowdSize * 2)), civilianId: best.lead });
  },
  noticeKey: 'observe.unusualCrowd',
  clues: [
    { id: 'obs_crowd_01', category: 'observation', text: { en: 'Why is everybody gathering over there? Did something happen?', pcm: 'Wetin dey happen for there? Why people dey gather so?' } },
  ],
  marker: true,
};

/** Equipment at the accreditation desk has stopped, and the line is held behind it. */
const deviceFault: ObservationDefinition = {
  id: 'device_fault',
  category: 'unattended_problem',
  detect(world, _t, out) {
    if (!world.deviceFault) return;
    out.push({ id: 'device_fault', definitionId: 'device_fault', category: 'unattended_problem', x: world.places.desk.x, z: world.places.desk.z, severity: 0.6, civilianId: null });
  },
  noticeKey: 'observe.deviceFault',
  clues: [
    { id: 'obs_device_01', category: 'observation', text: { en: 'The device at the desk is not working. Is anybody fixing it?', pcm: 'Di device for di table no dey work. Anybody dey fix am?' } },
  ],
  marker: true,
};

/** Every kind of issue observation can notice today. Later systems add theirs with `ObservationSystem.register`. */
export const OBSERVATION_DEFINITIONS: readonly ObservationDefinition[] = [
  queuePressure,
  distressedVoter,
  lineClosed,
  gateJam,
  unusualCrowd,
  deviceFault,
];

export type { ObservationTuning, ObservationWorld, ObservedSituation };
