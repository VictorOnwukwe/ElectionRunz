# Investigation System Specification
## Implementation reference for Prompts 35–50

**Implemented contracts:** `src/investigation/` and `docs/adr/0001-investigation-scenario-contracts.md` (Prompt 36). Where the ADR is more specific (e.g. snake_case `TopicIntent` values, `away`/`gone` availability, revision refusal rules), the ADR and code win. Universal conversations, the shared bilingual casual library and bounded social memory are implemented per `docs/adr/0003-universal-conversations-and-social-memory.md` (Prompt 39); real scenario-issued witnesses and antagonists remain Prompts 40–41.

This is a design contract, not a requirement to use exact names or create duplicate modules. Inspect existing systems first. Runtime must be fully rule-based; author and validate content during development. No live LLM, remote inference, real-world attack planning or personal political data.

## 1. System ownership

| Owner | Authoritative state | Consumes/produces |
|---|---|---|
| Clock/phase | fictional time, pause, milestones | time/phase events |
| Population/voter lifecycle | NPC identity, location, routine, queue, vote stage | availability, mood, dialogue locks |
| Scenario | seed, authored variant, revision, hidden facts | assignment, revision event |
| Dialogue | active session, conditional graph, social memory effects | chosen intent, disclosed knowledge |
| Mission | objectives/prerequisites, deadline, progress | clue/evidence/report events |
| Evidence | claim/source/time/status/applicability | verified or conflicting discoveries |
| Cover | hidden exposure state | sensitive choice, revision request |
| Incident | active civic problems, locks, resolution | pressure/mood/readiness signals |
| Metrics | trust, readiness, local mood, pressure | deduplicated domain events |
| Director | eligibility/cadence/cooldowns | selects authored events; does not mutate all states |
| UI/phone | projections and input | player-known facts only |
| Persistence | versioned snapshots | consistent restore/reset |

## 2. Conceptual data model

Use stable IDs and types appropriate to existing code. Illustrative shapes:

```ts
type Difficulty = 'easy' | 'medium' | 'hard';
type EvidenceStatus = 'unverified' | 'corroborated' | 'disputed' | 'outdated' | 'disproven';
type TopicIntent = 'greeting' | 'smallTalk' | 'generalInquiry' | 'investigation' | 'sensitiveDisclosure';
type ObjectiveStatus = 'locked' | 'available' | 'active' | 'partial' | 'resolved' | 'expired' | 'superseded';
interface NPCProfile {
  id: string;
  roleId: string;
  personalityId: string;
  scheduleId: string;
  knowledgeIds: string[];
  hiddenAllegiance: 'civilian' | 'fictionalAntagonist';
}
interface EvidenceRecord {
  id: string;
  claimId: string;
  sourceId: string;
  independenceGroupId: string;
  acquiredAt: number;
  status: EvidenceStatus;
  applicableRevision: number | null; // null = durable historical observation
}
interface ScenarioState {
  seed: string;
  variantId: string;
  revision: number;
  revisionCount: number;
}
```

Keep hidden role and truth out of player UI projections. Client-only code cannot provide absolute secrecy from source/devtools; no anti-cheat claim. Role, personality, knowledge and allegiance are separate. Social memory is bounded and per run. Use event IDs for deduplication and serialization; do not derive gameplay authority from UI.

## 3. Authored conversations

A dialogue node contains localized line key, availability predicate, choices, next node/exit and validated effects. A choice has semantic intent, displayed text, prerequisites, effect IDs and transition. Response selection depends on personality, mood, knowledge, history and world state. Use declarative conditions or a small handler registry; avoid arbitrary content eval. Use 2–4 choices per meaningful exchange. The system supports short greeting-only and longer investigative conversations. Any NPC can be greeted when available; busy officials or private voters may defer appropriately. Ordinary greeting and general polling questions never trigger exposure, including with hidden antagonists. No default rewards for casual talk; cap familiarity benefits.

Layer priority: active mission topic when player chooses it and NPC has knowledge; otherwise contextual lines, role/personality variants, common greeting/farewell fallback. No role-specific icon implying witness or antagonist. NPC may be friendly but unreliable, or reserved but credible. Source trust and claim truth are separate. Support cancellation, departure, interruption, return, localization and mobile input focus.

Illustrative benign exchange: witness says they heard a concern. Player can ask whether they heard it firsthand, ask about their own observations or respectfully stop. Responses vary: firsthand observation, hearsay, uncertainty, refusal, alternative lead. Use naturally phrased English/Pidgin. No coercion, actual covert tradecraft or security vulnerability details.

## 4. Primary mission graph

1. Discover uncertain concern via authored event or conversation.
2. Receive clue describing a fictional source via role/routine/observable prop; identify among ordinary NPCs.
3. Branching conversation yields partial information or refusal; alternative source available.
4. Independent verification distinguishes observation, hearsay and contradictory accounts.
5. Report credible concern to appropriate fictional official/observer; acknowledge receipt and improve readiness where justified.
6. Resolve/pre-close or partial outcome; scenario revision may insert a limited re-verification branch.

Optional civic tasks can compete for time without blocking primary progression. All objectives must have explicit dependencies, state, time window, fallback and terminal conditions. No essential clue requires a vanished NPC, inaccessible geometry, color-only cue or a specific language pun. Authored environmental clue alternatives support replay. Do not disclose hidden labels as rewards.

## 5. Evidence and revision

Each claim distinguishes historical fact (what source observed) from a prediction or interpretation. Two independent firsthand sources may corroborate a claim; repeated testimony, rumors copied from same source or dialogue replay must not increment confidence. Contradictions remain in journal; do not silently erase evidence. Player sees source provenance and discovered status; Hard may require discovering contradiction before UI flags outdated prediction. Do not leak hidden revision truth through phone or objective markers.

Cover trigger: sensitive investigative choice + relevant hidden antagonist context → guarded reaction → bounded exposure change. Mere proximity, greeting, ordinary questions and innocent unfriendliness do not count. Threshold may trigger one authored scenario revision (initial cap one major change). Atomic sequence: validate compatible variant → update revision → re-evaluate applicable predictions → preserve historical observations → supersede affected objective(s) → guarantee fallback/re-verification → publish one event. Persist together. If revision would invalidate attainable progress with no recovery, choose permitted fallback/partial outcome; never silently strand mission. Do not create a planner that generates attack methods, routes, real-world security weaknesses or countermeasures. Revision changes broad fictional event conditions only.

## 6. Scenario generation and solvability

Start with 2–3 compatible authored variants, including benign/uncertain concern. Seed assignment of source roles, knowledge, routine windows and decoys; independent RNG streams avoid changing story because unrelated ambient animation consumes randomness. Validate graph references, DAG prerequisites, time windows, reachable sources, alternative paths, localization, choice exits and revision compatibility. Guarantee a feasible prevention path on each difficulty for credible threat variants. Keep optional expired objectives from blocking terminal state. Debug fixtures for successful, partial, wrong-source, revised, no-threat and failed paths; seed sweep at least 100 where practical.

## 7. Pacing and clock

Simulation clock drives routines and deadlines; explicit pause/settings and hidden-tab suspension stop it. Bounded conversation reading allowance; no infinite freeze. One director selects eligible events using seed, clock, phase, difficulty, pressure, active incident cap, cooldown and quiet time. Give required investigation leads a protected availability path, not mandatory scripted order. No per-frame chance roll for major outcome. Civilians remain autonomous. Delay may cause frustration, rumors and lower confidence; keep causal effects bounded and deduplicated.

## 8. Player-known journal and scoring

Phone exposes active/partial/expired objectives, clues, discovered evidence and uncertainty, official acknowledgement and time. Difficulty changes guidance, not core knowledge rules. Readiness benefits require appropriate coordination, not simply collecting evidence. Cover state and actual scenario truth are debug-only. Final report explains discovered actions/outcomes without disclosing private ballot or hidden identities. Prevention earns equal or better outcome than comparable recovery. No score from repeatedly talking to ordinary NPCs.

## 9. Content and test budget

Minimum practical content: one full primary chain, at least two alternate source paths, one revision recovery path, 2–3 optional mission templates, 2–3 authored compatible variants, modest bilingual greeting/context pool (30–50 exchanges as starting target). Expand after playtests, not by arbitrary quota. DeepSeek V4.1 Flash may draft structured content/tests in a bounded trial; review localization and truth consistency. No runtime generative dialogue.

Test matrix: all roles greeting; busy/defer; unknowledgeable source; multi-turn branches; repeated talk; cancellation; witness departure; contradictory/duplicate source; cover-safe greeting; sensitive choice/revision; old evidence preserved; save during revision; time expiry; seed reproducibility; mobile and English/Pidgin; all difficulty prevention paths. See `RELEASE_1_ACCEPTANCE.md` for full release gate.
