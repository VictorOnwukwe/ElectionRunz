# Investigation System Specification
## Implementation reference for Prompts 35–53; resource integration through Prompt 65

**Implemented contracts:** `src/investigation/` and `docs/adr/0001-investigation-scenario-contracts.md` (Prompt 36). Where the ADR is more specific (e.g. snake_case `TopicIntent` values, `away`/`gone` availability, revision refusal rules), the ADR and code win. Universal conversations, the shared bilingual casual library and bounded social memory are implemented per `docs/adr/0003-universal-conversations-and-social-memory.md` (Prompt 39); mission graph/evidence journal is completed per developer report (Prompt 40); seeded scenarios with real cast witnesses and antagonists are implemented per ADR 0004 (Prompt 42); cover integrity and the one authored scenario revision per ADR 0005 (Prompt 43).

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
| Resource ledger (planned) | fictional prop lifecycle, stable secured IDs and remaining capability | official assessment/secure events, frozen outcome summary |
| Incident | active civic problems, locks, resolution | pressure/mood/readiness signals |
| Metrics | trust, readiness, local mood, pressure | deduplicated domain events |
| Director | eligibility/cadence/cooldowns | selects authored events; does not mutate all states |
| UI/phone | projections and input | player-known facts only (Prompt 44: `src/ui/phone/`, ADR 0006) |
| Persistence | versioned snapshots | consistent restore/reset |

### Population availability extension (Prompt 41)

Reuse the NPC lifecycle and completed mission graph. Stable per-run post-vote intention, deposit time, dwell deadline, return window, presence/activity and voted status belong to the existing population/roster owner; scene meshes are only projections. Seed the four profiles once: historical Prompt 41 defaults are 10/25/40/25; planned Prompt 55 fresh-run defaults are 5/25/55/15 (immediate/temporary/through-count/return). Preserve saved intentions rather than rerolling them when defaults change. Temporary stay uses 30–60 fictional minutes after deposit; long stay refers to the count/terminal milestone, not a new clock. An away source is distinct from permanently gone; keep knowledge, source independence and social memory intact. A player-known return lead is available only when discovered, and all essential objectives retain a reachable alternative or meaningful partial outcome. Returning voted civilians cannot queue or vote again. Avoid forced eviction; bounded admission and staggered routes respect the overall actor cap. Mood may influence safe decisions through one owner; director only schedules eligible events. Restore existing supported checkpoint state without rerolls; test full persistence in Prompt 62. Count gathering is connected at Prompt 56.

### Companion-group extension (planned, Prompt 55)

The same extension increases initial stay intentions to 80% and expands usable polling-unit compound area to 3× the pre-change baseline. Existing population owners/caps remain authoritative. Revalidate witness reachability, travel time versus mission deadlines, discovery anchors and fallback after layout changes; larger space must not make prevention unattainable. Preserve stable IDs when checkpoint positions need migration.


The existing population/roster owner holds bounded companion membership by stable NPC IDs and any clock-based waiting state; rendering never owns the relationship. Seed grouping through an isolated stream, without rerolling scenario assignments or existing attendance intentions. Group preferences yield to individual queue reservations, voting privacy, deadlines, dialogue locks, safe departure and mission fallback. Use existing collision/routes and fair cap admission; a partially admitted or separated group must continue without waiting indefinitely or evicting observers.

Social group IDs are distinct from evidence source-independence IDs. Repeated hearsay from companions remains one provenance chain; separately authored independent observations may still corroborate even when witnesses are friends. Do not automatically share knowledge, allegiance, trust, social memory or cover consequences. Talking to one member uses the existing single-session dialogue path; others may briefly wait or continue. Supported checkpoints preserve membership and waiting state without reroll; reset clears them. Full migration coverage belongs to Prompt 62.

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

## 10. Physical discovery and Threat Capability (Prompts 50–51)

Physical exploration is a third protection path alongside information verification and civic coordination. Players can notice generic suspicious fictional props in the game environment, receive an authored witness clue or an in-game observer message. Props are not all threats. Some are ordinary belongings or civic utility props. Discovery is optional; no exhaustive search is necessary to finish or prevent the crisis.

### Ownership and state

The scenario owns hidden assignment/variant compatibility. A small resource ledger (or an extension of the scenario owner) owns stable object identities, abstract weights and lifecycle. Observation/interaction owns noticing and the interaction affordance; mission owns optional objectives; evidence owns player-known observations; officials own fictional assessment/secure/clear transitions. The director controls cadence only. UI never mutates truth or capability. Use existing ADR names and event APIs; extend the ADR only if justified. No real-world concealment, weapons handling, weapon effectiveness or operational threat modeling.

Conceptual lifecycle: undiscovered → noticed → reported → assessed → secured (confirmed resource) or cleared (benign). A pending or unconfirmed report does not alter capability. An official may defer and provide a fallback channel. The player never picks up or uses dangerous objects. Benign utility items are separate and never reduce capability. Use semantic interaction and bounded optional tasks; no mandatory survival inventory.

For a scenario with positive initial resource units, remaining capability = remaining units / initial units, bounded 0–1. Only unique confirmed secured IDs subtract their configured units; repeated events do nothing. With zero initial units, capability is zero and the report shows not applicable. Start with equal abstract units unless playtests justify different weights. Readiness and Threat Capability remain separate; do not double-score a single action or infer real-world attacker capability. The scenario may have an external fictional threat even at zero resource units; an explicit no-threat variant never generates a crisis.

### Clues, revision and persistence

Initial content target: 4–6 generic fictional resource props in eligible credible-threat variants, a few benign props and 3–4 templates. Assign via isolated seeded stream and compatible authored game-only anchors; validate reachability, IDs, time windows, alternatives and accessibility. No actual polling-site map, detailed hiding locations or real-world search guidance. Clues refer to fictional scene props or broad context and are authored, not generated at runtime. Preserve existing universal talk and cover-safe casual interaction. Difficulty changes hint clarity, time pressure and optional overlap, not object truth or official authority. Good-faith uncertainty is not a punishable false accusation; repeated spam does not earn credit.

Revision preserves secured IDs, official findings and historical observations. It may supersede revision-dependent unconfirmed leads; a secured prop never respawns or becomes available again. Save pending reports, assessment state, object assignment and ledger alongside seed/revision; restore atomically and idempotently. New-run reset clears state and regenerates compatible assignments. Debug fixtures may expose test truth only in development. Journal displays player-known noticed/reported/pending/secured/cleared status, not total undiscovered objects or hidden truth.

### Consequence contract

At Prompt 57, freeze the resource summary alongside the existing pre-count decision inputs. Readiness and credible reporting govern the prevention branch; remaining capability sets a separate bounded authored intensity tier. With other inputs fixed, securing more units must never increase intensity or challenge. At low readiness, both paired fixtures may still produce box loss, but the reduced-capability branch must visibly be less intense and offer a more forgiving fictional arcade recovery challenge (Prompts 58–59). Keep the initial 1 km Medium threshold and other difficulty threshold policies unless playtesting justifies a separate approved change. Strong coordination can prevent loss on every difficulty without finding every object. No-threat scenarios never attack. No player blame for simulated violence or incentive to cause a chase.

Final report (Prompt 61) attributes unique player-known secured/cleared findings and any actual intensity reduction. It does not reveal undiscovered locations. No-resource/no-threat runs are not scored as incomplete search. Optional civilian utility props (e.g. flashlight where useful) can be deferred if they add no real gameplay; they are not threat resources.

### Verification

Include fixtures for discovery without securing, benign clearing, duplicate events, busy official, optional expiry, zero units, revision with pending and secured records, save/load and reset. Validate same-seed consistency and reachable optional tasks. Compare paired crisis runs with identical seed/readiness/difficulty and different secured totals; ensure visible reduced intensity and fairer arcade challenge while custody/count invariants hold. Test prevention without exhaustive discovery on all modes. Every implementation prompt ends with specific manual playtest actions and expected results based on actual controls.
