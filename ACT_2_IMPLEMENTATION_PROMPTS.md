# Election Day — Act 2 Implementation Prompts
## Release 1: The Polling Unit · Revision after Prompt 34

**Completed and committed (user-reported): Prompts 1–34.** Prompts 31–34 below are retained verbatim as history. Start at **Prompt 35**. Do not execute the superseded old Prompts 35–50. Do not rerun completed tasks except for a demonstrated regression or a specifically scoped extension.

## Release contract

The first public release includes the complete single-polling-unit story: motorcycle arrival and voting; investigation, verification and coordination during polling; a conditional fictional ballot-box crisis; optional recovery pursuit; counting or an integrity-related outcome; and a final report. No collation, result convoy or higher-level declaration in this release. Act 1 remains completed; the vehicle introduction is a later targeted extension. Act 2 includes the polling-unit conclusion originally planned as early Act 3.

The definitive Act 2 objective is **gather credible information and prevent negative outcomes**. All human NPCs have ordinary conversation access where safe and available. Mission relevance and hidden allegiance must not be exposed by UI. Casual greetings never compromise cover. Investigative disclosure to a hidden antagonist may expose the investigation; an authored, versioned fictional scenario change can follow. Good preparation can prevent the crisis on every difficulty. No runtime LLM, remote inference, live political content or operational real-world threat modeling.

## Shared execution contract (applies to every new prompt)

Read `AGENTS.md`, `PROJECT_CONTEXT.md`, `PRD.md`, `ELECTION_DAY_EXTENDED_GAME_VISION.md`, `INVESTIGATION_SYSTEM_SPEC.md`, `RELEASE_1_ACCEPTANCE.md` and the relevant prompt. Inspect the actual code and latest commit; names below are conceptual, not instructions to duplicate existing modules. Identify owners and dependencies, adapt to repository reality, preserve completed behavior, and make the smallest coherent change. Use existing test/build commands; add focused automated regression tests, deterministic debug fixtures and manual browser checks where appropriate. Never claim tests, mobile-device checks or commits you did not perform. Fix recoverable errors rather than stopping at a patch mismatch. If blocked by missing assets, use labeled placeholders and record the gap. Do not commit secrets, real voter details or runtime model keys. Commit only the scoped, working change when authorized by the workflow; otherwise report the proposed commit. Report Changed / Behavior / Tests and evidence / Remaining blockers / Commit status, then finish with the mandatory Manual Playtest section below.

## Mandatory developer-facing playtest handoff (every prompt)

After implementing each prompt, **give the user concrete, reproducible steps to personally verify the newly added behavior**. This is required even if automated tests and the production build pass. A generic statement such as “test the feature” is not sufficient. Apply this contract to every prompt, including completed historical prompts if they are ever revisited. Do not rerun completed prompts solely to add a report.

End every implementation response with a section titled **Manual Playtest — Prompt N**. Include:

1. **How to start:** exact existing command(s), actual local URL/port if known, new-game or resume instructions, required difficulty, seed/fixture and starting phase. If a prerequisite is unavailable, say so and give the closest valid test.
2. **Numbered actions and expected results:** for each case, tell the user exactly what to click, press, select, say, observe or wait for, using the controls and labels actually implemented. Put an observable expected result immediately after each action. Include the main success path, a meaningful edge/failure path and a regression/reset check where applicable. Separate cases that require a fresh run. Do not assume features from future prompts exist.
3. **Deterministic verification:** for rare or time-dependent events, provide the actual development-only fixture, debug menu action, command or test invocation, plus exact inputs and expected state/output. If none exists, add a minimal safe developer-only fixture when justified by the task; otherwise explain the limitation. Never invent commands, keys, IDs, URLs, shortcuts or UI labels. Keep hidden information and debug controls out of production gameplay.
4. **Pass/fail:** clearly state the condition for passing each case and what evidence to capture on failure (e.g. screenshot, console error, seed, clock, phase or relevant debug state). Give an honest distinction between checks you ran and checks the user still needs to perform. For architecture-only prompts, provide an executable fixture/test or a specific inspection procedure and explicitly state that no new visible behavior is expected.

Keep the manual guide focused on this prompt's changes, not a full game walkthrough every time. Aim for 3–6 short cases, more only when warranted. Include desktop/touch or difficulty comparisons when the feature affects them. If a model is only reviewing/designing, it must supply an executable verification plan for the implementation model rather than claim changes were tested. The implementing model must deliver the final steps based on the actual code. **The user should be able to follow the guide without reading the implementation or guessing what to do.** Do not mark a blocked feature as verified.

## Model routing

Use the model labels supplied by the developer/user's tools; availability and capability in the local tooling are not verified here. Gemini 3.8 Flash Medium for routine work; High for multi-system implementation. DeepSeek V4.1 Flash is a trial candidate for structured dialogue/content, tests and bounded coding: compare against acceptance criteria before expanding its role. Claude Sonnet for architecture and diagnosis; GPT-6.2 Sol for difficult implementation rescue. Claude Opus for exceptional architectural decisions; GPT Astra for exceptionally difficult integration or independent review where risk warrants it. Gemini 4 Hydrogen selectively for 3D/spatial tasks; GPT-6 Luna for mechanical edits. No mandatory two-model handoff for routine work. Premium models are justified by uncertainty and downstream risk, not prestige. None of these models is a runtime dependency.

## Completed Act 2 history

# Prompt 31 — Add Act 2 Phase Architecture

**Model:** Claude Sonnet via Claude Code

**Commit message:**  
`feat: add act 2 polling engagement phases`

```text
Read PROJECT_CONTEXT.md, AGENTS.md, PRD.md, ELECTION_DAY_EXTENDED_GAME_VISION.md, and inspect the Act 1 → Act 2 handoff.

Extend the existing act/phase architecture for Act 2.

Suggested phases:

- observe_polling
- civic_assistance
- pressure_building
- incident_response
- stabilization
- pre_close
- complete

Requirements:

- do not create a second progression system,
- preserve completed Act 1 state,
- keep player in the same polling-unit world,
- keep autonomous NPC polling active,
- preserve difficulty,
- preserve Civic Trust,
- preserve phone/message availability,
- make transitions explicit and reset-safe.

Act 2 should not be rigidly linear. Incidents may occur dynamically while one phase is dominant.

Verify:
- Act 1 complete → Act 2 start,
- reset,
- save/resume where supported,
- difficulty persistence,
- phase events.

Run tests/build.

Final report:
### Changed
### Act 2 Phase Model
### Handoff
### Verification
### Remaining
```

---

# Prompt 32 — Add Polling Unit Readiness Foundation

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add polling unit readiness system`

```text
Inspect Civic Trust, difficulty, population, interaction, and Act 2 systems.

Create Polling Unit Readiness as a separate metric from Civic Trust.

Suggested dimensions:

- crowd_stability
- access_awareness
- observation_coverage
- incident_resolution
- information_quality

Requirements:

- typed state,
- bounded score,
- configurable weights,
- clear update API,
- events,
- debug visibility,
- reset support,
- save compatibility if appropriate.

Difficulty may alter degradation/recovery rates, but choosing Hard must not directly reduce readiness.

Future systems will use readiness for:
- infiltration risk,
- disruption severity,
- ballot-box-snatching risk,
- response effectiveness.

Do not implement those future outcomes yet.

Acceptance:
- readiness exists independently,
- updates are explicit,
- UI does not own state,
- reset works,
- tests/build pass.
```

---

# Prompt 33 — Add Observation and Situational Awareness

**Model:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add polling unit observation and awareness system`

```text
Create lightweight observation gameplay after voting.

The player should be able to notice:

- queue pressure,
- distressed voters,
- blocked access,
- unusual crowd behavior,
- misinformation conversations,
- unattended problem areas,
- suspicious loitering.

Use difficulty-sensitive cues:

Easy:
- stronger visual/context cues.

Medium:
- restrained cues.

Hard:
- mostly environmental/NPC clues.

Do not create detective vision.

Requirements:
- reusable observation definitions,
- no constant HUD spam,
- mobile-safe,
- reset-safe,
- does not pause simulation.

Acceptance:
the player can meaningfully identify at least 3 issue categories before interacting.

Run build.
```

---

# Prompt 34 — Add Local Crowd Mood / Voter Confidence

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add voter confidence and local mood system`

```text
Create a short-term crowd mood layer distinct from Civic Trust.

Suggested states:

- calm
- concerned
- frustrated
- anxious
- panicked

Inputs may include:

- queue delay,
- accreditation delay,
- rumors,
- arguments,
- successful assistance,
- disorder,
- reassuring official behavior.

NPC effects may influence:

- chatter,
- idle behavior,
- willingness to leave,
- group reaction,
- cooperation,
- recovery.

Difficulty:

Easy:
- slower mood degradation,
- faster recovery.

Hard:
- faster degradation,
- slower recovery,
- stronger social spread.

Do not turn this into a second long-term score.

Acceptance:
crowd behavior visibly changes with mood while polling continues.

Run tests/build.
```

---

# Remaining implementation sequence

# Prompt 35 — Introduce the authoritative election clock and release progression

**Recommended model:** Claude Sonnet for a brief design review; Gemini 3.8 Flash High for implementation

**Commit message:** `feat: add authoritative election clock and release progression`

```text
Apply the shared execution contract at the top of this file.

## Objective
Extend the completed Act 2 phase architecture into the full polling-unit release. Make time a meaningful resource before adding time-dependent investigations.

## Implementation requirements
- Inspect existing time, phase, pause, checkpoint and population owners; reuse rather than create parallel clocks.
- Introduce a single simulation clock with monotonic elapsed game time, configurable fictional start/close milestones and time compression. Initial tuning target: 30–40 real minutes for the complete release, not a hard deadline. Keep actual election rules separate from the fictional clock.
- Expose time, phase and milestone events to NPC routines, missions, director and UI. Render a readable clock in HUD or phone; no independent UI timers.
- Pause clock for explicit pause/settings and hidden-tab suspension. Use bounded configurable reading allowance/slowing during dialogue; avoid indefinite freezing or farming. Do not retroactively advance time on reload. Specify handling of long frames and simultaneous milestones.
- Preserve Act 1 voting and same-world handoff. Model investigation, preparation, pre-close, closure/count, conditional crisis and terminal outcome as compatible states, not a mandatory scripted sequence. Do not close voting in this task.
- Store time and phase consistently with existing checkpoint schema. Add development-only time controls and milestone traces.

## Acceptance and verification
- Advance a deterministic test clock across boundaries; each milestone fires once, no skipped/duplicate events.
- Pause/resume, background tab, reload, reset and difficulty selection behave predictably.
- Verify NPC voting continues during ordinary gameplay and stops only on explicit pause; mobile clock readable.
- Verify no old Act 2 completion trigger ends the run prematurely.

## Scope boundaries
No new mission content, crisis, vehicles or official-hours claims. Preserve completed Prompts 31–34.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 35`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Show how to start a fresh run, read the clock, advance it using the actual dev control and observe a milestone exactly once.
- Pause/resume, hide the tab and reload; specify the expected clock behavior and verify ordinary NPC voting continues when unpaused.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 36 — Design investigation, evidence and scenario contracts

**Recommended model:** Claude Opus for this rare architecture gate; Gemini 3.8 Flash High for minimal scaffolding; GPT Astra only for unresolved high-risk integration

**Commit message:** `refactor: establish investigation and scenario contracts`

```text
Apply the shared execution contract at the top of this file.

## Objective
Define how authored missions, NPC knowledge, evidence, cover and scenario changes fit together without a runtime LLM.

## Implementation requirements
- Map existing interaction, observation, readiness, mood, phase, population, phone and persistence interfaces. Record ownership, dependencies and integration points in a short architecture decision record.
- Define typed contracts and validation for stable NPC IDs, independent role/personality/allegiance/knowledge, mission/objective IDs, evidence provenance, scenario revision, dialogue nodes/choices, semantic domain events and deterministic RNG streams.
- Keep hidden scenario truth separate from player-known journal projection. UI consumes only discovered information; debug tooling is development-only. A client-only game cannot guarantee secrecy against developer tools; do not claim otherwise.
- Decide atomic scenario revision and evidence invalidation rules, NPC availability/fallback contract, terminal state invariants and save schema versioning.
- Use finite authored fictional outcome variants, not adaptive real-world attack planning. Agree one clock and one director; no giant event bus or duplicate interaction framework.
- Add minimal compiling types/validators and example fixture only where necessary. Document assumptions and migration path; do not bulk-refactor working systems.

## Acceptance and verification
- Review can explain who owns each state and what changes when a witness disappears or a scenario changes.
- Validator catches missing IDs, impossible dependency cycles and dangling dialogue references.
- Existing Act 1 and Act 2 behavior builds and tests without regression.

## Scope boundaries
No runtime LLM, procedural attack optimization, full implementation of future systems, or speculative ECS.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 36`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Give exact commands for the contract validator and valid/invalid fixtures (missing ID, cycle, dangling reference), including expected output or exit status.
- Show how to verify the existing voting-to-Act-2 transition still works; state explicitly if this task adds no visible gameplay.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 37 — Add persistent NPC identity, personalities and time-based routines

**Recommended model:** Gemini 3.8 Flash High

**Commit message:** `feat: add npc identity personality and routines`

```text
Apply the shared execution contract at the top of this file.

## Objective
Make civilians recognizable and available for conversations and investigations across the day.

## Implementation requirements
- Assign stable run-scoped NPC IDs independent of mesh/pool IDs. Keep voter lifecycle authoritative; schedule layer requests legal transitions rather than teleporting or overriding queue reservations.
- Separate role, personality, mood, familiarity, knowledge and hidden allegiance. Use a small authored set of traits; no demographic or clothing-based inference.
- Add configurable routines for ordinary voters, vendor, local resident, observer, official and other existing roles. Essential sources use stable availability windows and authored alternative paths; do not strand mission progress if a source leaves.
- Maintain NPC identity through voting, socializing, observation and departure/return. Distinguish temporary rendering/pooling from logical NPC removal.
- Integrate existing mood, population and collision systems. Keep caps and low-frequency schedule updates; add debug view of schedules and IDs.

## Acceptance and verification
- Same NPC retains identity/history after moving or returning; queue order and accreditation unaffected.
- Schedule transition waits for safe lifecycle boundaries; no teleport, duplicate ID or reserved-slot leak.
- Fixed seed reproduces NPC configuration. Test unavailable witness fallback interface and reset.

## Scope boundaries
No role-specific clue assignment or conversation graph implementation yet.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 37`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Identify an NPC by the real debug identity/schedule display, observe a routine transition, and confirm identity stays stable.
- Advance to a schedule boundary while a voter is queued; check safe transition, slot integrity and the unavailable-source fallback fixture.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 38 — Implement data-driven branching MCQ dialogue engine

**Recommended model:** Claude Sonnet for schema review; Gemini 3.8 Flash High implementation

**Commit message:** `feat: add conditional npc dialogue engine`

```text
Apply the shared execution contract at the top of this file.

## Objective
Create a reusable, finite branching dialogue system integrated with existing interactions.

## Implementation requirements
- Extend existing interaction framework. Define nodes, localized text keys, choice visibility predicates, effects, next-node references, exits and fallback responses; validate all content at load/build.
- Evaluate choices against actual NPC knowledge, personality, mood, prior conversation and mission state. Choices may affect trust/willingness, reveal partial information or close a topic; never reveal hidden facts from an NPC that does not know them.
- Support short 2–4 choice conversations, multi-turn MCQ, cancel/walk-away, unavailable NPC, resume where appropriate and safe greeting path. Separate casual, procedural, investigative and sensitive topic intent.
- Lock a single active conversation, manage input/camera focus on desktop/touch, release NPC reservation on exit; busy officials can acknowledge briefly and defer without blocking service.
- Apply consequences once using idempotent events. Dialogue text is authored; no network calls or free-text LLM input. Provide English and Nigerian Pidgin via existing localization.

## Acceptance and verification
- Test multiple branches with same NPC state and different choices; verify trust changes, partial/withheld information and no duplicate effects.
- Cancel mid-dialogue, change phase, NPC departure, reset, reload and mobile focus all recover.
- Validator catches dead ends without exit, invalid localization and inaccessible required branches.

## Scope boundaries
No separate RPG dialogue system, real-world interrogation guidance or hidden role labels.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 38`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use the actual dialogue fixture and select two different response paths from a clean state; show expected revealed/withheld information and the relevant state changes.
- Cancel or walk away mid-dialogue, reopen a conversation, and verify movement, NPC behavior and effects recover without duplicates.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 39 — Make every human NPC conversational and add social memory

**Recommended model:** DeepSeek V4.1 Flash trial for bounded content and tests; Gemini 3.8 Flash Medium/High for integration if needed

**Commit message:** `feat: enable universal npc conversations and social memory`

```text
Apply the shared execution contract at the top of this file.

## Objective
Ensure ordinary NPCs are as approachable as mission sources, without making every conversation important.

## Implementation requirements
- Provide a common interaction affordance for every human NPC (voters, officials, observers, vendors, witnesses, hidden antagonists and ambient civilians). A temporarily busy or unsafe NPC responds with a brief acknowledgement/defer where feasible; do not interrupt private voting or official service.
- Implement shared greeting, small talk, farewell, role, personality and context pools. Vary by time, queue state, mood and prior encounters. Many NPCs genuinely know nothing; ordinary speech must not yield mission evidence by default.
- Track bounded social memory: conversation count, last time, familiarity, helped flag and discussed topics. Prevent repeated greetings from farming trust/readiness or forcing rare dialogue.
- Start with a modest reviewed bilingual content library (e.g. 30–50 greetings/context exchanges plus role-specific variants). Validate localization coverage and avoid caricature. Expand only after playtest.
- All NPCs share neutral interaction visual treatment; do not signal role/allegiance/knowledge through icon color. Keep greetings harmless even with hidden antagonists.

## Acceptance and verification
- Enumerate all spawned human NPC role types; each has a reachable casual response or busy/defer acknowledgement.
- Check ordinary, key witness and hidden antagonist greeting outcomes are safe and indistinguishable by UI.
- Repeat interactions at different clock states, verify variety and no score farming; verify queue and performance unaffected.

## Scope boundaries
No mandatory voice acting, exhaustive unique scripts or runtime LLM. Do not give every NPC evidence.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 39`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Approach representatives of the available NPC roles, including ordinary uninformed civilians and a dev-only hidden-role fixture; give exact greeting and repeat-conversation steps.
- Check that casual greetings do not reveal evidence, farm score or expose cover; verify changed context or familiarity and bilingual fallback.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 40 — Implement mission graph, clue discovery and evidence journal model

**Recommended model:** Claude Sonnet for design; Gemini 3.8 Flash High implementation; Opus only if graph invariants remain unclear

**Commit message:** `feat: add mission graph and evidence journal`

```text
Apply the shared execution contract at the top of this file.

## Objective
Create a mission-driven investigation loop with clue-based identification, branching objectives and verification.

## Implementation requirements
- Implement mission/objective states (locked, available, active, partial, resolved, failed/expired, superseded) with prerequisites, time windows, optional branches and fallbacks. Primary missions are distinct from optional civic tasks.
- Define clues as authored environmental or contextual descriptions of a fictional source; avoid markers that reveal hidden identities. A clue must be satisfiable given actual world state and have a fallback if a required source is unavailable.
- Define evidence records with claim ID, source ID, acquisition time, source independence, confidence/status and scenario revision applicability. Preserve observed facts separately from predictions; distinguish unknown, unverified, corroborated, disputed, outdated and disproven.
- Corroboration must require genuinely independent sources; repeated conversation or hearsay echo cannot count twice. Separate trust in speaker from truth of claim.
- Expose journal read model and mission progress events. Record only player-discovered facts; do not leak hidden scenario state into hints or logs.
- Support graceful failure and alternative paths rather than forcing restart; no requirement to collect every clue to reach ending.

## Acceptance and verification
- Fixture mission discover → identify → converse → obtain partial claim → corroborate → coordinate action works.
- Tests reject orphan objective, dependency cycle, repeat evidence and unavailable-source soft lock.
- Journal distinguishes conflicting accounts and never upgrades confidence from duplicated source.

## Scope boundaries
No real election threat intelligence, route/entry detail, or complete phone UI yet.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 40`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use a fixture to discover a clue, find its source, collect partial evidence and corroborate it with an independent source; specify where progress is observable in current UI or debug output.
- Repeat a source, introduce a conflicting account and make a source unavailable; verify no duplicate corroboration and an attainable fallback.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 41 — Generate seeded fictional investigation scenarios

**Recommended model:** Claude Opus for bounded review of scenario/evidence invariants if necessary; Gemini 3.8 Flash High

**Commit message:** `feat: add seeded investigation scenario generator`

```text
Apply the shared execution contract at the top of this file.

## Objective
Provide replayability using consistent authored scenarios, not improvised runtime stories.

## Implementation requirements
- Select from 2–3 authored fictional threat/no-threat variants using deterministic seed and isolated RNG streams. Assign witness knowledge, independent source groups, clue templates, availability windows and decoys only from compatible pools.
- Distinguish true observations, incomplete hearsay, benign explanations and unreliable claims. Hidden antagonists are abstract fictional role assignments independent of appearance or ethnicity.
- Validate each generated graph for solvability and timing: at least one attainable route to meaningful prevention; no mandatory witness can vanish without fallback; misleading accounts never make objective truth unknowable in every route.
- Keep threat variant timing as broad fictional phase/window; never model actual polling-place vulnerabilities, attack tactics, entry routes or adversarial optimization. The objective is civic reporting and verification.
- Serialize seed, selected variant and scenario revision; preserve across reload. Provide dev fixture selector and seed export (no player-facing hidden truth).

## Acceptance and verification
- Run automated seed sweep (e.g. 100+ seeds) for valid assignments, reachable leads and reproducibility.
- Different seeds vary witness roles, clue text, availability and evidence without contradiction.
- No-threat variant remains interesting and cannot falsely punish player for failing to prevent a nonexistent event.

## Scope boundaries
No dynamic threat revision yet; no live LLM or actual election data.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 41`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Start two documented seeds and compare generated leads and NPC knowledge via dev fixtures; replay the same seed and verify identical assignments.
- Give the exact seed-sweep command and expected result, and show how to exercise the no-threat variant without future crisis mechanics.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 42 — Introduce cover integrity and controlled scenario revision

**Recommended model:** Claude Opus for cross-system design review; Gemini 3.8 Flash High implementation; GPT-6.2 Sol or GPT Astra only if atomic revision integration fails

**Commit message:** `feat: add investigation cover and versioned scenario changes`

```text
Apply the shared execution contract at the top of this file.

## Objective
Make investigative mistakes meaningful while keeping ordinary conversations safe.

## Implementation requirements
- Add hidden bounded Cover Integrity with explicit states (undetected, suspicion raised, exposed). Use semantic choice intent and hidden role/knowledge context; merely approaching, walking past, greeting or normal polling questions never decrease cover.
- If player uses sensitive investigative choices with a hidden antagonist, show a noticeable change in reaction (tone, animation, guarded response or abrupt exit). Difficulty changes cue clarity, not whether a basic greeting is safe.
- On threshold crossing, perform one controlled authored fictional scenario revision using prevalidated variants. The antagonist behavior is represented as an abstract narrative/state change, not a real-world adversarial planner. Limit revisions per run (initially one major revision) and apply cooldown/hysteresis to prevent oscillation.
- Commit revision, mission updates, evidence applicability, clock/deadlines and fallback availability atomically. Preserve historical observations; mark only revision-dependent forecasts outdated internally. On Hard, disclose uncertainty via discovered contradiction, not omniscient UI.
- Provide recovery route via a new lead, re-verification and reporting to officials. Never invalidate all progress or automatically force failure. Readiness and evidence quality still matter.
- Log debug events without exposing hidden state in production. Support save/resume without reroll or repeat penalties.

## Acceptance and verification
- Greeting every NPC including hidden antagonists leaves cover unchanged. Innocent unfriendly NPC does not trigger revision simply due to personality.
- Sensitive choice produces expected reaction and at most one revision; repeated choice cannot farm effects.
- Revision preserves durable facts, supersedes affected predictions, offers reachable recovery and survives save/reset.
- Seeded tests cover no revision, suspicion, revision, late revision boundary and all three difficulties.

## Scope boundaries
No tactical concealment/evasion tutorial, real-world counter-surveillance, targeting or procedural attack planning.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 42`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use a fictional dev fixture to compare harmless greetings with a sensitive dialogue choice, showing the observable reaction and cover-state change.
- Trigger the authored revision, inspect which evidence remains valid or becomes outdated, follow the recovery lead, then reload to verify no duplicate revision.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 43 — Expand the phone into missions, evidence and verification

**Recommended model:** Gemini 3.8 Flash Medium; High if input integration is complex

**Commit message:** `feat: add phone mission and evidence journal`

```text
Apply the shared execution contract at the top of this file.

## Objective
Give the player an accessible mission tool without revealing hidden answers.

## Implementation requirements
- Add missions, journal, messages, clock/timeline and a concise readiness summary to existing phone UI. Add a simple fictional area map only if existing scene data supports it; do not require a real map.
- Show current objectives, acquired clues, source attribution, discovered conflicts, and actionable next steps; preserve history and mark partial/expired/superseded objectives.
- Easy gives clearer contextual hints; Medium limited interpretation; Hard requires more inference. Keep essential accessibility guidance in all modes. Do not show exact hidden cover or scenario values in normal play.
- Integrate bounded alert queue, read/unread state, deduplication and mobile controls. Time policy follows Prompt 35; no free indefinite time freeze.
- Localization and UI state survive reset/resume. No ballot choice in journal, notifications, metrics or analytics.

## Acceptance and verification
- Open/close phone during movement, conversation, pause and timed mission without input leakage.
- Evidence UI updates after corroboration and revision; no hidden source IDs or truth flags rendered.
- Verify narrow screen, keyboard, touch, bilingual text and persistence.

## Scope boundaries
No real reporting endpoints, external messages or social media integration.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 43`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Open and close the phone using actual controls; inspect a mission, evidence record and message, then perform corroboration and observe the journal update.
- Exercise a revised-evidence fixture and compare hints across difficulties; check narrow-screen controls and movement focus after closing.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 44 — Add rumor and misinformation as investigation complications

**Recommended model:** Gemini 3.8 Flash High; Sonnet review if needed

**Commit message:** `feat: add fictional rumor and verification system`

```text
Apply the shared execution contract at the top of this file.

## Objective
Make unsupported claims affect local mood while offering evidence-based verification.

## Implementation requirements
- Reuse mission/evidence and interaction primitives. Rumor definitions contain fictional claim, known source chain, affected group, spread/correction rules and expiration.
- Implement three authored examples: claim that voting has permanently stopped; confusion about queue eligibility; local process delay exaggerated into a wider issue. All claims refer only to fictional game state.
- Verification uses authoritative in-game official/process state, not a lucky MCQ or a player spreading unverified messages. Corrected rumor reduces local pressure; repeated hearsay is not independent corroboration.
- Bounded group-level propagation, configurable cooldowns, local mood/readiness effects with idempotent events. Keep normal voting active except legitimate process pause.
- Check procedural copy against applicable official guidance before using factual wording; record source/date/version or mark fictional/simplified. Do not invent a legal rule.

## Acceptance and verification
- Each rumor can emerge, spread, be verified, corrected or expire; no infinite propagation or double penalties.
- Test correction during conflicting evidence, ignored rumor, reset and all difficulties.
- No real political claims, parties or personalized political persuasion.

## Scope boundaries
No real-world rumor campaigns, forwarding mechanics or live election feed.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 44`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger each of the three fictional rumors, observe its local effect, verify via the actual in-game source and correct it.
- Repeat a correction and test expiry or reset; show that duplicate hearsay does not count as independent evidence.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 45 — Implement shared incident lifecycle and prioritization

**Recommended model:** Claude Sonnet design review; Gemini 3.8 Flash High

**Commit message:** `feat: add concurrent incident lifecycle`

```text
Apply the shared execution contract at the top of this file.

## Objective
Provide one incident owner for civic problems and future release events.

## Implementation requirements
- Define incident ID/category/severity/status, associated NPCs, eligibility, timer, resolution, outcome and cleanup. Reuse earlier interaction and procedural events rather than duplicate them.
- Separate incident lifecycle from mission lifecycle; a mission may observe/resolve an incident through events. Establish single event IDs to avoid scoring twice.
- Enforce concurrency cap and exclusive resource locks (NPC, accreditation station, modal). Allow prioritized overlapping incidents without forcibly pausing all simulation.
- Easy usually one active issue; Medium occasional two; Hard more frequent two within budget. Essential scripted milestones have reserved capacity. Fair quiet windows and no immediate repeats.
- Deterministic dev triggers, debug lifecycle trace, expiry and cancellation/resume behavior.

## Acceptance and verification
- Two simultaneous incidents resolve independently; no double NPC ownership or stalled queue.
- Test expiry, unresolved outcome, reset, checkpoint and deterministic scheduling.
- Verify incidence caps and meaningful priority choices across difficulty.

## Scope boundaries
No heavyweight generic workflow engine; no major crisis implementation.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 45`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger two compatible incidents in a fixture, resolve one and confirm the other stays active; demonstrate prioritization using current UI or debug state.
- Test cap enforcement, expiration and reset with explicit commands/actions and expected cleanup.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 46 — Add civic incidents, crowd reactions and voter decisions

**Recommended model:** Gemini 3.8 Flash High

**Commit message:** `feat: add civic incident reactions and recovery`

```text
Apply the shared execution contract at the top of this file.

## Objective
Make investigation compete with ordinary polling-unit needs.

## Implementation requirements
- Implement queue disagreement, blocked civilian access and temporary accreditation delay using existing queue/collision/official owners; reuse Act 1 variants where present. Add accessibility assistance and selected contextual interactions if missing.
- Player helps through respectful communication and reporting; officials retain decisions. Never make player operate BVAS, physically control civilians or decide eligibility.
- Local mood influences limited nearby group reactions, willingness to wait, safe departure and optional return. Preserve stable identities, legal queue membership and one-vote constraints; returning voter cannot duplicate registration or ballot.
- Pauses/resumes accreditation safely; queue remains valid. Delays have configurable recovery, truthful official status and rumor compatibility.
- Keep incidents occasional; ordinary voting dominates. Ensure departure from unsafe conditions is not morally penalized.

## Acceptance and verification
- Test each incident alone and overlapping with investigation; player can ignore optional task and continue.
- Check queue integrity, no duplicate ballots, safe return, crowd caps and accessibility.
- Verify NPCs resume after canceled interaction and equipment pause/resume; no stuck states.

## Scope boundaries
No combat, panic stampede or detailed hardware failure simulation.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 46`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger queue disagreement, blocked access and accreditation delay separately; provide the actual response actions and expected civilian/process changes.
- Observe a departure/return case and a canceled interaction; confirm queue membership, one-vote constraints and normal polling recovery.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 47 — Connect civic trust, readiness, mood, evidence and pressure

**Recommended model:** Claude Sonnet; Gemini 3.8 Flash High; GPT-6.2 Sol for difficult integration

**Commit message:** `feat: connect civic metrics and pressure signals`

```text
Apply the shared execution contract at the top of this file.

## Objective
Unify causal gameplay consequences without creating duplicate scores or punishing the player for unrelated violence.

## Implementation requirements
- Extend existing readiness and mood from Prompts 32/34; do not recreate. Civic Trust = cooperation/confidence; Readiness = simulated resilience; Mood = local short-lived state; Evidence quality = verified actionable claims; Cover = investigation exposure; Pressure = bounded unresolved civic conditions.
- Document ownership, weights, normalization, update cadence and reason codes. Use deduplicated domain events, bounded updates and decay; no UI mutation.
- Readiness reflects useful coordination and resolved problems, not raw number of conversations or evidence collectibles. Evidence matters when communicated appropriately. Do not directly deduct score for selecting Hard.
- Support benign causal chains (delay → frustration → rumors → reduced confidence) with caps, cooldown and recovery. Avoid detailed adversary exploitation models.
- Provide developer-only per-event trace and player-facing qualitative summaries. Keep independent external threat uncertainty distinct from player performance.

## Acceptance and verification
- Controlled fixtures show expected positive and negative changes exactly once; values bounded across long runs.
- Repeated greetings/reporting cannot farm score. High performance can recover after error.
- Difficulty changes pressure and recovery without changing election procedure.

## Scope boundaries
No final threat resolution or probability balancing yet.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 47`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Run controlled positive and negative event fixtures and specify where to observe each metric and its reason trace.
- Repeat an already-scored action and compare Easy/Hard recovery using equivalent fixtures; verify bounded values and no score farming.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 48 — Add lawful coordination missions and prevention feedback

**Recommended model:** Gemini 3.8 Flash High

**Commit message:** `feat: add evidence based civic coordination missions`

```text
Apply the shared execution contract at the top of this file.

## Objective
Turn gathered information into meaningful prevention actions.

## Implementation requirements
- Implement mission objectives to corroborate concern, share it with the appropriate fictional official/observer, confirm receipt and support safe orderly participation.
- Officials choose any response; player does not direct security deployment, confront suspected attackers or reveal witness identities publicly. Report facts and uncertainty, not appearance-based accusations.
- Coordination can improve readiness through bounded, idempotent effects; unsupported allegations do not produce equal reward. Offer respectful clarification/re-verification path.
- Provide tangible prevention payoff: acknowledgement, civilians reassured, mission resolution and final report reason. High-performing players should feel successful even if no crisis occurs.
- Integrate clock, evidence, cover and director eligibility; essential objective has fallback channel if an NPC is busy.

## Acceptance and verification
- Verified evidence plus correct reporting improves readiness once; collecting without action is not enough.
- Unverified report does not label NPC a criminal; player can correct it.
- Test alternate source, exposed cover, busy official, cancellation and all difficulties.

## Scope boundaries
No real security tactics or enforcement powers.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 48`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Obtain corroborated fictional evidence, use the actual reporting interaction, confirm receipt and observe the readiness effect.
- Try an unverified claim, a repeated report and a busy-official fallback; specify expected feedback without revealing hidden identities.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 49 — Implement lightweight Election Director

**Recommended model:** Claude Sonnet design review; Gemini 3.8 Flash High; Claude Opus only if orchestration conflicts remain

**Commit message:** `feat: add bounded election director`

```text
Apply the shared execution contract at the top of this file.

## Objective
Replace isolated timers with coherent, replayable mission and incident pacing.

## Implementation requirements
- Director owns selection/cadence only; individual systems own state transitions. Integrate existing population scheduling; do not create duplicate incident schedulers.
- Inputs: clock, phase, difficulty, eligible mission graph, pressure, readiness, mood, active incidents and recent events. Use seeded selection, minimum quiet intervals, caps, cooldowns and fairness checks.
- Prioritize required mission availability and clock milestones; offer optional civic events without starving investigation. Do not advance plot on a frame-by-frame random roll.
- Respect dialogue reading allowance and pause. Guarantee attainable lead recovery within remaining fictional time or offer partial/failure outcome; avoid endless rerolls.
- No major crisis decisions yet. Add simulation harness and developer event log of eligibility/rejection reason.

## Acceptance and verification
- Run seeded headless simulations across all difficulties and idle/active player strategies; no deadlock, event spam or milestone starvation.
- Medium feels balanced, Easy guided, Hard more demanding; quiet periods persist.
- Test reset, reload, duplicate tick and long frames.

## Scope boundaries
No omniscient UI, adaptive real-world adversary behavior or giant AI planner.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 49`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Run a documented seeded session, observe event cadence, quiet windows and overlapping issue limits; show how to view the developer trace.
- Give the headless simulation command and reset/reload check; confirm essential missions remain attainable without event spam.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 50 — Author and integrate investigation mission chains

**Recommended model:** DeepSeek V4.1 Flash trial for structured bilingual content/test fixtures; Claude Sonnet review; Gemini 3.8 Flash High integration

**Commit message:** `feat: add replayable investigation mission chains`

```text
Apply the shared execution contract at the top of this file.

## Objective
Ship a small coherent investigation campaign rather than hundreds of shallow conversations.

## Implementation requirements
- Author one complete primary chain with 3–5 meaningful steps: initial concern, clue-based witness identification, branching MCQ conversation, independent corroboration, report/coordination and closure payoff. Add at least two alternate source paths and a cover-revision recovery path.
- Add 2–3 optional mission templates (e.g. confused voter, verify rumor, resolve local disagreement). Use benign environmental clues such as roles/routines or recognizable fictional props; no real-world attack details.
- Include ordinary uninformed NPCs, innocent decoys, partial witnesses, unreliable hearsay and hidden antagonists. Friendly personality does not imply trustworthy knowledge. No identity-specific UI indicator.
- Write 2–4 plausible choices per meaningful exchange, with personality-appropriate reactions and multiple acceptable paths. Avoid a universal correct moral answer. Use explicit authored text and reviewed English/Pidgin.
- Keep seed variation logically compatible; validation and test fixtures are part of content delivery. Do not inflate authored content counts to meet a quota.

## Acceptance and verification
- Play primary chain with successful, partial, wrong-person and revised-scenario paths; no soft lock or contradiction.
- All ordinary NPCs remain conversational; key facts only from appropriate sources.
- Verify time pressure, competing civic incidents, alternate witness and difficulty-specific hint behavior.

## Scope boundaries
No runtime text generation, real-world covert intelligence tasks or mandatory exhaustive dialogue.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 50`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Provide a complete spoiler-light primary mission walkthrough using a fixed seed, actual clue text/controls and expected objective updates.
- Provide separate dev-fixture tests for partial progress, wrong-person outcome, alternate witness and revision recovery; verify ordinary conversations still work.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 51 — Build a lightweight motorcycle controller and vehicle state

**Recommended model:** Gemini 3.8 Flash High; Gemini 4 Hydrogen for spatial checks; GPT-6.2 Sol for difficult physics/input bugs

**Commit message:** `feat: add motorcycle riding and parking foundation`

```text
Apply the shared execution contract at the top of this file.

## Objective
Introduce a responsive arcade motorcycle controller for arrival and later fictional pursuit.

## Implementation requirements
- Prototype with placeholder model first. Use semantic input, acceleration/braking/steering, speed caps, ground contact and stable collision. Prefer simple kinematic behavior over full rigid-body simulation unless needed.
- Define on-foot, mounting, riding, dismounting and parked ownership states. Prevent mounting while modal, private voting or incompatible state is active; one player-owned bike persists in world.
- Add follow camera, mobile throttle/brake/steer controls, keyboard controls, camera transitions and safe reset/recovery for stuck or out-of-bounds bike. Avoid real-world riding instructions.
- Keep game-unit-to-meter convention explicit and consistent with movement/route metrics. Add config for difficulty assistance, no arbitrary vehicle teleport during active pursuit.
- Use collision-safe spawn/dismount markers; no heavy traffic system. Profile on target browser.

## Acceptance and verification
- Ride, brake, turn, park, dismount and remount repeatedly; no duplicate vehicle or input conflict.
- Check wall collision, low-speed steering, camera clipping, mobile touch and reset.
- Confirm on-foot Act 1 still works and performance remains bounded.

## Scope boundaries
No chase, traffic simulation, weapon mechanics or open-world expansion yet.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 51`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Mount, accelerate, steer, brake, park, dismount and remount the test bike using actual keyboard and touch controls.
- Test collision, stuck-bike recovery, camera and on-foot input after dismount; verify one bike remains after reset.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 52 — Expand bounded neighborhood and retrofit Act 1 motorcycle arrival

**Recommended model:** Gemini 3.8 Flash High; Gemini 4 Hydrogen for layout/geometry review

**Commit message:** `feat: add neighborhood arrival and persistent bike parking`

```text
Apply the shared execution contract at the top of this file.

## Objective
Integrate the motorcycle naturally before it is needed for the climax.

## Implementation requirements
- Extend existing single-PU map with a short fictional start-to-PU route, parking marker, a few walkable civilian locations and a bounded arcade pursuit course. Use reusable modular assets and distant scenery; do not recreate an actual polling site.
- New-game flow: setup → ride tutorial → park/dismount → existing Act 1 arrival/vote. Preserve existing queue and tutorial milestones; returning legacy saves can resume with a safe parked-bike migration without replaying Act 1.
- Persist parking location, ownership and vehicle state. Let player approach and remount after voting; clearly communicate accessible interactions and boundaries.
- Place mission source routines within reachable, collision-safe areas. Do not make evidence dependent on inaccessible geometry. Bound world streaming/culling and mobile draw calls.
- Abstract route course length sufficient for pursuit distance rule; use fictional non-geographic layout, not real attack routes.

## Acceptance and verification
- Complete new-game motorcycle arrival through Act 1 vote to Act 2; bike stays parked and available.
- Legacy checkpoint loads safely. Test wrong parking, reset, clipping and reachable witness locations.
- Profile desktop and mobile-sized viewport; record actual device results only if available.

## Scope boundaries
No expanded city, enterable buildings, real polling maps or dynamic traffic AI.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 52`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Start a new game, ride the tutorial route, park, dismount, complete voting and confirm the same bike remains available in Act 2.
- Check a legacy checkpoint and reachable neighborhood locations; verify collision and safe parking using the implemented controls.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 53 — Implement polling closure, counting and fictional result record

**Recommended model:** Claude Sonnet for procedure/state design; Gemini 3.8 Flash High

**Commit message:** `feat: add polling closure and count sequence`

```text
Apply the shared execution contract at the top of this file.

## Objective
Provide a complete polling-unit resolution while protecting ballot secrecy and continuity.

## Implementation requirements
- Extend clock/phase and existing cutoff logic. Closing transition admits no new ineligible arrivals while preserving previously eligible queued voters under the verified applicable fictional procedure. Record source/date/version for factual election rules; if uncertain, explicitly label simplified fiction and defer to officials.
- Wait for eligible voting lifecycle to finish or an authorized terminal interruption. Count is official-led; player observes tally progression, reconciles displayed aggregate figures and records result, never handles ballots or determines validity.
- Use a single authoritative aggregate tally and bounded animations; player vote choice is not exposed, logged or used for scoring. No result fabrication to force a preferred party outcome.
- Support paused count and integrity-hold state for later crisis outcomes. No final accepted record while unresolved integrity issue exists. Count cannot duplicate on reset/resume.
- Phone record distinguishes completed, pending assessment and unresolved. No collation yet.

## Acceptance and verification
- Queue cutoff fixture preserves eligible voters; no duplicate ballots/counting.
- Aggregate totals reconcile in clean run; private ballot data absent from UI/debug export.
- Count pause/resume/hold test and legacy save migration; clean completion possible without crisis.

## Scope boundaries
No real result submission, detailed legal adjudication or collation.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 53`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use a pre-close fixture, advance the clock, observe existing eligible voters finish and confirm new arrivals do not incorrectly join.
- Observe a clean count and compare the aggregate record; test count hold/resume and reload without duplicate tally or private ballot disclosure.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 54 — Evaluate conditional fictional crisis outcomes at the count milestone

**Recommended model:** Claude Opus for release-critical outcome design; Gemini 3.8 Flash High; GPT Astra only if unresolved cross-system risk

**Commit message:** `feat: add readiness based crisis outcome evaluation`

```text
Apply the shared execution contract at the top of this file.

## Objective
Make preparation matter and make prevention achievable on every difficulty.

## Implementation requirements
- Freeze a controlled decision snapshot at the defined pre-count/count milestone: scenario variant/revision, difficulty, readiness, verified information acted upon, unresolved pressure and cover state. Use seeded one-time evaluation; no reroll on load.
- Define abstract outcome enum: no threat/prevented, contained, fictional box lost (recovery available), unresolved. Excellent performance must offer a guaranteed prevention path for authored credible scenarios; weak performance may trigger crisis, never automatically blame citizens.
- Use transparent configurable thresholds and reason codes for testing. Separate external fictional threat conditions from player metrics; no real-world infiltration strategy or calculation of security vulnerabilities.
- Provide preview/qualitative feedback based on player-known state only. Avoid incentivizing intentional poor play: prevention earns equal or better grade than chase; optional standalone chase practice may come later.
- Ensure one outcome per milestone and immutable resolution decision except explicit recovery transition.

## Acceptance and verification
- Table-driven tests for all difficulties and high/medium/low performance; strong coordination prevents crisis, poor coordination can trigger it, no-threat scenario never spawns attack.
- Verify seed reproducibility, revision effect, reload idempotency and reason trace.
- All outcome branches remain reachable in development fixtures.

## Scope boundaries
No actual snatch scene, enemy AI tactics or pursuit yet.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 54`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Run deterministic prevention, containment and loss-eligible outcome fixtures using actual developer controls or test commands; inspect outcome and reason code.
- Compare strong and weak performance across difficulty and reload the decision; verify the no-threat case and note that the crisis scene is not implemented yet.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 55 — Add conditional ballot-box crisis and safe world-state transition

**Recommended model:** Gemini 3.8 Flash High; GPT-6.2 Sol for difficult state integration

**Commit message:** `feat: add conditional fictional ballot box crisis`

```text
Apply the shared execution contract at the top of this file.

## Objective
Deliver a dramatic fictional set piece only on the eligible outcome branch.

## Implementation requirements
- Consume the one-time decision from Prompt 54. For prevention/containment, provide satisfying narrative feedback and continue counting. For loss, use a short authored non-graphic fictional cutscene/state transition that changes the box to missing and opens an optional recovery objective.
- Use an abstract staged event, not a simulation of real attack methods, access weaknesses, distraction tactics or routes. No weapons or combat system needed.
- Officials pause or hold count as appropriate, civilians react safely, and player receives a concise objective and option to decline/stop. Never require confrontation in a real-world sense; include clear fictional-game framing.
- Maintain unique ballot-box identity and custody state; never duplicate box or count while missing. Vehicle remains where parked; player can reach it through normal movement.
- Lock conflicting modals/mission transitions and keep world coherent. Debug trigger each outcome; no production force-spawn.

## Acceptance and verification
- Prevention and containment branches do not spawn loss or chase; count proceeds as allowed.
- Loss branch starts once, box missing, count held, player can choose pursuit or safe unresolved ending.
- Reset/reload mid-transition is consistent; no duplicate box, timer or actors.

## Scope boundaries
No real-world attack choreography, weapons, violence tutorials or tactical opponent planning.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 55`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger each abstract fictional crisis outcome with development fixtures; check prevention feedback, count state, unique box custody and optional recovery objective.
- Decline recovery or reset/reload mid-transition and confirm a coherent state; do not require the future pursuit controller.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 56 — Build fictional motorcycle pursuit and distance-based failure

**Recommended model:** Gemini 3.8 Flash High; GPT-6.2 Sol for vehicle/state bugs; GPT Astra only for exceptional multi-system integration

**Commit message:** `feat: add arcade pursuit and escape conditions`

```text
Apply the shared execution contract at the top of this file.

## Objective
Provide an optional, bounded action recovery mission using the existing motorcycle.

## Implementation requirements
- Use a predefined fictional arcade course and generic target vehicle following authored movement; no real pursuit/evasion tactics. Start from normal player position/bike state and make the objective readable.
- Track target lead using monotonic progress on the same authored course with consistent meter scale. Do not rely on straight-line distance at bends; validate projection and handle off-course/backtracking. Use configured escape threshold, initially 1,000 m Medium; illustrative Easy 1,200 m and Hard 800 m, subject to playtest and actual course scale.
- Add HUD distance/warning, short configurable grace window beyond threshold, course-end and explicit abandon outcomes. Failure is terminal for recovery branch, not an endless chase; no invisible teleport or arbitrary unfair timer.
- Adjust assist level, target pace and grace via shared difficulty profile. Recovery via non-violent arcade finish/checkpoint interaction; no tackling or real-world interception instructions.
- Keep mobile controls, camera, collision, route progression and return destination coherent. Use placeholder assets if necessary; avoid open-world traffic.

## Acceptance and verification
- Test successful recovery, threshold failure, grace recovery, course-end failure, abandon, collision/out-of-bounds and reload/reset.
- Verify route-distance logic with corners, loops/projection and all difficulties; course length makes configured threshold meaningful.
- Confirm no failure while paused or due to hidden-tab time jump; no duplicated target or vehicle.

## Scope boundaries
No real-world pursuit techniques, combat, traffic AI or expanded city.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 56`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Start the fictional arcade course using the existing controls, test normal progress and the nonviolent recovery finish.
- Use fixtures to verify the configured lead limit, warning/grace recovery, escape, abandon and pause behavior across difficulties; include actual measured values.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 57 — Implement recovery, return and official integrity assessment

**Recommended model:** Claude Sonnet for state review; Gemini 3.8 Flash High

**Commit message:** `feat: add recovery return and integrity assessment`

```text
Apply the shared execution contract at the top of this file.

## Objective
Resolve recovered or lost materials without implying physical recovery automatically restores election integrity.

## Implementation requirements
- Model unique fictional box custody state: present, missing, recovered, returned, assessed/held. Recovery checkpoint transfers state once; return to appropriate fictional official through safe game objective.
- Officials determine fictional integrity outcome: cleared for simplified count, held pending review, or unresolved. Keep actual legal rules separate; do not assert automatic validity or invalidity based on a broken seal alone.
- Resume count only after authorized fictional assessment; maintain consistent tally ledger. Lost/abandoned chase reaches unresolved outcome with no fake result.
- Provide restrained UI/audio feedback and continue terminal progression. Preserve player bike and world state. No score farming from repeated recovery/return.

## Acceptance and verification
- Test recovered-cleared, recovered-held, lost and abandoned branches, including save at each state.
- Unique box/custody and tally invariants hold; no result accepted during hold.
- Officials remain decision owners; player is not an election official.

## Scope boundaries
No legal adjudication simulation or real-world advice to chase attackers.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 57`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use recovered, held and lost/abandoned fixtures; follow the implemented return interaction and inspect custody and official assessment.
- Reload at a recovery/return boundary and confirm no duplicate box, score or accepted tally during hold.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 58 — Add release endings, performance report and result handoff

**Recommended model:** Gemini 3.8 Flash Medium/High; DeepSeek V4.1 Flash for bounded bilingual copy/test fixtures

**Commit message:** `feat: add polling unit endings and final report`

```text
Apply the shared execution contract at the top of this file.

## Objective
Give the first release a complete payoff independent of later collation.

## Implementation requirements
- Map actual terminal state to endings: secure/prevented, contained, recovered and cleared, recovered but unresolved/held, lost/unresolved. Include benign no-threat variant. Use neutral names; do not blame victims or award more points for violent outcomes.
- Summarize vote participation, verified evidence and reporting, resolved incidents, readiness, civic trust, discretion and outcome. Use attributable reason codes and avoid exposing private ballot choice or undiscovered witness identities.
- Prevention grade equal to or better than equivalent recovery. Show why outcomes occurred in the fictional simulation and distinguish held result from official accepted aggregate.
- Add replay/new game with seed/difficulty options and optional seed reproduction in debug. Preserve release result handoff contract for future result transport/collation; no implementation of that next release.
- Provide clear fictional safety note: real election violence should be avoided and reported to appropriate authorities; pursuit is fictional.

## Acceptance and verification
- Every outcome fixture ends exactly once; no blank screen, impossible report or fake tally.
- Grade tests prevent chase reward inversion; no private vote in report/save export.
- Verify bilingual, mobile, replay and future handoff record version.

## Scope boundaries
No leaderboard, social sharing, account system or collation required.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 58`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Reach each terminal outcome using fixtures and inspect the ending report, aggregate result status and replay action.
- Compare prevention and recovery grades at equivalent performance; verify no hidden identities or private ballot choice in the report and handoff.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 59 — Harden persistence, reset and deterministic replay

**Recommended model:** Gemini 3.8 Flash High; GPT-6.2 Sol if migration difficult

**Commit message:** `fix: harden release persistence and replay`

```text
Apply the shared execution contract at the top of this file.

## Objective
Ensure all new systems survive reload and reset without broken or contradictory state.

## Implementation requirements
- Version existing save schema; persist only necessary run state: seed, RNG streams/cursors where needed, clock, phase, NPC logical identities/availability, mission/evidence, scenario revision, cover, incidents, metrics, bike and terminal/custody state.
- Keep historical checkpoints compatible with explicit migration or safe restart explanation. Do not silently erase progress or claim exact resume if unsupported. If pursuit mid-frame save is impractical, checkpoint at documented safe boundary without rerolling outcome.
- Transactional snapshot/restore for scenario revision and crisis evaluation; idempotent domain events prevent replayed rewards. Pause time while unloaded.
- Reset all per-run subscriptions, timers, reservations, modal locks, Three.js resources and scheduler state; preserve user settings on ordinary replay as intended.
- Test corrupt/incomplete saves, invalid IDs and version mismatch with graceful recovery. No real personal data or private party-choice persistence.

## Acceptance and verification
- Automated snapshot round-trips at mission, revision, pre-count, crisis, recovery and ending milestones.
- Run repeated resets (at least five) and compare timers/listeners/NPC counts; no leak or duplicate state.
- Reproduce seeded outcome after reload; no expired mission due solely to offline time.

## Scope boundaries
No backend, login, cloud save or speculative distributed state.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 59`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Save and reload at representative mission, revision, crisis and ending checkpoints; specify the state that should persist.
- Run repeated resets and a corrupt/legacy save fixture using a safe test profile; show expected cleanup/migration and same-seed reproducibility.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 60 — Balance difficulty, mission pacing and release performance

**Recommended model:** Claude Sonnet for review; Gemini 3.8 Flash High implementation

**Commit message:** `perf: balance and optimize release simulation`

```text
Apply the shared execution contract at the top of this file.

## Objective
Make all modes genuinely different while preserving a stable, fair first release.

## Implementation requirements
- Use shared difficulty profile for hint specificity, reading allowance, clue availability, cooperation, incident overlap, escalation, cover consequence, recovery and vehicle assist. Do not alter factual procedure or make Hard guarantee failure.
- Target roughly 30–40 minutes for full run, adjust after measured playtests. Ensure there is always an achievable primary path or meaningful partial resolution before terminal milestones. Tune quiet windows, conversation length and lead redundancy.
- Compare same seed across Easy/Medium/Hard; no adaptive hidden difficulty in release unless explicitly approved. Optional accessibility settings remain independent of difficulty.
- Profile rendering, simulation tick, dialogue UI, vehicle course and long-run memory. Use existing caps, culling, shared materials and low-frequency systems. Document target vs measured FPS (target ~30 mobile / ~60 desktop where feasible).
- Prioritize bug fixes, clear clues and performance over extra content. No false claim of real-device testing from viewport emulation.

## Acceptance and verification
- Complete at least one Medium run and targeted Easy/Hard paths; compare timing, overlap, clues, consequences and prevention reachability.
- Test idle, aggressive completion, wrong source/revision and pursuit failure; verify no event starvation.
- Record actual performance environment and unresolved bottlenecks.

## Scope boundaries
No city expansion, extra crisis types or runtime LLM.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 60`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Compare equivalent seeded runs in Easy, Medium and Hard; specify observable differences, elapsed playtime, and objective completion checks.
- Provide actual profiling steps and expected caps/targets, including a sustained mobile-sized session and reset check; distinguish measured results from goals.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 61 — Polish assets, UI, animation, audio and accessibility

**Recommended model:** Gemini 3.8 Flash High; Gemini 4 Hydrogen for 3D layout; DeepSeek trial for localized copy

**Commit message:** `polish: refine first release presentation and accessibility`

```text
Apply the shared execution contract at the top of this file.

## Objective
Turn the working systems into a cohesive browser game ready for external playtesting.

## Implementation requirements
- Audit character asset variation, idle/talking reactions, readable NPC gestures, motorcycle animation, camera transitions, visible count feedback and prevention payoff. Use existing asset pipeline; do not require expensive new art for every role.
- Verify all human NPCs share neutral conversational affordance; visual cues communicate availability/mood without revealing hidden allegiance. Add subtitles and readable speaker names where known.
- Improve mobile touch targets, keyboard navigation, text contrast, motion/camera comfort, pause, audio controls and localized dialogue. Ensure Hard remains accessible without giving away answers.
- Use restrained ambient sound, contextual cues and optional music; no dependence on voice generation. Track asset licenses/attribution and replace unlicensed placeholders before release.
- Polish opening ride → vote → investigation → outcome transitions. Avoid visual clutter, excessive popups and repeated greetings.

## Acceptance and verification
- Full flow on desktop and narrow viewport; test input conflicts and language switch.
- Verify key scenes readable with sound off and reduced motion; no missing asset errors.
- Review all endings, prevention feedback and casual dialogue quality. Record real-device/asset gaps honestly.

## Scope boundaries
No new core systems or content explosion during polish.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 61`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Walk through the opening, conversations and ending screens with keyboard and touch, English/Pidgin, sound off and reduced motion where available.
- Specify concrete visual/audio/input acceptance observations and how to reproduce any missing asset or camera issue.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 62 — Final first-release architecture, acceptance and deployment gate

**Recommended model:** Claude Opus for final high-risk review; Gemini 3.8 Flash High for ordinary fixes; GPT-6.2 Sol then GPT Astra for genuinely difficult unresolved blockers

**Commit message:** `test: complete polling unit release acceptance gate`

```text
Apply the shared execution contract at the top of this file.

## Objective
Validate the complete playable polling-unit release and establish a clean future collation handoff.

## Implementation requirements
- Read RELEASE_1_ACCEPTANCE.md. First review state ownership, clock, seed determinism, mission reachability, cover revisions, incident pacing, difficulty, vehicle, custody/count, persistence, mobile and privacy. Separate must-fix blockers from deferrable improvements.
- Execute automated tests, build, seed sweeps and manual path matrix; attach actual commands/results. Do not sign off on features only because prompt history says completed.
- Verify fresh setup/ride/park/vote, all-human conversation, safe greetings, witness identification, branching MCQ, corroboration, reporting, prevented outcome, compromised-cover recovery, conditional fictional loss, successful pursuit, escape failure and count/integrity outcomes.
- Verify no runtime model inference, real political data, secret vote exposure, hidden-role UI leakage or real-world attack guidance. Confirm fictional pursuit safety framing and appropriate asset licensing.
- Check production build/deployment instructions, static hosting base path, asset loading, debug removal, privacy and browser/device constraints. Do not deploy without user authorization. Document release candidate commit and unresolved blockers.
- Ensure future handoff contains aggregate result or unresolved status, not private vote, and no requirement to rebuild the polling-unit simulation for collation.

## Acceptance and verification
- Release gate passes only if all mandatory criteria in RELEASE_1_ACCEPTANCE.md are demonstrated; explicitly list untested or failed criteria.
- Run all terminal paths with deterministic fixtures; full Medium playthrough plus targeted Easy/Hard checks; repeated reset, save/resume and browser performance.
- Opus identifies no outstanding architecture blockers; use Astra independent review only if material uncertainty remains. Update docs to match actual implemented code and mark release complete only with evidence.

## Scope boundaries
No automatic deployment, collation, online services or speculative expansion. Stop and report if release blockers remain.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 62`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Provide an end-to-end Medium playthrough checklist and reproducible fixtures for every terminal branch, including prevention, revision recovery, fictional pursuit success and escape.
- Give exact test/build/production-preview commands and the release acceptance checklist; identify unverified real-device checks and blockers rather than claiming a pass.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Completion gate

Use `RELEASE_1_ACCEPTANCE.md`. Prompt 62 must pass before proceeding to result transport or collation.
