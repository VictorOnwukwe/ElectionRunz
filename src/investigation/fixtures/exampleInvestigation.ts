import { DIALOGUE_EXIT, type InvestigationContent } from '../contracts';

/**
 * Example content: a contract fixture for tests, not shipped mission content (Prompt 50 authors that). It is not
 * imported by the game. Entirely fictional and abstract: "unfamiliar visitors asked when voting closes" and a
 * broad "a disruption is expected near close / around midday" window. No methods, routes or real places.
 * Text keys are placeholders (no localized copy yet).
 */
export const EXAMPLE_INVESTIGATION: InvestigationContent = {
  npcs: [
    { id: 'npc_vendor_01', roleId: 'vendor', personalityId: 'talkative', scheduleId: 'sched_stall_all_day' },
    { id: 'npc_resident_01', roleId: 'resident', personalityId: 'reserved', scheduleId: 'sched_resident_morning' },
    { id: 'npc_voter_03', roleId: 'voter', personalityId: 'warm', scheduleId: 'sched_voter_lingers' },
    { id: 'npc_observer_01', roleId: 'observer', personalityId: 'reserved', scheduleId: 'sched_observer_all_day' },
    { id: 'npc_voter_07', roleId: 'voter', personalityId: 'warm', scheduleId: 'sched_voter_lingers' },
    { id: 'npc_official_po', roleId: 'presiding_official', personalityId: 'brisk', scheduleId: 'sched_official_station' },
  ],
  claims: [
    { id: 'claim_visitors_asked_closing', kind: 'observation', textKey: 'inv.claim.visitors_asked_closing' },
    { id: 'claim_disruption_near_close', kind: 'prediction', textKey: 'inv.claim.disruption_near_close', contradicts: ['claim_disruption_midday'] },
    { id: 'claim_disruption_midday', kind: 'prediction', textKey: 'inv.claim.disruption_midday', contradicts: ['claim_disruption_near_close'] },
  ],
  knowledge: [
    { id: 'know_vendor_saw_visitors', claimId: 'claim_visitors_asked_closing', access: 'firsthand', independenceGroupId: 'grp_vendor_stall' },
    { id: 'know_resident_saw_visitors', claimId: 'claim_visitors_asked_closing', access: 'firsthand', independenceGroupId: 'grp_resident_street' },
    // An echo of the vendor: same group, hearsay. Can lead the player to the vendor; can never corroborate her.
    { id: 'know_voter_heard_visitors', claimId: 'claim_visitors_asked_closing', access: 'hearsay', independenceGroupId: 'grp_vendor_stall' },
    { id: 'know_observer_overheard_close', claimId: 'claim_disruption_near_close', access: 'hearsay', independenceGroupId: 'grp_observer' },
    { id: 'know_resident_overheard_midday', claimId: 'claim_disruption_midday', access: 'hearsay', independenceGroupId: 'grp_resident_street' },
  ],
  variants: [
    {
      id: 'variant_concern_near_close',
      threat: 'credible',
      truth: { claim_visitors_asked_closing: true, claim_disruption_near_close: true, claim_disruption_midday: false },
      assignments: [
        { npcId: 'npc_vendor_01', allegiance: 'civilian', knowledgeIds: ['know_vendor_saw_visitors'] },
        { npcId: 'npc_resident_01', allegiance: 'civilian', knowledgeIds: ['know_resident_saw_visitors'] },
        { npcId: 'npc_voter_03', allegiance: 'civilian', knowledgeIds: ['know_voter_heard_visitors'] },
        { npcId: 'npc_observer_01', allegiance: 'civilian', knowledgeIds: ['know_observer_overheard_close'] },
        { npcId: 'npc_voter_07', allegiance: 'fictional_antagonist', knowledgeIds: [] },
      ],
    },
    {
      id: 'variant_concern_midday',
      threat: 'credible',
      revisionOf: 'variant_concern_near_close',
      truth: { claim_visitors_asked_closing: true, claim_disruption_near_close: false, claim_disruption_midday: true },
      assignments: [
        { npcId: 'npc_vendor_01', allegiance: 'civilian', knowledgeIds: ['know_vendor_saw_visitors'] },
        { npcId: 'npc_resident_01', allegiance: 'civilian', knowledgeIds: ['know_resident_saw_visitors', 'know_resident_overheard_midday'] },
        { npcId: 'npc_voter_03', allegiance: 'civilian', knowledgeIds: ['know_voter_heard_visitors'] },
        { npcId: 'npc_observer_01', allegiance: 'civilian', knowledgeIds: ['know_observer_overheard_close'] },
        { npcId: 'npc_voter_07', allegiance: 'fictional_antagonist', knowledgeIds: [] },
      ],
      supersedes: ['obj_report_close_concern'],
      opens: ['obj_reverify_window'],
    },
    {
      id: 'variant_benign_meeting',
      threat: 'benign',
      truth: { claim_visitors_asked_closing: true, claim_disruption_near_close: false, claim_disruption_midday: false },
      assignments: [
        { npcId: 'npc_vendor_01', allegiance: 'civilian', knowledgeIds: ['know_vendor_saw_visitors'] },
        { npcId: 'npc_resident_01', allegiance: 'civilian', knowledgeIds: ['know_resident_saw_visitors'] },
        { npcId: 'npc_voter_03', allegiance: 'civilian', knowledgeIds: ['know_voter_heard_visitors'] },
      ],
    },
  ],
  missions: [
    {
      id: 'mission_uncertain_concern',
      kind: 'primary',
      titleKey: 'inv.mission.uncertain_concern',
      objectives: [
        {
          id: 'obj_hear_concern',
          textKey: 'inv.obj.hear_concern',
          requirement: { kind: 'discover_claim', claimId: 'claim_visitors_asked_closing' },
          prerequisites: [],
          essential: true,
          onSourceUnavailable: 'expire',
        },
        {
          id: 'obj_corroborate_visitors',
          textKey: 'inv.obj.corroborate_visitors',
          requirement: { kind: 'corroborate_claim', claimId: 'claim_visitors_asked_closing' },
          prerequisites: ['obj_hear_concern'],
          essential: true,
          onSourceUnavailable: 'partial',
        },
        {
          id: 'obj_learn_window',
          textKey: 'inv.obj.learn_window',
          requirement: { kind: 'discover_claim', claimId: 'claim_disruption_near_close' },
          prerequisites: ['obj_hear_concern'],
          essential: false,
          onSourceUnavailable: 'partial',
        },
        {
          id: 'obj_report_close_concern',
          textKey: 'inv.obj.report_close_concern',
          requirement: { kind: 'report_claim', claimId: 'claim_disruption_near_close', toRoleId: 'presiding_official' },
          prerequisites: ['obj_corroborate_visitors', 'obj_learn_window'],
          window: { closesAtMinutes: 14 * 60 },
          essential: true,
          onSourceUnavailable: 'partial',
        },
        {
          id: 'obj_reverify_window',
          textKey: 'inv.obj.reverify_window',
          requirement: { kind: 'discover_claim', claimId: 'claim_disruption_midday' },
          prerequisites: [],
          startsLocked: true,
          essential: true,
          onSourceUnavailable: 'partial',
        },
        {
          id: 'obj_report_revised_concern',
          textKey: 'inv.obj.report_revised_concern',
          requirement: { kind: 'report_claim', claimId: 'claim_disruption_midday', toRoleId: 'presiding_official' },
          prerequisites: ['obj_reverify_window'],
          essential: true,
          onSourceUnavailable: 'partial',
        },
      ],
    },
  ],
  clues: [
    { id: 'clue_stall_near_gate', objectiveId: 'obj_hear_concern', claimId: 'claim_visitors_asked_closing', textKey: 'inv.clue.stall_near_gate', sourceRoleId: 'vendor' },
    { id: 'clue_street_neighbour', objectiveId: 'obj_corroborate_visitors', claimId: 'claim_visitors_asked_closing', textKey: 'inv.clue.street_neighbour', sourceRoleId: 'resident' },
    { id: 'clue_observer_badge', objectiveId: 'obj_learn_window', claimId: 'claim_disruption_near_close', textKey: 'inv.clue.observer_badge', sourceRoleId: 'observer' },
    { id: 'clue_resident_again', objectiveId: 'obj_reverify_window', claimId: 'claim_disruption_midday', textKey: 'inv.clue.resident_again', sourceRoleId: 'resident' },
  ],
  dialogues: [
    {
      id: 'dlg_vendor_stall',
      entryNodeId: 'n_greet',
      nodes: [
        {
          id: 'n_greet',
          lineKey: 'inv.dlg.vendor.greet',
          choices: [
            { id: 'c_small_talk', intent: 'small_talk', textKey: 'inv.dlg.vendor.c_small_talk', next: 'n_small_talk' },
            {
              id: 'c_ask_visitors',
              intent: 'investigation',
              textKey: 'inv.dlg.vendor.c_ask_visitors',
              conditions: [{ kind: 'objective_is', objectiveId: 'obj_hear_concern', statuses: ['available', 'active', 'resolved'] }],
              next: 'n_visitors',
            },
            { id: 'c_bye', intent: 'greeting', textKey: 'inv.dlg.common.bye', next: DIALOGUE_EXIT },
          ],
        },
        {
          id: 'n_small_talk',
          lineKey: 'inv.dlg.vendor.small_talk',
          choices: [
            { id: 'c_back', intent: 'small_talk', textKey: 'inv.dlg.common.something_else', next: 'n_greet' },
            { id: 'c_bye', intent: 'greeting', textKey: 'inv.dlg.common.bye', next: DIALOGUE_EXIT },
          ],
        },
        {
          id: 'n_visitors',
          lineKey: 'inv.dlg.vendor.visitors',
          choices: [
            {
              id: 'c_firsthand',
              intent: 'investigation',
              textKey: 'inv.dlg.vendor.c_firsthand',
              conditions: [{ kind: 'npc_knows', knowledgeId: 'know_vendor_saw_visitors' }],
              effects: [{ kind: 'disclose', knowledgeId: 'know_vendor_saw_visitors' }],
              next: 'n_firsthand',
            },
            { id: 'c_stop', intent: 'greeting', textKey: 'inv.dlg.common.respectfully_stop', effects: [{ kind: 'trust', delta: 1 }], next: DIALOGUE_EXIT },
          ],
        },
        {
          id: 'n_firsthand',
          lineKey: 'inv.dlg.vendor.firsthand',
          choices: [{ id: 'c_thanks', intent: 'greeting', textKey: 'inv.dlg.common.thanks', next: DIALOGUE_EXIT }],
        },
      ],
    },
    {
      id: 'dlg_lingering_voter',
      entryNodeId: 'n_greet',
      nodes: [
        {
          id: 'n_greet',
          lineKey: 'inv.dlg.voter.greet',
          choices: [
            { id: 'c_queue', intent: 'general_inquiry', textKey: 'inv.dlg.voter.c_queue', next: 'n_queue' },
            {
              id: 'c_share_concern',
              intent: 'sensitive_disclosure',
              textKey: 'inv.dlg.voter.c_share_concern',
              effects: [{ kind: 'cover_signal', weight: 1 }],
              next: 'n_guarded',
            },
            { id: 'c_bye', intent: 'greeting', textKey: 'inv.dlg.common.bye', next: DIALOGUE_EXIT },
          ],
        },
        {
          id: 'n_queue',
          lineKey: 'inv.dlg.voter.queue',
          choices: [{ id: 'c_bye', intent: 'greeting', textKey: 'inv.dlg.common.bye', next: DIALOGUE_EXIT }],
        },
        {
          id: 'n_guarded',
          lineKey: 'inv.dlg.voter.guarded',
          choices: [{ id: 'c_bye', intent: 'greeting', textKey: 'inv.dlg.common.bye', next: DIALOGUE_EXIT }],
        },
      ],
    },
  ],
};
