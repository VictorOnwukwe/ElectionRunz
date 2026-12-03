import type { NpcRecord } from '../npc/NpcRoster';

/**
 * Development-only social-role fixture (Prompt 39).
 *
 * It labels three existing, already-spawned people as an ordinary uninformed voter, a key witness and a hidden
 * fictional antagonist, so a developer can walk up to each and confirm that the Talk affordance, the greeting menu
 * and the visible outcome are identical. The labels are for developer eyes only: nothing here changes dialogue,
 * scoring, cover, readiness or the voter lifecycle, and no player-facing UI reads it.
 *
 * Real scenario assignment arrives with Prompts 40-41. This fixture exists so the "indistinguishable by UI" claim
 * can be tested before then. It is constructed only when `import.meta.env.DEV` is true.
 */

export type DevSocialRole = 'ordinary' | 'key_witness' | 'hidden_antagonist';

/** Fixture knowledge for the witness. No shipped casual dialogue asks for it, so it is never disclosed casually. */
export const DEV_WITNESS_KNOWLEDGE_ID = 'know_dev_fixture_witness_concern';

export interface DevSocialAssignment {
  readonly npcId: string;
  readonly bodyId: string;
  readonly role: DevSocialRole;
  readonly roleId: string;
  readonly personalityId: string;
  readonly knowledgeIds: readonly string[];
  readonly allegiance: 'civilian' | 'fictional_antagonist';
}

const ROLE_ORDER: readonly DevSocialRole[] = ['ordinary', 'key_witness', 'hidden_antagonist'];

/** Stable id order (`npc:<seed>:<n>` sorts consistently for one seed even when it is not numeric order). */
function byNpcId(a: NpcRecord, b: NpcRecord): number {
  return a.profile.id < b.profile.id ? -1 : a.profile.id > b.profile.id ? 1 : 0;
}

export class DevSocialFixture {
  private assignments: readonly DevSocialAssignment[] = [];
  private cursor = 0;

  /** Assigns once, from the people present now. Prefers people who can talk immediately; deterministic otherwise. */
  ensure(records: readonly NpcRecord[]): readonly DevSocialAssignment[] {
    if (this.assignments.length > 0) return this.assignments;
    const candidates = records.filter((r) => r.profile.roleId !== 'official').sort(byNpcId);
    const available = candidates.filter((r) => r.availability === 'available');
    const ordered = [...available, ...candidates.filter((r) => r.availability !== 'available')];
    const chosen = ordered.slice(0, ROLE_ORDER.length);
    this.assignments = chosen.map((r, i) => {
      const role = ROLE_ORDER[i]!;
      return {
        npcId: r.profile.id,
        bodyId: r.bodyId,
        role,
        roleId: r.profile.roleId,
        personalityId: r.profile.personalityId,
        knowledgeIds: role === 'key_witness' ? [DEV_WITNESS_KNOWLEDGE_ID] : [],
        allegiance: role === 'hidden_antagonist' ? 'fictional_antagonist' : 'civilian',
      };
    });
    this.cursor = 0;
    return this.assignments;
  }

  /** True only for the fixture witness. Consumed by the dev-only knowledge hook; never by shipped content. */
  knows(npcId: string, knowledgeId: string): boolean {
    return this.assignments.some((a) => a.npcId === npcId && a.knowledgeIds.includes(knowledgeId));
  }

  roleOf(npcId: string): DevSocialRole | null {
    return this.assignments.find((a) => a.npcId === npcId)?.role ?? null;
  }

  /** Next assignment to inspect, cycling through the fixture. Null before `ensure` has assigned anybody. */
  next(): DevSocialAssignment | null {
    if (this.assignments.length === 0) return null;
    const a = this.assignments[this.cursor % this.assignments.length]!;
    this.cursor += 1;
    return a;
  }

  /** `ordinary=civ_06/npc:... witness=... antagonist=...` for the dev overlay. Empty before assignment. */
  summary(): string {
    if (this.assignments.length === 0) return 'unassigned';
    return this.assignments.map((a) => `${a.role}=${a.bodyId}`).join(' ');
  }

  reset(): void {
    this.assignments = [];
    this.cursor = 0;
  }
}
