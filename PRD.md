# Election Day — Product Requirements Document
## Release 1: The Polling Unit · Revision after Prompt 40

**Status:** Prompts 1–40 completed per developer report; next Prompt 41. These are requirements, not proof of implemented behavior. Earlier unfinished Act 2 continuations are superseded; release gate is Prompt 65. Refer to the implementation sequence and release acceptance matrix.

## 1. Product identity and pillars

A browser-based 3D fictional Nigerian election game. A citizen participates, observes, discerns, verifies, coordinates, protects and stays until the polling-unit outcome. The broader vision follows the result through collation and declaration later. Core tagline: CAST YOUR VOTE. FOLLOW THE RESULT. STAY UNTIL IT COUNTS.

The process is the game. Social judgment, investigation, time management and civic coordination drive play; action is a conditional fictional recovery opportunity. Good prevention must be more rewarding than deliberately inducing a crisis. Political neutrality is mandatory: fictional parties, candidates, logos and results; no political targeting, real-world mobilization or later personalization based on the player's fictional vote.

## 2. Release boundaries

| Segment | First release |
|---|---|
| Act 1 | Setup/language/appearance/difficulty; motorcycle arrival and parking retrofit; accreditation, private vote, deposit |
| Act 2A | Observe, clue discovery, NPC conversations and information gathering |
| Act 2B | Verification, reporting, civic assistance, physical discovery and coordination |
| Act 2C | Time pressure, competing incidents, cover consequences, readiness evaluation |
| Act 2D | Conditional prevention/containment or fictional ballot-box loss and optional motorcycle recovery |
| Act 2E | Official integrity assessment, count where permitted, aggregate record or unresolved outcome, report/replay |

The original Act 3 polling-unit close/count content is incorporated in Act 2E for this release. Preserve completed Act 1 and Act 2 foundation. Future releases: transport/follow result, local collation, higher collation and election declaration. Keep a clean handoff but do not implement them. One well-developed polling unit and bounded fictional neighborhood, not ten PUs or an open city.

## 3. Player journey and objectives

A new player chooses language, difficulty and appearance, rides to the polling unit, parks and votes. They remain while the world operates independently, hear an uncertain concern, identify potential witnesses from contextual clues, use multi-turn MCQ conversations, compare accounts, report credible findings to appropriate officials and help preserve civic participation. The clock advances; situations compete for attention. Careless investigation can change the fictional scenario; recovery of credible information is possible. Near counting, accumulated decisions influence the conditional outcome. The player either witnesses successful prevention/containment, or may elect to enter a fictional recovery mission. Officials assess recovered materials. The session ends with a completed count or clear unresolved outcome and final report. Replay varies authored scenario and witness assignments.

## 4. Autonomous polling and procedure

Planned Prompt 55 space target: expand the current polling-unit compound to three times its current usable ground area (3× area, not 3× each dimension), measured against the pre-change layout. Record baseline and resulting area in implementation evidence; neighborhood roads, parking outside the compound and decorative scenery do not count toward this target. Allocate usable space to queue circulation, voting privacy, social/waiting areas and count observation. Reposition entrances, collision boundaries, routes, interaction/discovery anchors and camera bounds coherently; preserve stable IDs and migrate affected checkpoint positions safely. Keep one polling unit and the existing actor cap unless measured performance supports a separately justified adjustment.


NPCs arrive, queue, accredit, collect ballots, vote privately, deposit, then leave, observe or socialize. World progression does not depend on player joining a queue. Preserve collision, entrances, order, unique slot reservation, natural arrival pacing and bounded population. No visible teleport/despawn at accreditation. Existing player interactions and procedural exceptions remain functional.

INEC-inspired exceptions include wrong polling location, biometric fallback, priority/accessibility assistance, spoiled ballot, privacy/device issues, queue cutoff and temporary process delays. Verify applicable current official guidance before representing a factual rule; keep a source/date/version note. Do not claim current statutory rules from old prompts without verification. Official handles eligibility, accreditation and ballot decisions; player assists or reports only. Counting uses aggregate figures, never exposes individual choice. Fictional clock hours are not official polling hours.

### 4A. Post-vote attendance and return (Prompt 41)

The crowd transitions from voting to socializing and observation rather than emptying after deposit. Planned Prompt 55 calm-baseline intention weights: 5% leave soon, 25% stay 30–60 fictional minutes after voting, 55% stay until count/outcome, 15% leave temporarily and intend to return before or around counting. This supersedes the historical 10/25/40/25 defaults for fresh runs: 80% initially intend to stay, up from 65%; saved per-person intentions are not rerolled. These are tunable game-design values, not empirical turnout data. Actual behavior may vary with mood, confidence, obligations, safety, time and capacity. No attendance is compulsory and safe departures are not scored as failures.

NPCs use reachable idle/social/rest/observation activities, with staggered clock-based departures and returns. Returning voted NPCs retain identity, appearance, personality, knowledge, conversation history and voted flag; they never vote twice or rejoin the voting queue. Separate logical absence from render pooling. Preserve fair voter throughput and returning/observer capacity within the total performance budget; don't evict observers merely to admit arrivals. Support mission-source fallback while away and orderly count gathering when counting is implemented. Verify deterministic fixtures, cohort behavior, reset and supported save/resume.

### 4B. Small companion groups (planned, Prompt 55)

Small NPC companion groups (planned, Prompt 55): retain plenty of solo arrivals; pairs are fairly common, trios less common and fours occasional. Use seeded, tunable game-design weights, not claimed real-world statistics. Arrive and walk loosely together, queue and vote individually, optionally wait nearby and leave together, or split up safely. Reuse existing population/roster, routines, routes and caps; preserve per-person identity, knowledge, memory, attendance intentions and mission availability. Group membership never implies allegiance or independent corroboration. Rich multi-person dialogue is deferred. Waiting must be bounded by the existing clock and yield to individual deadlines, obligations, safety and mission fallback. Conversation remains one-to-one: companions may wait briefly or continue nearby without freezing the group. Do not infer shared political preference or propagate knowledge, suspicion or cover effects merely from proximity.

## 5. Every NPC can converse

All human NPCs (ordinary voters, bystanders, vendors, observers, officials, witnesses and hidden antagonists) support casual acknowledgement and dialogue when available. Temporarily busy/private-voting/unsafe states defer interaction rather than disrupting the process. Most conversations are not mission rewards. Ordinary NPCs may know nothing, or share harmless gossip. Role, appearance, personality, allegiance, knowledge, mood, familiarity and routine are separate. No visual distinction solely for mission relevance or hidden allegiance. No profiling by appearance or protected traits.

Dialogue consists of common, role, personality, contextual and mission layers, using authored conditional MCQ graphs and English/Nigerian Pidgin text. Memory supports repeat-aware greetings and previous help. No trust/readiness farming via greetings. MCQ choices change willingness, source disclosure and subsequent options, not a universal correctness score. Casual greeting/small talk/general polling inquiries are safe even with hidden antagonists.

## 6. Investigation missions and information integrity

Primary chain: discover concern → environmental clue → identify a source → converse → obtain partial information → independently corroborate → report and coordinate → evaluate outcome. Optional civic missions and rumor verification create competing priorities. Clues should be solvable from observable fictional attributes and routines; do not expose hidden identity or rely on inaccessible cues. Alternate witnesses, deferred conversation or partial outcomes avoid soft locks.

Evidence records include claim, source, source-independence group, time, confidence/status and scenario applicability. Unverified, corroborated, disputed, outdated and disproven are distinct. Preserve facts observed at a past time separately from predictions about the future. Trust in speaker is not proof of a claim. Multiple echoes of one source do not count as independent. Information quality matters when appropriately acted on; collecting alone is insufficient.

## 7. Hidden allegiance, cover and scenario changes

Some fictional NPCs are secretly associated with a possible disruption; others are innocent decoys, mistaken witnesses or uninformed civilians. Ordinary social interaction is safe. Choosing sensitive investigation topics or disclosing mission information to a hidden antagonist may cause a guarded reaction and lower hidden Cover Integrity. The player sees behavioral feedback (more explicit on Easy). Approaching, standing nearby or greeting is never enough to penalize cover.

A threshold can trigger a limited, authored scenario revision. This changes abstract fictional event conditions and may make a previously valid prediction outdated. It is not real-world attack planning. Preserve durable facts and offer re-verification/alternative sources. No automatic failure, infinite changes or complete invalidation of progress. Do not turn discretion into a real-world covert-operational tutorial. Use broad fictional time windows, not tactical routes or security weaknesses.

## 8. Time, pacing and director

One authoritative compressed clock, starting during arrival and continuing toward fictional close/count. Initial playtest target 30–40 minutes for full release; tune after actual measurements. NPC routines and mission windows follow time. Menus/explicit pause and hidden-tab suspension pause; important dialogue has bounded reading allowance. Save/resume does not count offline time. Difficulty changes guidance and pressure, not legal hours or election rules.

Election Director selects eligible authored missions/incidents and controls cadence; systems own their states. Seeded variation and reproducible debug fixtures. Maintain quiet periods and reasonable concurrency, no event spam. Use a few scenario variants with coherent witness assignments, not arbitrary random combinations or live generated plots. Director cannot starve required objectives. Ordinary polling remains dominant.

## 9. Civic metrics and difficulty

| Signal | Purpose |
|---|---|
| Civic Trust/Civic Courage | Public cooperation/confidence |
| Polling Unit Readiness | Simulated organization and resilience |
| Local mood | Short-lived group/NPC reactions |
| Intelligence quality | Corroborated information, with relevance/recency |
| Cover Integrity | Investigation exposure |
| Election Pressure | Bounded unresolved civic conditions |
| Threat Capability | Remaining abstract fictional resources; controls authored crisis intensity independently of readiness |

Each has a single owner and idempotent causal updates. Readiness and evidence-based reporting affect outcome probability/severity; external fictional threat uncertainty remains independent. No score implies real citizens are responsible for violence. No points for repeatedly greeting or reporting the same fact.

| Dimension | Easy | Medium (default) | Hard |
|---|---|---|---|
| Guidance | Clear hints | Contextual | Subtle, observable |
| Conversations | Forgiving | Judgment matters | Ambiguous choices and partial accounts |
| Witness windows/recovery | Generous | Balanced | More demanding, still attainable |
| Incident overlap | Usually one | Occasional two | More frequent two within caps |
| Rumors/pressure | Slow, easy recovery | Baseline | Faster, persistent consequences |
| Cover feedback | Explicit | Contextual | Discovered contradiction/reaction |
| Discovery | Clear contextual clues | Moderate guidance | Subtler clues, more competing tasks; no inaccessible objectives |
| Ride/pursuit | Assisted, generous | Standard | Less assisted, tighter |

All modes preserve election rules, ordinary conversation safety and accessibility. Excellent performance can prevent the crisis in every mode. Initial thresholds and multipliers are tuning values, not real statistics.

## 9A. Physical discovery and resource reduction

During ongoing voting, the player may discover generic suspicious fictional objects in the polling-unit environment through exploration, NPC clues or phone messages. Some are benign belongings. Inspecting or reporting records an observation; appropriate fictional officials assess and either secure a confirmed resource or clear a benign object. Only unique confirmed secured resources reduce the independent Threat Capability ledger. The player never picks up or uses dangerous objects. Use generic authored scene props and accessible game-only anchors; no realistic weapon types, concealment techniques or real polling-site layouts.

Initial tuning targets: 4–6 discoverable resources in credible-threat variants, a few benign props, and 3–4 discovery templates. No-threat variants need not have resources. Discovery is optional and competes for time with investigation and civic duties. Partial securing matters; completing every search is not required. Seeded assignments, stable IDs, status/evidence journal and official acknowledgement must survive revision/save without respawning secured objects. Benign/no-resource runs are not penalized. Difficulty affects cues and workload, not hidden truth. A small benign utility tool (e.g. flashlight where relevant) is optional and distinct from threat resources; no survival inventory.

Freeze remaining capability at the same milestone as readiness-based evaluation. Reduced capability must produce a visibly less intense authored fictional crisis and a more forgiving arcade recovery challenge if loss still occurs. Compare equal-readiness/difficulty/seed fixtures with different secured totals. Do not simulate actual attacker capability or weapons. High readiness remains a sufficient prevention path in all modes even without exhaustive discovery. The final report explains actual partial benefits without exposing undiscovered objects.

## 10. Motorcycle and neighborhood

A player-owned motorcycle introduces riding before voting, through a short tutorial and parking/dismount sequence. Preserve the completed Act 1 experience; migrate old checkpoints safely. Small fictional neighborhood has roads, parking, vendors and reachable mission locations. Buildings may be decorative; use modular assets and bounded course. Motorcycle has stable identity/position, semantic controls, follow camera and touch support. Lightweight arcade controller; no heavy traffic or city-wide AI.

## 11. Conditional crisis and recovery

Evaluate one seeded outcome at a defined pre-count/count milestone, using scenario revision, readiness, acted-upon verified information, cover, unresolved pressure and difficulty; freeze Threat Capability separately to choose abstract intensity. No-threat/secure, prevented, contained and fictional box-loss branches. Strong play can prevent loss; weak play may lead to loss. Do not guarantee an attack or reward deliberate mismanagement. Use abstract authored non-graphic scene, not operational attack details.

If box loss occurs, pause/hold count, offer optional motorcycle recovery; declining or failing ends with unresolved materials. Pursuit is an arcade fictional course, not advice on responding to violence. Track lead along the course using consistent units. Initial Medium escape threshold 1 km, Easy 1.2 km and Hard 0.8 km as provisional tuning; grace period, course end and abandonment also matter. Test scale and feasibility. Recovery is nonviolent; return to official for assessment, not automatic validation. Unique box custody and count ledger must remain coherent.

## 12. Counting and endings

Closing respects applicable verified procedure and previously eligible voters. Official-led count displays aggregate tally and permits observation/recording; hold while custody unresolved. Outcome branches: secure/prevented (including benign no-threat), contained, recovered and cleared for simplified count, recovered but held, lost/unresolved. No fabricated result when count cannot conclude. Final report summarizes participation, verified information acted on, resolved issues, readiness, discretion, confirmed resource securing, actual intensity reduction, difficulty and outcome. Prevention grade at least as good as comparable recovery. Replay available. Handoff record for later releases includes aggregate tally only where valid or unresolved status.

## 13. Phone, accessibility, tone

Phone: missions, evidence, messages, clock/timeline, readiness summary; simple fictional local map optional. No hidden truth in player UI, no real reporting endpoints. English and Nigerian Pidgin, natural and restrained. Readable controls, subtitles, keyboard/touch, audio and motion comfort, clear cancellation. Ambient Nigerian setting, social texture, quiet and tense periods. Avoid caricature, constant cinematic scoring or excessive popups.

## 14. Technology and non-functional requirements

TypeScript, Three.js, Vite, GLB/glTF, local persistence, Web Audio where useful. No runtime LLM or external inference/API key. Authored content produced with AI during development and reviewed. Seeded RNG, explicit state machines, conditional graphs, bounded events and validation. Target ~30 FPS on appropriate mobile hardware and ~60 FPS desktop where feasible; measured testing required. Version save schema, handle old/corrupt saves, reset without leaks, preserve private vote. Release static hosting build with asset licenses, no real voter data. No accounts/backend/leaderboards or paid services required.

## 15. Scope and release priorities

Must ship: believable post-vote retention, same-identity return and bounded observation crowd; coherent primary investigation, universal casual conversation, one controlled scenario revision, time/mission/evidence, lawful coordination, optional physical discovery with verified securing and visible capability consequences, incident pressure, all three difficulties, motorcycle arrival and pursuit branch, counting/integrity outcomes, replay, robust persistence and mobile controls. Content targets are modest: 2–3 compatible fictional variants, one complete primary mission chain plus alternatives, 2–3 optional mission templates, a reviewed casual dialogue pool; reuse existing civic incidents. Add more only after stability. Defer large city, extra chase types, free-text conversations, voice acting for all NPCs, multiplayer, collation and social sharing. See acceptance matrix; do not release if must-fix criteria fail. Development estimates are not verified against repository; cut optional scope before sacrificing reliability.
