import type { CrowdMoodEffects, CrowdMoodState } from './crowdMoodTypes';

/** Calm changes nothing: with this row a polling unit behaves exactly as it did before mood existed. */
export const CROWD_MOOD_EFFECTS: Readonly<Record<CrowdMoodState, CrowdMoodEffects>> = {
  calm: {
    chatterIntervalScale: 1,
    moodLineChance: 0,
    fidgetScale: 1,
    postVoteWeights: { leave: 1, observe: 1, socialize: 1, stand_alone: 1 },
    turnAwayChance: 0,
    idleDwellScale: 1,
    cooperation: 1,
  },
  concerned: {
    chatterIntervalScale: 0.9,
    moodLineChance: 0.3,
    fidgetScale: 1.2,
    postVoteWeights: { leave: 1, observe: 1.1, socialize: 1, stand_alone: 1 },
    turnAwayChance: 0,
    idleDwellScale: 1,
    cooperation: 0.95,
  },
  // Frustrated people grumble in groups and stay put: more clusters, longer.
  frustrated: {
    chatterIntervalScale: 0.75,
    moodLineChance: 0.55,
    fidgetScale: 1.7,
    postVoteWeights: { leave: 0.8, observe: 1, socialize: 1.8, stand_alone: 1 },
    turnAwayChance: 0.03,
    idleDwellScale: 1.3,
    cooperation: 0.8,
  },
  // Anxious people want to be elsewhere: fewer groups, shorter stays, a few turn back at the gate.
  anxious: {
    chatterIntervalScale: 0.6,
    moodLineChance: 0.7,
    fidgetScale: 2.4,
    postVoteWeights: { leave: 1.5, observe: 0.7, socialize: 0.6, stand_alone: 1 },
    turnAwayChance: 0.12,
    idleDwellScale: 0.7,
    cooperation: 0.6,
  },
  panicked: {
    chatterIntervalScale: 0.5,
    moodLineChance: 0.85,
    fidgetScale: 3.2,
    postVoteWeights: { leave: 2.6, observe: 0.4, socialize: 0.2, stand_alone: 0.8 },
    turnAwayChance: 0.3,
    idleDwellScale: 0.45,
    cooperation: 0.35,
  },
};
