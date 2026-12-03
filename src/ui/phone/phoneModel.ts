import type { JournalEvidenceView, JournalObjectiveView, JournalView } from '../../investigation/journal';
import type { EvidenceStatus, KnowledgeAccess, MissionStatus } from '../../investigation/contracts';
import { formatClockTime } from '../../election/clock/ElectionClock';
import type { ReadinessBand } from '../../election/readiness/PollingUnitReadiness';

/**
 * The phone's read model (Prompt 44). Pure: built only from the player-known journal projection, the visible clock,
 * the readiness band and each source's public role. It never sees cover, allegiance, variant, revision or claim truth,
 * and it carries no person ids, objective ids or claim ids in anything it asks the UI to render.
 *
 * Text is returned as localization keys with parameters (`PhoneText`), so a language switch only re-renders.
 */

export type PhoneGuidance = 'clear' | 'standard' | 'subtle';

/** A localizable line. `keyParams` values are themselves text keys, translated before substitution. */
export interface PhoneText {
  readonly key: string;
  readonly params?: Readonly<Record<string, string | number>>;
  readonly keyParams?: Readonly<Record<string, string>>;
}

export interface PhoneObjectiveItem {
  readonly text: PhoneText;
  readonly status: JournalObjectiveView['status'];
  readonly statusText: PhoneText;
  /** Closing time as HH:MM, when the objective has one and is still open. */
  readonly closesAt?: string;
  readonly closingSoon: boolean;
  /** Difficulty-dependent next steps (none on Hard). */
  readonly steps: readonly PhoneText[];
  /** In-world leads (all on Easy and Medium, the first on Hard). */
  readonly leads: readonly PhoneText[];
  /** Official acknowledgement of a report (what the official said; never what they will do). */
  readonly acknowledgement?: PhoneText;
}

export interface PhoneMissionItem {
  readonly title: PhoneText;
  readonly kind: 'primary' | 'optional';
  readonly status: MissionStatus;
  readonly statusText: PhoneText;
  readonly current: readonly PhoneObjectiveItem[];
  /** Done, partly done, missed and no-longer-current objectives, kept as history. */
  readonly history: readonly PhoneObjectiveItem[];
}

export interface PhoneSourceItem {
  readonly who: PhoneText;
  readonly how: PhoneText;
  readonly at: string;
}

export interface PhoneClaimItem {
  readonly claim: PhoneText;
  readonly status: EvidenceStatus;
  readonly statusText: PhoneText;
  readonly sources: readonly PhoneSourceItem[];
  readonly conflicts: readonly PhoneText[];
  /** Easy only: what this status means for the player. */
  readonly note?: PhoneText;
}

export interface PhoneObservationItem {
  readonly text: PhoneText;
  readonly statusText: PhoneText;
  readonly at: string;
}

export interface PhoneTimelineItem {
  readonly at: string;
  readonly minutes: number;
  readonly past: boolean;
  readonly kind: 'milestone' | 'deadline' | 'evidence';
  readonly text: PhoneText;
}

export interface PhoneModel {
  readonly now: string;
  readonly readiness: PhoneText | null;
  readonly missions: readonly PhoneMissionItem[];
  readonly evidence: readonly PhoneClaimItem[];
  readonly observations: readonly PhoneObservationItem[];
  readonly timeline: readonly PhoneTimelineItem[];
  /** Essential control and reporting help, the same on every difficulty. */
  readonly help: readonly PhoneText[];
}

export interface PhoneModelInput {
  readonly journal: JournalView;
  readonly guidance: PhoneGuidance;
  readonly nowMinutes: number;
  /** Election clock start (minutes since midnight), to turn evidence times into clock times. */
  readonly clockStartMinutes: number;
  readonly milestones: readonly { readonly id: string; readonly atMinutes: number }[];
  readonly readinessBand: ReadinessBand | null;
  /** The source's visible role (public, like their clothes), or undefined. Never knowledge or allegiance. */
  readonly roleOf: (sourceNpcId: string) => string | undefined;
}

/** How long before an objective closes the phone calls it "closing soon" (fictional minutes). */
export const CLOSING_SOON_MINUTES = 30;
/** Roles with their own wording; anyone else is "someone". */
export const PHONE_ROLES = ['voter', 'vendor', 'local_resident', 'observer', 'official'] as const;

const CURRENT: readonly JournalObjectiveView['status'][] = ['available', 'active'];
const CLAIM_PRIORITY: readonly EvidenceStatus[] = ['disproven', 'disputed', 'outdated', 'corroborated', 'unverified'];

export function minutesOfElapsed(clockStartMinutes: number, elapsedSeconds: number): number {
  return clockStartMinutes + Math.floor(Math.max(0, elapsedSeconds) / 60);
}

export function roleText(roleId: string | undefined): PhoneText {
  return { key: `phone.role.${roleId && (PHONE_ROLES as readonly string[]).includes(roleId) ? roleId : 'someone'}` };
}

export function buildPhoneModel(input: PhoneModelInput): PhoneModel {
  const { journal, guidance, nowMinutes } = input;
  const cluesByObjective = new Map<string, string[]>();
  for (const c of journal.clues) {
    const list = cluesByObjective.get(c.objectiveId) ?? [];
    list.push(c.textKey);
    cluesByObjective.set(c.objectiveId, list);
  }

  const objectiveItem = (o: JournalObjectiveView): PhoneObjectiveItem => {
    const open = CURRENT.includes(o.status);
    const closesAt = open && o.closesAtMinutes !== undefined ? formatClockTime(o.closesAtMinutes) : undefined;
    const closingSoon = open && o.closesAtMinutes !== undefined && o.closesAtMinutes - nowMinutes <= CLOSING_SOON_MINUTES && o.closesAtMinutes >= nowMinutes;
    const allLeads = open ? (cluesByObjective.get(o.objectiveId) ?? []) : [];
    const leads = (guidance === 'subtle' ? allLeads.slice(0, 1) : allLeads).map((key) => ({ key }));
    return {
      text: { key: o.textKey },
      status: o.status,
      statusText: { key: `phone.objective.status.${o.status}` },
      ...(closesAt ? { closesAt } : {}),
      closingSoon,
      steps: open ? stepsFor(o, guidance, closingSoon, closesAt) : [],
      leads,
      ...(o.kind === 'report' && o.status === 'resolved' ? { acknowledgement: { key: 'phone.ack.received' } } : {}),
    };
  };

  const missions: PhoneMissionItem[] = [];
  for (const m of journal.missions) {
    if (m.status === 'locked') continue;
    const items = journal.objectives.filter((o) => o.missionId === m.missionId);
    missions.push({
      title: { key: m.titleKey },
      kind: m.kind,
      status: m.status,
      statusText: { key: `phone.mission.status.${m.status}` },
      current: items.filter((o) => CURRENT.includes(o.status)).map(objectiveItem),
      history: items.filter((o) => !CURRENT.includes(o.status)).map(objectiveItem),
    });
  }

  const toClock = (s: number) => formatClockTime(minutesOfElapsed(input.clockStartMinutes, s));
  const evidence = groupClaims(journal.evidence).map((records): PhoneClaimItem => {
    const status = CLAIM_PRIORITY.find((s) => records.some((r) => r.status === s)) ?? 'unverified';
    const conflicts = [...new Set(records.flatMap((r) => r.conflictingTextKeys))].map((key) => ({ key }));
    return {
      claim: { key: records[0]!.claimTextKey },
      status,
      statusText: { key: `phone.evidence.status.${status}` },
      sources: [...records]
        .sort((a, b) => a.acquiredAtSeconds - b.acquiredAtSeconds)
        .map((r) => ({ who: roleText(input.roleOf(r.sourceNpcId)), how: accessText(r.access), at: toClock(r.acquiredAtSeconds) })),
      conflicts,
      ...(guidance === 'clear' ? { note: { key: `phone.evidence.note.${status}` } } : {}),
    };
  });

  const observations = journal.observations.map((o) => ({
    text: { key: o.textKey },
    statusText: { key: `phone.observation.status.${o.status}` },
    at: toClock(o.acquiredAtSeconds),
  }));

  const timeline: PhoneTimelineItem[] = [];
  for (const ms of input.milestones) {
    timeline.push({ at: formatClockTime(ms.atMinutes), minutes: ms.atMinutes, past: ms.atMinutes <= nowMinutes, kind: 'milestone', text: { key: `phone.timeline.milestone.${ms.id}` } });
  }
  for (const o of journal.objectives) {
    if (!CURRENT.includes(o.status) || o.closesAtMinutes === undefined) continue;
    timeline.push({
      at: formatClockTime(o.closesAtMinutes),
      minutes: o.closesAtMinutes,
      past: o.closesAtMinutes <= nowMinutes,
      kind: 'deadline',
      text: { key: 'phone.timeline.deadline', keyParams: { task: o.textKey } },
    });
  }
  for (const r of journal.evidence) {
    const minutes = minutesOfElapsed(input.clockStartMinutes, r.acquiredAtSeconds);
    timeline.push({
      at: formatClockTime(minutes),
      minutes,
      past: true,
      kind: 'evidence',
      text: { key: 'phone.timeline.heard', keyParams: { claim: r.claimTextKey, who: roleText(input.roleOf(r.sourceNpcId)).key } },
    });
  }
  // Stable: by time, then milestones before deadlines before discoveries at the same minute.
  const order = { milestone: 0, deadline: 1, evidence: 2 } as const;
  timeline.sort((a, b) => a.minutes - b.minutes || order[a.kind] - order[b.kind]);

  return {
    now: formatClockTime(nowMinutes),
    readiness: input.readinessBand ? { key: `phone.readiness.${input.readinessBand}` } : null,
    missions,
    evidence,
    observations,
    timeline,
    help: [{ key: 'phone.help.talk' }, { key: 'phone.help.report' }, { key: 'phone.help.local' }],
  };
}

function stepsFor(o: JournalObjectiveView, guidance: PhoneGuidance, closingSoon: boolean, closesAt: string | undefined): PhoneText[] {
  if (guidance === 'subtle') return [];
  const steps: PhoneText[] = [];
  if (guidance === 'clear') {
    if (o.kind === 'find_out') steps.push({ key: 'phone.step.clear.find_out' });
    if (o.kind === 'confirm') steps.push({ key: o.accounts === 0 ? 'phone.step.clear.confirm_none' : 'phone.step.clear.confirm', params: { count: o.accounts } });
    if (o.kind === 'report') steps.push({ key: 'phone.step.clear.report' });
    if (closingSoon && closesAt) steps.push({ key: 'phone.step.clear.soon', params: { time: closesAt } });
  } else {
    if (o.kind === 'confirm') steps.push({ key: 'phone.step.standard.confirm' });
    if (o.kind === 'report') steps.push({ key: 'phone.step.standard.report' });
  }
  return steps;
}

function accessText(access: KnowledgeAccess): PhoneText {
  return { key: `phone.evidence.access.${access}` };
}

/** Accounts of the same claim, in first-heard order. Grouped by the claim's wording (the only claim handle the view has). */
function groupClaims(records: readonly JournalEvidenceView[]): JournalEvidenceView[][] {
  const groups = new Map<string, JournalEvidenceView[]>();
  for (const r of [...records].sort((a, b) => a.acquiredAtSeconds - b.acquiredAtSeconds)) {
    const list = groups.get(r.claimTextKey) ?? [];
    list.push(r);
    groups.set(r.claimTextKey, list);
  }
  return [...groups.values()];
}
