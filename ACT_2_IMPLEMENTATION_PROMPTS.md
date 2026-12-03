# Election Day — Act 2 Implementation Prompts
## Release 1: The Polling Unit · Revision after Prompt 40

**Completed through Prompt 40 (user-reported).** Prompts 31–40 below are retained verbatim as history. Start at **Prompt 41**. This revision supersedes all earlier unfinished Act 2 sequences. Do not rerun completed tasks except for a demonstrated regression or a specifically scoped extension.

## Release contract

The first public release includes the complete single-polling-unit story: motorcycle arrival and voting; investigation, verification and coordination during polling; a conditional fictional ballot-box crisis; optional recovery pursuit; counting or an integrity-related outcome; and a final report. No collation, result convoy or higher-level declaration in this release. Act 1 remains completed; the vehicle introduction is a later targeted extension. Act 2 includes the polling-unit conclusion originally planned as early Act 3.

The definitive Act 2 objective is **gather credible information and prevent negative outcomes**. All human NPCs have ordinary conversation access where safe and available. Mission relevance and hidden allegiance must not be exposed by UI. Casual greetings never compromise cover. Investigative disclosure to a hidden antagonist may expose the investigation; an authored, versioned fictional scenario change can follow. Good preparation can prevent the crisis on every difficulty. No runtime LLM, remote inference, live political content or operational real-world threat modeling.

## New release requirement: physical discovery and threat capability

Alongside information gathering and civic coordination, players can discover suspicious fictional props hidden in authored, accessible parts of the game environment, follow witness/phone leads, inspect and request official assessment. Only confirmed, secured fictional threat resources reduce a separate Threat Capability value. Mere discovery, duplicate reports and benign objects do not. Readiness governs prevention; capability governs abstract crisis intensity, including when the box-loss branch still occurs. No player weapon handling, usable weapon inventory, real-world hiding-site guidance or tactical simulation. Official response is a fictional state transition. See `INVESTIGATION_SYSTEM_SPEC.md` for invariants. Prompts 50–51 implement this system; the motorcycle retrofit is Prompt 55.

## New release requirement: post-vote population retention

Prompt 41 corrects excessive immediate departures using seeded intentions (10% immediate, 25% stay 30–60 fictional minutes, 40% stay until count, 25% leave and intend to return), active social routines, stable identity and bounded admission. Values are provisional tuning, not voter statistics. Actual attendance remains responsive to personal obligations, safety, crowd conditions and performance limits. Mission availability uses the existing graph; no repeat voting.

## New planned tweak: small NPC companion groups

Planned Prompt 55 space target: expand the current polling-unit compound to three times its current usable ground area (3× area, not 3× each dimension), measured against the pre-change layout. Record baseline and resulting area in implementation evidence; neighborhood roads, parking outside the compound and decorative scenery do not count toward this target. Allocate usable space to queue circulation, voting privacy, social/waiting areas and count observation. Reposition entrances, collision boundaries, routes, interaction/discovery anchors and camera bounds coherently; preserve stable IDs and migrate affected checkpoint positions safely. Keep one polling unit and the existing actor cap unless measured performance supports a separately justified adjustment.

Planned Prompt 55 retention target: 5% immediate departure, 25% temporary stay for 30–60 fictional minutes after deposit, 55% stay until count/outcome, and 15% leave temporarily and intend to return. This raises the initial stay intention from 65% to 80% and the through-count share from 40% to 55%. These are provisional seeded design weights, not guaranteed attendance or real-world statistics. Preserve safe voluntary departure, per-person deadlines, mission fallback and existing saved intentions; apply new defaults to fresh runs without rerolling resumed NPCs. These supersede earlier size assumptions and retention weights for the future extension; completed Prompt 41 remains historical.


Small NPC companion groups (planned, Prompt 55): retain plenty of solo arrivals; pairs are fairly common, trios less common and fours occasional. Use seeded, tunable game-design weights, not claimed real-world statistics. Arrive and walk loosely together, queue and vote individually, optionally wait nearby and leave together, or split up safely. Reuse existing population/roster, routines, routes and caps; preserve per-person identity, knowledge, memory, attendance intentions and mission availability. Group membership never implies allegiance or independent corroboration. Rich multi-person dialogue is deferred. Implement as a scoped extension in Prompt 55, not by rerunning completed Prompts 37/41. Prompt 44 remains the next task. Follow through in Prompts 56 (count), 62 (persistence), 63 (tuning) and 65 (release verification). No implementation is claimed by this planning update.

## Shared execution contract (applies to every new prompt)

Read `AGENTS.md`, `PROJECT_CONTEXT.md`, `PRD.md`, `ELECTION_DAY_EXTENDED_GAME_VISION.md`, `INVESTIGATION_SYSTEM_SPEC.md`, `RELEASE_1_ACCEPTANCE.md` and the relevant prompt. Inspect the actual code and latest commit; names below are conceptual, not instructions to duplicate existing modules. Identify owners and dependencies, adapt to repository reality, preserve completed behavior, and make the smallest coherent change. Use existing test/build commands; add focused automated regression tests, deterministic debug fixtures and manual browser checks where appropriate. Never claim tests or mobile-device checks you did not perform. Fix recoverable errors rather than stopping at a patch mismatch. If blocked by missing assets, use labeled placeholders and record the gap. Do not introduce secrets, real voter details or runtime model keys. Follow the absolute no-commit policy below. Report Changed / Behavior / Tests and evidence / Remaining blockers / Working tree status, then finish with the mandatory Manual Playtest section below.

## Mandatory Git policy — never commit changes

The user alone reviews, stages, commits and publishes changes. **Never create a Git commit, even if tests pass or an older instruction suggests committing.** Do not run `git add`, `git commit`, `git commit --amend`, `git push`, or equivalent staging, committing or publishing actions through scripts, subagents, IDEs, plugins or tools. Do not modify the existing index, rewrite history, or discard unrelated user changes. Read-only Git inspection (`git status`, `git diff`, `git log`) is allowed. Leave all edits in the working tree for the user. Any suggested commit message is reference text only, never authorization. Report the actual Git status and confirm that you made no commit. If the implementation is blocked, leave the work inspectable and report the blocker; do not commit partial work. This policy supersedes historical prompt instructions and any conflicting repository workflow instructions.

## Mandatory developer-facing playtest handoff (every prompt, every model)

After each implementation prompt, **the final response must end with a complete, directly executable manual playtest guide in the exact Markdown structure below**. This is mandatory for Claude Sonnet, Claude Opus, GPT Astra, GPT Sol, Gemini, DeepSeek and all other agents, including handoffs between models. Automated test results, screenshots, a feature summary, a table of checks, a link to a test file, or a promise to provide a guide later are not substitutes. Include the guide inline in the final response, not merely in a repository file. Do not compress it into a generic checklist. Apply the contract to historical prompts if revisited, without rerunning completed tasks solely to produce a report.

### Required output template (replace every placeholder with actual implemented details)

````markdown
# Manual Playtest — Prompt N

### How to start

1. From the repository root: `[actual startup command]`.
2. Open [actual local URL or URL printed by the server], with [actual debug flag if needed].
3. [Exact setup choices, difficulty, fresh/resumed run, seed, phase and prerequisite actions.]
4. [Exact method to reach the test starting state; name actual debug panel/button/fixture, if applicable.]
5. [Where to look for relevant HUD/overlay/state and what baseline values to note.]

### Case 1 — [Specific success-path behavior] (pass: [short observable criterion])

1. [Where to go: actual landmark, NPC, location or approximate verified coordinates.]
2. [Exactly what control to press, tap or select, including the actual label.]
   - Expected: [observable response, actual UI text or state change].
   - Expected: [other relevant effect or unchanged state].
3. [Next action, including actual option number and label if relevant.] Expected: [visible result].
4. [Check the relevant state or complete the interaction.]
   - Pass: [specific end condition; what must and must not have changed].

### Case 2 — [Specific alternate, negative or edge path] (pass: [criterion])

1. [Exact starting conditions, fresh run/fixture if needed.]
2. [Exact action that exercises the alternate behavior.]
   - Expected: [observable outcome, including any intended absence of an effect].
3. Pass: [concrete criterion].

### Case 3 — [Deterministic fixture, context or difficulty variation] (pass: [criterion])

1. [Actual dev-only key, button, command, seed or fixture; specify inputs and prerequisites.]
2. [Exact action and observable output; repeat with another configuration when relevant.]
   - Expected: [state or UI differences and invariants].
3. Pass: [criterion].

### Case 4 — [Reset, reload or regression] (pass: [criterion])

1. [Actual reset/reload procedure and starting state.]
2. [Repeat an earlier action or check a previously implemented feature.]
   - Expected: [state cleanup/persistence and correct behavior].
3. Pass: [criterion].

[Add Case 5, Case 6, etc. when needed for this prompt. Each uses the same heading, numbered actions, inline Expected and final Pass structure.]

### Verification status

- Agent verified: [actual commands/checks executed and results].
- Developer to verify: [manual cases not executed by the agent; any limitations].
- If a case fails: [specific screenshot, console output, seed, clock, phase or state to capture].
````

### Mandatory content and specificity

- Use the literal heading `# Manual Playtest — Prompt N` with the actual prompt number; use `### How to start` and `### Case X — [name] (pass: [criterion])` for each case. Use numbered steps, indented `- Expected:` bullets (or an inline `Expected:` for short actions), and a final `Pass:` criterion per case. Do not substitute a table or prose-only summary. A pass criterion is a condition for the developer to check, not a claim that the test has passed.
- Give exact startup command(s), actual local URL/port if verified (otherwise tell the developer to use the URL printed by the server), debug flags, setup choices, difficulty, seed/fixture and starting phase. Explain how to bypass already-completed tutorial steps only using existing controls. State what to observe in the HUD or dev overlay and relevant baseline state.
- Use concrete navigational landmarks, actual NPC descriptions, and approximate coordinates only where verified and useful. Give exact UI labels, key presses, touch alternatives, MCQ option numbers/text, dialogue responses, timing, messages and state values where supported by the implementation. For variable output, identify acceptable variants or deterministic fixture conditions instead of promising a fixed line.
- Pair each meaningful action with an immediate, observable expected outcome. Include positive and negative effects, including state that should remain unchanged. State when to restart, choose a new seed, leave a queue or use a fresh NPC. The developer should not need to inspect source code or guess what to do.
- Provide feature-specific success, alternate/failure, cancellation/edge, and reset/reload/regression cases as applicable, normally 3–6 cases; expand when the feature warrants it. Include difficulty, language, desktop/touch or persistence comparisons where affected. Do not force irrelevant cases or assume future features exist.
- Rare, random or time-dependent events must have reproducible dev-only steps: actual fixture, menu action, command, seed or test invocation, precise inputs and expected results. Add a minimal safe developer-only fixture when justified; keep hidden/debug information out of production. If a fixture or prerequisite is unavailable, state the limitation and provide the closest executable check. Never invent controls, commands, IDs, coordinates, text or URLs.
- For architecture-only changes, explicitly state that no new visible behavior is expected, and retain the same numbered case structure using actual validation commands, fixtures, expected output/exit codes and existing-game regression checks. A review-only model must supply an actionable plan; the implementing model supplies the final guide grounded in actual code.
- Separate automated results, manual checks the agent actually performed, and checks left for the developer. Never claim a pass or a device test not performed. Report blocked or untested cases clearly. The guide is the final section of the response, even when implementation is incomplete.

## Model routing

Use the model labels supplied by the developer/user's tools; availability and capability in the local tooling are not verified here. Gemini 3.8 Flash Medium for routine work; High for multi-system implementation. DeepSeek V4.1 Flash is a trial candidate for structured dialogue/content, tests and bounded coding: compare against acceptance criteria before expanding its role. Claude Sonnet for architecture and diagnosis; GPT-6.2 Sol for difficult implementation rescue. Claude Opus for exceptional architectural decisions; GPT Astra for exceptionally difficult integration or independent review where risk warrants it. Gemini 4 Hydrogen selectively for 3D/spatial tasks; GPT-6 Luna for mechanical edits. No mandatory two-model handoff for routine work. Premium models are justified by uncertainty and downstream risk, not prestige. None of these models is a runtime dependency.

## Completed Act 2 history (31–40)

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

**Suggested commit message (user only; do not execute):** `feat: add mission graph and evidence journal`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Create a mission-driven investigation loop with clue-based identification, branching objectives and verification.

## Implementation requirements
- Implement mission/objective states (locked, available, active, partial, resolved, failed/expired, superseded) with prerequisites, time windows, optional branches and fallbacks. Primary missions are distinct from optional civic tasks.
- Define clues as authored environmental or contextual descriptions of a fictional source; avoid markers that reveal hidden identities. A clue must be satisfiable given actual world state and have a fallback if a required source is unavailable.
- Define evidence records with claim ID, source ID, acquisition time, source independence, confidence/status and scenario revision applicability. Preserve observed facts separately from predictions; distinguish unknown, unverified, corroborated, disputed, outdated and disproven.
- Corroboration must require genuinely independent sources; repeated conversation or hearsay echo cannot count twice. Separate trust in speaker from truth of claim.
- Expose journal read model and mission progress events. Record only player-discovered facts; do not leak hidden scenario state into hints or logs.
- Support graceful failure and alternative paths rather than forcing restart; no requirement to collect every clue to reach ending.

- Permit later object-discovery objectives and stable object-source references alongside NPC sources. Distinguish an observation/report from official confirmation; do not implement the resource ledger or search mechanic yet. No object clue counts as independent corroboration merely because a dialogue repeats it.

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

# Remaining implementation sequence

# Prompt 41 — Enhance post-voting population retention, social activities, departure and return behavior

**Historical defaults below:** the later Prompt 55 amendment supersedes 10/25/40/25 with 5/25/55/15 for fresh runs. Do not rerun this completed prompt to apply the amendment.


**Recommended model:** Gemini 3.8 Flash High; Claude Sonnet for focused lifecycle/ownership review if needed; GPT-6.2 Sol for difficult integration; GPT Astra if serious cross-system conflicts remain. Claude Opus only if the existing lifecycle architecture needs a high-risk redesign.

**Suggested commit message (user only; do not execute):** `feat: improve post voting crowd retention and return routines`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Correct the observed problem of too many NPCs leaving immediately after voting. Maintain a believable, autonomous social and observing crowd as the voting queue shrinks. Establish dependable availability semantics before seeded investigation scenarios are introduced.

## Implementation requirements
- Inspect the actual voter lifecycle, population director, NpcRoster, clock, routines, collision/routes, social memory, mission graph and evidence ownership. Identify why voters leave too early (including residence timers or population caps). Reuse existing owners; no parallel population director or identity registry. Preserve all completed voting, dialogue and mission graph behavior.
- Assign each ordinary voter a stable, seeded post-vote intention once, independent of appearance, ethnicity, allegiance and mission importance. Starting configurable distribution: 10% immediate departure (short natural exit delay), 25% temporary stay (leave 30–60 fictional minutes after deposit), 40% stay until count/polling-unit outcome, 25% leave temporarily and intend to return before or around counting. These are design targets, not real voter statistics or guaranteed exact small-crowd quotas. Use a dedicated seeded stream or deterministic per-ID assignment; don't reroll each frame, mesh spawn or reload.
- Use authoritative election-clock minutes, not wall-clock seconds. Set dwell deadline relative to actual ballot deposit. Stagger departures and return windows; respect pause, hidden-tab suspension, late voters, shortened days and actual remaining time. For late votes, allow natural dwell until terminal outcome rather than scheduling impossible return trips. Counting is not implemented yet: expose a phase/milestone seam and test with a dev-only fixture; don't implement counting here. Until that seam is live, long-stay NPCs remain through the available Act 2/pre-close flow unless a legitimate departure decision occurs.
- Preserve separate voted/eligibility state and presence/activity state: present after vote, departing, temporarily away, returning, observing, permanently gone (adapt to existing types). Use actual collision-safe exits/entrances, bounded spawn admission and normal walking; no visible teleport or disappearing in the queue. Returning post-vote civilians never rejoin the voting queue, receive another ballot or increment votes. Distinguish this from eligible unvoted return behavior; officials own eligibility and cutoff rules.
- Returning NPC retains logical ID, appearance, role, personality, knowledge, familiarity and social memory. Unload/reuse render resources while away without deleting logical record; bind the same identity on return. Preserve existing save boundary honestly, persist plan/deadline/absence/voted status using current save contract where supported; do not invent exact resume if existing checkpoint is limited. Record explicit migration for legacy records and defer broader persistence hardening to Prompt 62.
- Add bounded activity selection after voting: standing independently, walking to reachable social anchors, small-group conversation, shade/rest, phone-checking, refreshments or observation where existing assets support them. Use placeholders or idle variants if animations/assets are absent. Respect group capacity, reservations, private booths, service lanes and interaction locks; resume routines after conversation. At count milestone, request orderly observation through existing routes and bounded observation anchors; no crowd stampede or blocked officials. Do not implement future count UI.
- Intentions are not rigid: use existing mood, trust, patience, personal obligations and limited nearby social influence to affect decisions at infrequent decision points, with hysteresis/cooldowns and seeded choices. Retain a calm baseline with very few immediate departures and substantial long-stay/return intentions; do not force attendance or penalize safe departure. No trust farming from greetings; no automatic loss of civic score for personal departure. Avoid global chain exits or cascading feedback. Future incident/director integration must use the same lifecycle.
- Inspect overall active actor cap; separate configurable budget accounting for unvoted active voters, post-vote civilians, returning civilians, essential sources and permanent roles without exceeding the total cap. Temporarily absent logical records do not consume render slots. Reserve throughput for eligible voters and fair return opportunities; use staggered admission/holding outside at reachable anchors or defer spawn, never forcibly evict observers to make room. Avoid starving queue, return, or essential NPCs; if map/cap constraints limit visible attendance, document actual numbers and prioritize stability.
- Integrate completed mission graph's availability contract: a temporarily away source can have a player-known return lead if actually learned; use existing alternative/partial paths when unavailable, not omniscient exact schedules. Stable ID and evidence provenance remain valid across absence. No new scenario-issued witnesses or fabricated off-site intelligence in this task.
- Add dev-only population summary and deterministic fixtures for each intention, clock advance, away/return and count-boundary seam. Show per-category assigned/active/away/returned counts, stable IDs, deadlines, queue throughput and cap/deferral reasons in debug only. Use existing tooling and low-frequency updates. Never expose hidden allegiance/knowledge to normal UI.

## Acceptance and verification
- Compare a baseline calm seeded cohort across enough NPCs/seeds to assess distribution, dwell time, return rate and attendance near pre-close. Report assigned intentions versus actual behavior separately; no universal numerical attendance guarantee when pressure or caps intervene. Show that queue shrinks while post-vote social/observer presence grows; compare before/after where measurable.
- Four deterministic behavior fixtures prove immediate departure, 30–60 fictional minute dwell, long-stay through pre-close/count seam and leave/return. Assert route-safe transitions, no duplicate ID/mesh/ballot/queue membership, preserved appearance and prior conversation memory. Verify return after cutoff only as observer for voted NPCs.
- Test player absent/idle, concurrent arrivals and departures, full population cap, dialogue lock/cancel, pressure-driven safe departure, missed witness fallback, pause, reset and supported save/resume. Same seed reproduces assigned intentions; no timer leaks or offline time advance. Test English/Pidgin and keyboard/touch interaction continuity; record actual performance and constraints.
- Run available automated tests/build and targeted browser checks. A fixture that advances time must not skip lifecycle milestones or fake a second vote. Preserve existing Act 1 and completed Prompt 40 mission/evidence behavior.

## Scope boundaries
No new threat scenario, counting, vehicle, runtime LLM, mandatory new animations or off-site simulation. No claim that this distribution reflects measured real elections. Do not force civilians to remain in unsafe conditions.

## Required manual playtest handoff
Follow the exact DeepSeek-style mandatory template above. End with `# Manual Playtest — Prompt 41`, followed by `### How to start`, numbered `### Case X — ... (pass: ...)` headings, numbered steps with immediate Expected outcomes, final Pass criteria and Verification status. Give the actual commands, controls, landmarks, labels, fixture IDs and observed values from the implementation, not invented shortcuts. At minimum include:
- Case 1: calm normal voting cohort; show baseline counts, complete or observe votes and check post-vote activities/retention while new voters still arrive.
- Case 2: force immediate and 30–60 in-game minute stay fixtures; advance the actual clock to just before and after the deadline, observe natural departure and no premature removal.
- Case 3: long-stay and leave/return fixtures; speak to a civilian before departure, advance time, identify the same returning civilian and verify recognition, appearance, voted flag and no repeat queue/ballot. Use the count seam fixture only if real counting is not implemented.
- Case 4: full-cap/admission and mood change fixtures; confirm throughput, deferred returns, safe departure, no forced eviction or inappropriate civic penalty, and recovery when capacity is free.
- Case 5: temporarily absent mission source and alternate/partial path using existing Prompt 40 fixture; verify stable source/evidence and no soft lock. Check conversation cancel and touch controls where affected.
- Case 6: pause, reset and supported reload; show exactly which state is retained/cleared and any documented checkpoint limitation. Verify same-seed assignment and no duplicate NPCs.
For each case state what to capture on failure (seed, clock, phase, stable ID, budget counters, console error). Distinguish actual agent verification from developer checks. Do not mark unavailable future features as tested.
```

---

# Prompt 42 — Generate seeded fictional investigation scenarios

**Recommended model:** Claude Opus for bounded review of scenario/evidence invariants if necessary; Gemini 3.8 Flash High

**Suggested commit message (user only; do not execute):** `feat: add seeded investigation scenario generator`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Provide replayability using consistent authored scenarios, not improvised runtime stories.

## Implementation requirements
- Select from 2–3 authored fictional threat/no-threat variants using deterministic seed and isolated RNG streams. Assign witness knowledge, independent source groups, clue templates, availability windows and decoys only from compatible pools.
- Distinguish true observations, incomplete hearsay, benign explanations and unreliable claims. Hidden antagonists are abstract fictional role assignments independent of appearance or ethnicity.
- Validate each generated graph for solvability and timing: at least one attainable route to meaningful prevention; no mandatory witness can vanish without fallback; misleading accounts never make objective truth unknowable in every route.
- Keep threat variant timing as broad fictional phase/window; never model actual polling-place vulnerabilities, attack tactics, entry routes or adversarial optimization. The objective is civic reporting and verification.
- Serialize seed, selected variant and scenario revision; preserve across reload. Provide dev fixture selector and seed export (no player-facing hidden truth).

- Reserve an isolated deterministic RNG stream or compatible seam for later fictional prop assignments; validate only existing content now. Future props must not require any real-world concealment model.

- Consume Prompt 41 availability and post-vote retention semantics. Validate lead windows against real departure/return schedules and cap deferrals; a returning witness retains the same identity and independence group. No primary path may require a random return without fallback.

## Acceptance and verification
- Run automated seed sweep (e.g. 100+ seeds) for valid assignments, reachable leads and reproducibility.
- Different seeds vary witness roles, clue text, availability and evidence without contradiction.
- No-threat variant remains interesting and cannot falsely punish player for failing to prevent a nonexistent event.

## Scope boundaries
No dynamic threat revision yet; no live LLM or actual election data.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 42`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Start two documented seeds and compare generated leads and NPC knowledge via dev fixtures; replay the same seed and verify identical assignments.
- Give the exact seed-sweep command and expected result, and show how to exercise the no-threat variant without future crisis mechanics.
- Verify a temporarily absent witness retains its identity and has an attainable alternate lead.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 43 — Introduce cover integrity and controlled scenario revision

**Recommended model:** Claude Opus for cross-system design review; Gemini 3.8 Flash High implementation; GPT-6.2 Sol or GPT Astra only if atomic revision integration fails

**Suggested commit message (user only; do not execute):** `feat: add investigation cover and versioned scenario changes`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Make investigative mistakes meaningful while keeping ordinary conversations safe.

## Implementation requirements
- Add hidden bounded Cover Integrity with explicit states (undetected, suspicion raised, exposed). Use semantic choice intent and hidden role/knowledge context; merely approaching, walking past, greeting or normal polling questions never decrease cover.
- If player uses sensitive investigative choices with a hidden antagonist, show a noticeable change in reaction (tone, animation, guarded response or abrupt exit). Difficulty changes cue clarity, not whether a basic greeting is safe.
- On threshold crossing, perform one controlled authored fictional scenario revision using prevalidated variants. The antagonist behavior is represented as an abstract narrative/state change, not a real-world adversarial planner. Limit revisions per run (initially one major revision) and apply cooldown/hysteresis to prevent oscillation.
- Apply revision, mission updates, evidence applicability, clock/deadlines and fallback availability atomically as an in-game state transaction. Preserve historical observations; mark only revision-dependent forecasts outdated internally. On Hard, disclose uncertainty via discovered contradiction, not omniscient UI.
- Provide recovery route via a new lead, re-verification and reporting to officials. Never invalidate all progress or automatically force failure. Readiness and evidence quality still matter.
- Log debug events without exposing hidden state in production. Support save/resume without reroll or repeat penalties.

- Document the extension seam for resource-state revision: a later secured item is a durable fact, never restored by scenario changes; only applicable future leads may be superseded. Do not implement the resource system here.

## Acceptance and verification
- Greeting every NPC including hidden antagonists leaves cover unchanged. Innocent unfriendly NPC does not trigger revision simply due to personality.
- Sensitive choice produces expected reaction and at most one revision; repeated choice cannot farm effects.
- Revision preserves durable facts, supersedes affected predictions, offers reachable recovery and survives save/reset.
- Seeded tests cover no revision, suspicion, revision, late revision boundary and all three difficulties.

## Scope boundaries
No tactical concealment/evasion tutorial, real-world counter-surveillance, targeting or procedural attack planning.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 43`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use a fictional dev fixture to compare harmless greetings with a sensitive dialogue choice, showing the observable reaction and cover-state change.
- Trigger the authored revision, inspect which evidence remains valid or becomes outdated, follow the recovery lead, then reload to verify no duplicate revision.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 44 — Expand the phone into missions, evidence and verification

**Recommended model:** Gemini 3.8 Flash Medium; High if input integration is complex

**Suggested commit message (user only; do not execute):** `feat: add phone mission and evidence journal`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Give the player an accessible mission tool without revealing hidden answers.

## Implementation requirements
- Add missions, journal, messages, clock/timeline and a concise readiness summary to existing phone UI. Add a simple fictional area map only if existing scene data supports it; do not require a real map.
- Show current objectives, acquired clues, source attribution, discovered conflicts, and actionable next steps; preserve history and mark partial/expired/superseded objectives.
- Easy gives clearer contextual hints; Medium limited interpretation; Hard requires more inference. Keep essential accessibility guidance in all modes. Do not show exact hidden cover or scenario values in normal play.
- Integrate bounded alert queue, read/unread state, deduplication and mobile controls. Time policy follows Prompt 35; no free indefinite time freeze.
- Localization and UI state survive reset/resume. No ballot choice in journal, notifications, metrics or analytics.

- Allow future object observations and official acknowledgement statuses in the same journal; do not reveal undiscovered objects or their hidden classifications.

## Acceptance and verification
- Open/close phone during movement, conversation, pause and timed mission without input leakage.
- Evidence UI updates after corroboration and revision; no hidden source IDs or truth flags rendered.
- Verify narrow screen, keyboard, touch, bilingual text and persistence.

## Scope boundaries
No real reporting endpoints, external messages or social media integration.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 44`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Open and close the phone using actual controls; inspect a mission, evidence record and message, then perform corroboration and observe the journal update.
- Exercise a revised-evidence fixture and compare hints across difficulties; check narrow-screen controls and movement focus after closing.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 45 — Add rumor and misinformation as investigation complications

**Recommended model:** Gemini 3.8 Flash High; Sonnet review if needed

**Suggested commit message (user only; do not execute):** `feat: add fictional rumor and verification system`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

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
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 45`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger each of the three fictional rumors, observe its local effect, verify via the actual in-game source and correct it.
- Repeat a correction and test expiry or reset; show that duplicate hearsay does not count as independent evidence.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 46 — Implement shared incident lifecycle and prioritization

**Recommended model:** Claude Sonnet design review; Gemini 3.8 Flash High

**Suggested commit message (user only; do not execute):** `feat: add concurrent incident lifecycle`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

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
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 46`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger two compatible incidents in a fixture, resolve one and confirm the other stays active; demonstrate prioritization using current UI or debug state.
- Test cap enforcement, expiration and reset with explicit commands/actions and expected cleanup.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 47 — Add civic incidents, crowd reactions and voter decisions

**Recommended model:** Gemini 3.8 Flash High

**Suggested commit message (user only; do not execute):** `feat: add civic incident reactions and recovery`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Make investigation compete with ordinary polling-unit needs.

## Implementation requirements
- Implement queue disagreement, blocked civilian access and temporary accreditation delay using existing queue/collision/official owners; reuse Act 1 variants where present. Add accessibility assistance and selected contextual interactions if missing.
- Player helps through respectful communication and reporting; officials retain decisions. Never make player operate BVAS, physically control civilians or decide eligibility.
- Local mood influences limited nearby group reactions, willingness to wait, safe departure and optional return. Preserve stable identities, legal queue membership and one-vote constraints; returning voter cannot duplicate registration or ballot.
- Pauses/resumes accreditation safely; queue remains valid. Delays have configurable recovery, truthful official status and rumor compatibility.
- Keep incidents occasional; ordinary voting dominates. Ensure departure from unsafe conditions is not morally penalized.

- Extend Prompt 41's existing retention/return decision owner with incident and mood signals; do not introduce a second departure system. Verify calm baseline remains populated and crisis-related safe departures are not penalized.

## Acceptance and verification
- Test each incident alone and overlapping with investigation; player can ignore optional task and continue.
- Check queue integrity, no duplicate ballots, safe return, crowd caps and accessibility.
- Verify NPCs resume after canceled interaction and equipment pause/resume; no stuck states.

## Scope boundaries
No combat, panic stampede or detailed hardware failure simulation.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 47`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger queue disagreement, blocked access and accreditation delay separately; provide the actual response actions and expected civilian/process changes.
- Observe a departure/return case and a canceled interaction; confirm queue membership, one-vote constraints and normal polling recovery.
- Check that incident-driven departure uses the existing retention owner and does not penalize safe departure.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 48 — Connect civic trust, readiness, mood, evidence and pressure

**Recommended model:** Claude Sonnet; Gemini 3.8 Flash High; GPT-6.2 Sol for difficult integration

**Suggested commit message (user only; do not execute):** `feat: connect civic metrics and pressure signals`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Unify causal gameplay consequences without creating duplicate scores or punishing the player for unrelated violence.

## Implementation requirements
- Extend existing readiness and mood from Prompts 32/34; do not recreate. Civic Trust = cooperation/confidence; Readiness = simulated resilience; Mood = local short-lived state; Evidence quality = verified actionable claims; Cover = investigation exposure; Pressure = bounded unresolved civic conditions.
- Document ownership, weights, normalization, update cadence and reason codes. Use deduplicated domain events, bounded updates and decay; no UI mutation.
- Readiness reflects useful coordination and resolved problems, not raw number of conversations or evidence collectibles. Evidence matters when communicated appropriately. Do not directly deduct score for selecting Hard.
- Support benign causal chains (delay → frustration → rumors → reduced confidence) with caps, cooldown and recovery. Avoid detailed adversary exploitation models.
- Provide developer-only per-event trace and player-facing qualitative summaries. Keep independent external threat uncertainty distinct from player performance.

- Reserve Threat Capability as a separate later signal representing remaining abstract fictional resources, not another name for Readiness or a second reward for the same report. Implement the owner in Prompt 50; do not invent a second ledger here.

## Acceptance and verification
- Controlled fixtures show expected positive and negative changes exactly once; values bounded across long runs.
- Repeated greetings/reporting cannot farm score. High performance can recover after error.
- Difficulty changes pressure and recovery without changing election procedure.

## Scope boundaries
No final threat resolution or probability balancing yet.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 48`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Run controlled positive and negative event fixtures and specify where to observe each metric and its reason trace.
- Repeat an already-scored action and compare Easy/Hard recovery using equivalent fixtures; verify bounded values and no score farming.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 49 — Add lawful coordination missions and prevention feedback

**Recommended model:** Gemini 3.8 Flash High

**Suggested commit message (user only; do not execute):** `feat: add evidence based civic coordination missions`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Turn gathered information into meaningful prevention actions.

## Implementation requirements
- Implement mission objectives to corroborate concern, share it with the appropriate fictional official/observer, confirm receipt and support safe orderly participation.
- Officials choose any response; player does not direct security deployment, confront suspected attackers or reveal witness identities publicly. Report facts and uncertainty, not appearance-based accusations.
- Coordination can improve readiness through bounded, idempotent effects; unsupported allegations do not produce equal reward. Offer respectful clarification/re-verification path.
- Provide tangible prevention payoff: acknowledgement, civilians reassured, mission resolution and final report reason. High-performing players should feel successful even if no crisis occurs.
- Integrate clock, evidence, cover and director eligibility; essential objective has fallback channel if an NPC is busy.

- Reuse the reporting/acknowledgement channel for future object reports; the official assessment will be added in Prompt 50. A report alone must not imply that an item is secured.

## Acceptance and verification
- Verified evidence plus correct reporting improves readiness once; collecting without action is not enough.
- Unverified report does not label NPC a criminal; player can correct it.
- Test alternate source, exposed cover, busy official, cancellation and all difficulties.

## Scope boundaries
No real security tactics or enforcement powers.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 49`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Obtain corroborated fictional evidence, use the actual reporting interaction, confirm receipt and observe the readiness effect.
- Try an unverified claim, a repeated report and a busy-official fallback; specify expected feedback without revealing hidden identities.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 50 — Implement suspicious-object discovery and the Threat Capability ledger

**Recommended model:** Claude Sonnet for ownership review; Gemini 3.8 Flash High for implementation. Claude Opus only if scenario revision, evidence and persistence ownership conflict; GPT-6.2 Sol or GPT Astra for genuinely unresolved high-risk integration.

**Suggested commit message (user only; do not execute):** `feat: add fictional object discovery and threat capability ledger`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist. Read the physical discovery section of INVESTIGATION_SYSTEM_SPEC.md before editing.

## Objective
Add a physical exploration mechanic during ongoing voting. Discovering and responsibly reporting suspicious fictional objects can lead to their official confirmation and securing. The latter permanently reduces an abstract antagonist resource budget even if a fictional crisis still occurs. Preserve the NPC conversation and investigation systems completed through Prompt 39 and extended in Prompts 40–49.

## Implementation requirements
- Inspect existing observation, world markers, interaction, scenario, mission/evidence, official-reporting and persistence owners. Add one typed resource ledger owned by the scenario or a dedicated small service; do not create parallel observation or inventory systems. Stable run-scoped object IDs must be independent of mesh/pool IDs. UI only reads discovered facts.
- Use generic fictional props and a small set of authored game-only interaction anchors in accessible parts of the existing level. Hide some from immediate view without requiring real-world knowledge, searching actual security-sensitive locations, entering private voting spaces or breaking collision. Start with placeholder visual assets if needed. Validate anchors and reachable interaction space. Do not document realistic weapon concealment, weapon types, actual polling-place vulnerabilities or methods of handling dangerous items.
- Use a lifecycle such as undiscovered → noticed → reported → assessed → secured or cleared. Benign props can be assessed/cleared; no ability reduction. An official-led fictional confirmation and securing event is the only transition that reduces capability. Report status is visible, but underlying object classification is hidden until confirmed. Never require player pickup, transport, disarmament or use of dangerous props. A cleared object remains recorded, not collectible again.
- Track initial and remaining abstract resource units with stable IDs, nonnegative configurable weights and a bounded derived capability. A simple starting rule is remaining units divided by initial units; zero initial units yields zero capability and no divide-by-zero. Count only active scenario-linked confirmed secured IDs once. Use existing event deduplication and reason traces; do not mutate Readiness simply because capability changes or award the same event twice. Discovery alone is not proof of danger and not a reduction.
- Scope a deterministic fictional fixture with real resource props and benign props. Reserve independent seeded assignment for Prompt 51. Keep ledger stable across scenario revision: secured resources cannot reappear, old observations survive, and only affected unresolved leads may be superseded. Persist IDs, status, weights/variant association and revision; restore without reapplying rewards. Reset clears run state and visuals. Do not allow the director or scene rebuild to replenish secured items.
- Integrate semantic interaction, safe cancellation, official busy/defer fallback, bilingual status feedback, keyboard/touch, and ordinary NPC/queue continuity. Report/assessment may complete asynchronously within simulated game time but must not block mandatory missions. During this task only demonstrate ledger changes in fixtures and legitimate player-known status feedback; the later crisis evaluator consumes capability.

## Acceptance and verification
- Discover, report and secure a confirmed fictional item; only the secure transition changes the ledger. Duplicate inspect/report/secure events cannot reduce capability again. Benign and unconfirmed items never reduce it.
- Same Readiness, different secured resources produces different capability; same capability can coexist with different Readiness. A no-resource scenario is stable and safe.
- Check inaccessible/duplicate IDs, cancellation, busy official fallback, revision while pending, reload of pending/secured objects, reset, and hidden truth not visible in normal UI. Confirm ordinary voting and conversations still work.

## Scope boundaries
No usable weapons, combat inventory, real-world hiding locations, physical handling, actual attack planning, or final crisis selection. Threat Capability is an arcade narrative intensity parameter, not a model of real-world attacker effectiveness.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 50`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use the actual dev fixture and ordinary interaction controls to discover a generic fictional object, report it and receive official confirmation; show how to observe status and capability before/after each action.
- Test a benign object, repeat report, canceled interaction and busy-official path. Explain expected unchanged capability and safe continuation of polling.
- Reload a secured and pending item, exercise the revision fixture and reset; confirm no duplicated resource, reward or restored secured item. State explicitly that visible crisis differences arrive later.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 51 — Add replayable discovery missions, benign props and civilian utility tools

**Recommended model:** Gemini 3.8 Flash High; DeepSeek V4.1 Flash trial for bounded bilingual clue content, schema fixtures and tests; Claude Sonnet for review if mission availability becomes complex.

**Suggested commit message (user only; do not execute):** `feat: add resource discovery missions and civic utility props`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist. Reuse Prompt 50's resource ledger, investigation graphs and shared official-reporting path.

## Objective
Make physical exploration a meaningful parallel route to protecting the fictional polling unit, not a compulsory scavenger hunt. Let the player choose between gathering information, coordinating civilians and investigating suspicious-object leads while voting continues.

## Implementation requirements
- Author a small set of generic fictional prop configurations and benign lookalikes using approved non-operational game anchors. Initial tuning target: 4–6 discoverable threat-resource props in a credible-threat variant, a few benign props, and 3–4 discovery templates (incidental observation, witness clue, observer message and optional follow-up/clarification). No-threat variants may contain only benign objects. Never force every seed to contain all templates or all resources. Use isolated seeded variation; validate IDs, anchor reachability, clue compatibility, timing and bounded counts.
- Enable multiple discovery paths: notice a prop while exploring; obtain a contextual fictional clue in ordinary/mission conversation; receive a simulated in-game observer report. Reuse the existing evidence and mission graph. A witness's claim is not confirmation. Clues should be solvable without a real-world search method; avoid instructive placement, concealment, actual weapon descriptions, operational security or attack routes.
- Journal tracks noticed/reported/pending/secured/cleared only as player-known facts. Include discovered context, uncertainty and official acknowledgement. Do not reveal hidden prop counts, coordinates or threat membership. All benign-object interactions are respectful; good-faith uncertain reports are not automatically punished. Repeated false certainty or duplicate spam can consume fictional time or receive corrective feedback, not unjustified accusations.
- Easy supplies more explicit contextual hints and helpful follow-ups; Medium ordinary hints; Hard subtler evidence and more competing objectives, still accessible and solvable. No color-only clues. Maintain one clock, existing event caps, NPC schedules, alternate sources and quiet windows. Do not make clearing all items mandatory for prevention or progression; even incomplete securing has meaningful effects. No per-frame random spawns or collectible farming.
- Optionally add one benign civic utility prop if it already serves a real in-game action (e.g. a flashlight for readability in low-light scenes). Keep phone as existing mission tool; optional flashlight, first-aid assistance token or power-bank flavor may be deferred if there is no corresponding gameplay. No survival battery/health system, item-management UI, real medical instructions or usable weapons. Utility items do not change Threat Capability.
- Prepare director eligibility inputs (discovery templates, unresolved status, cooldown, availability and optional budget) for Prompt 52. Reserve scarce mission time; don't force a new event every time an object is discovered. Support revision with alternative leads; secured records persist. No future crisis or pursuit implementation in this task.

## Acceptance and verification
- Fixed seeds produce valid prop assignments, different optional clues, benign and confirmed objects; identical seed/reload does not reroll. All discovery routes can be exercised via actual authored fixtures.
- Compare full, partial and zero securing at equal Readiness; ledger differs monotonically and no score farming occurs. No-threat variant has no hidden resource reduction opportunity and is not penalized.
- Verify optional expiry/ignored leads, false reports, alternate witnesses, revision, English/Pidgin, keyboard/touch, mission time/caps and ordinary polling. Run seed validation (at least 100 where practical).

## Scope boundaries
No mandatory inventory, real-world weapons search guide, direct handling, combat or extra crisis types. Keep asset requirements modest. Do not reveal exact hidden locations in production UI.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 51`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Demonstrate one exploration-led, one witness-led and one phone-led fictional discovery using the actual controls and a documented developer-only seed. Show journal updates and how official resolution is obtained.
- Demonstrate benign and partial/expired mission outcomes, a no-threat seed, and equivalent Easy/Hard hint differences; ordinary NPC greetings and voting still work.
- Show actual seed validation and replay commands, confirm secured records survive revision/reload, and test the benign utility feature only if it was actually implemented. Record any deferred optional utility.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 52 — Implement lightweight Election Director

**Recommended model:** Claude Sonnet design review; Gemini 3.8 Flash High; Claude Opus only if orchestration conflicts remain

**Suggested commit message (user only; do not execute):** `feat: add bounded election director`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Replace isolated timers with coherent, replayable mission and incident pacing.

## Implementation requirements
- Director owns selection/cadence only; individual systems own state transitions. Integrate existing population scheduling; do not create duplicate incident schedulers.
- Inputs: clock, phase, difficulty, eligible mission graph, pressure, readiness, mood, active incidents and recent events. Use seeded selection, minimum quiet intervals, caps, cooldowns and fairness checks.
- Prioritize required mission availability and clock milestones; offer optional civic events without starving investigation. Do not advance plot on a frame-by-frame random roll.
- Respect dialogue reading allowance and pause. Guarantee attainable lead recovery within remaining fictional time or offer partial/failure outcome; avoid endless rerolls.
- No major crisis decisions yet. Add simulation harness and developer event log of eligibility/rejection reason.

- Add eligible discovery missions and pending official assessments to the same cadence budget. The director does not own the resource ledger, relocate secured items or respawn hidden props. Preserve an attainable main investigation path while optional search competes for time.

- Coordinate event cadence with Prompt 41 population budgets and witness availability; director may request eligible events but cannot evict observers, reroll attendance plans or bypass queue/return ownership.

## Acceptance and verification
- Run seeded headless simulations across all difficulties and idle/active player strategies; no deadlock, event spam or milestone starvation.
- Medium feels balanced, Easy guided, Hard more demanding; quiet periods persist.
- Test reset, reload, duplicate tick and long frames.

- Test that discovery missions coexist with civic incidents and do not starve primary investigation.

## Scope boundaries
No omniscient UI, adaptive real-world adversary behavior or giant AI planner.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 52`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Run a documented seeded session, observe event cadence, quiet windows and overlapping issue limits; show how to view the developer trace.
- Give the headless simulation command and reset/reload check; confirm essential missions remain attainable without event spam.
- Exercise a seed with concurrent discovery and civic tasks; verify event caps, quiet periods and no resource respawn.

- Show event cadence while the post-vote crowd and return admission are active; check no forced eviction.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 53 — Author and integrate investigation mission chains

**Recommended model:** DeepSeek V4.1 Flash trial for structured bilingual content/test fixtures; Claude Sonnet review; Gemini 3.8 Flash High integration

**Suggested commit message (user only; do not execute):** `feat: add replayable investigation mission chains`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Ship a small coherent investigation campaign rather than hundreds of shallow conversations.

## Implementation requirements
- Author one complete primary chain with 3–5 meaningful steps: initial concern, clue-based witness identification, branching MCQ conversation, independent corroboration, report/coordination and closure payoff. Add at least two alternate source paths and a cover-revision recovery path.
- Add 2–3 optional mission templates (e.g. confused voter, verify rumor, resolve local disagreement). Use benign environmental clues such as roles/routines or recognizable fictional props; no real-world attack details.
- Include ordinary uninformed NPCs, innocent decoys, partial witnesses, unreliable hearsay and hidden antagonists. Friendly personality does not imply trustworthy knowledge. No identity-specific UI indicator.
- Write 2–4 plausible choices per meaningful exchange, with personality-appropriate reactions and multiple acceptable paths. Avoid a universal correct moral answer. Use explicit authored text and reviewed English/Pidgin.
- Keep seed variation logically compatible; validation and test fixtures are part of content delivery. Do not inflate authored content counts to meet a quota.

- Integrate discovery leads into the authored primary/optional content where appropriate. Ensure at least one discovery path can be reached without a witness, while others use ordinary conversations or phone reports. Keep discovery optional, and never expose an operational hiding or attack method.

## Acceptance and verification
- Play primary chain with successful, partial, wrong-person and revised-scenario paths; no soft lock or contradiction.
- All ordinary NPCs remain conversational; key facts only from appropriate sources.
- Verify time pressure, competing civic incidents, alternate witness and difficulty-specific hint behavior.

- Verify a primary chain can complete with zero secured resources and that a partially completed discovery branch still benefits the later outcome.

## Scope boundaries
No runtime text generation, real-world covert intelligence tasks or mandatory exhaustive dialogue.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 53`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Provide a complete spoiler-light primary mission walkthrough using a fixed seed, actual clue text/controls and expected objective updates.
- Provide separate dev-fixture tests for partial progress, wrong-person outcome, alternate witness and revision recovery; verify ordinary conversations still work.
- Demonstrate a primary investigation with an optional discovery lead, and another run skipping it; report the different ledger states.

If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 54 — Build a lightweight motorcycle controller and vehicle state

**Recommended model:** Gemini 3.8 Flash High; Gemini 4 Hydrogen for spatial checks; GPT-6.2 Sol for difficult physics/input bugs

**Suggested commit message (user only; do not execute):** `feat: add motorcycle riding and parking foundation`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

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
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 54`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Mount, accelerate, steer, brake, park, dismount and remount the test bike using actual keyboard and touch controls.
- Test collision, stuck-bike recovery, camera and on-foot input after dismount; verify one bike remains after reset.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 55 — Expand bounded neighborhood and retrofit Act 1 motorcycle arrival

**Recommended model:** Gemini 3.8 Flash High; Gemini 4 Hydrogen for layout/geometry review

**Suggested commit message (user only; do not execute):** `feat: add neighborhood arrival and persistent bike parking`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Integrate the motorcycle naturally before it is needed for the climax.

## Implementation requirements
- Extend existing single-PU map with a short fictional start-to-PU route, parking marker, a few walkable civilian locations and a bounded arcade pursuit course. Use reusable modular assets and distant scenery; do not recreate an actual polling site.
- Planned Prompt 55 space target: expand the current polling-unit compound to three times its current usable ground area (3× area, not 3× each dimension), measured against the pre-change layout. Record baseline and resulting area in implementation evidence; neighborhood roads, parking outside the compound and decorative scenery do not count toward this target. Allocate usable space to queue circulation, voting privacy, social/waiting areas and count observation. Reposition entrances, collision boundaries, routes, interaction/discovery anchors and camera bounds coherently; preserve stable IDs and migrate affected checkpoint positions safely. Keep one polling unit and the existing actor cap unless measured performance supports a separately justified adjustment. Measure the current footprint before editing; if proportions are preserved, each horizontal dimension scales by sqrt(3), not three. Keep human/prop scale unchanged. Revalidate travel times and attainable mission windows across difficulties.
- Planned Prompt 55 retention target: 5% immediate departure, 25% temporary stay for 30–60 fictional minutes after deposit, 55% stay until count/outcome, and 15% leave temporarily and intend to return. This raises the initial stay intention from 65% to 80% and the through-count share from 40% to 55%. These are provisional seeded design weights, not guaranteed attendance or real-world statistics. Preserve safe voluntary departure, per-person deadlines, mission fallback and existing saved intentions; apply new defaults to fresh runs without rerolling resumed NPCs. Retain autonomous social/rest/observation activities so the increased stay share remains visibly active rather than idle crowd storage; companion preferences must not override individual intentions.
- New-game flow: setup → ride tutorial → park/dismount → existing Act 1 arrival/vote. Preserve existing queue and tutorial milestones; returning legacy saves can resume with a safe parked-bike migration without replaying Act 1.
- Persist parking location, ownership and vehicle state. Let player approach and remount after voting; clearly communicate accessible interactions and boundaries.
- Place mission source routines within reachable, collision-safe areas. Do not make evidence dependent on inaccessible geometry. Bound world streaming/culling and mobile draw calls.
- Abstract route course length sufficient for pursuit distance rule; use fictional non-geographic layout, not real attack routes.

- Revalidate all existing discovery interaction anchors after map changes, preserving stable IDs and checkpoint states. Do not relocate secured props or introduce inaccessible objectives.

- Add the planned companion-group extension through the existing population/roster and routine owners: plenty of solos, fairly common pairs, fewer trios and occasional fours, with seeded configurable weights and maximum group size four. Keep the existing total actor budget and fair admission; never evict observers to fit a group. Use an isolated RNG stream so grouping cannot reroll investigation or attendance plans.
- Coordinate loose arrival/walking with existing collision and entrance routing, not rigid formations or a new navigation system. Each person reserves their own queue slot and completes accreditation/private voting/deposit independently; no queue jumping, shared ballot state or second vote.
- Allow optional bounded waiting at reachable nonblocking social anchors and departure together when compatible; members can split, depart safely or return independently. Existing per-person attendance deadlines, mission-source availability and fallback win over group preferences. Partial admission, blocked routes, absent companions and interrupted waits must degrade to independent movement without deadlock.
- Keep individual casual interaction and memory. Speaking to one member may cause companions to wait briefly or continue nearby; do not lock the whole group or create group dialogue. Membership grants no knowledge, allegiance, suspicion or cover propagation. Distinguish companion IDs from evidence provenance: repeated hearsay is not independent corroboration; independent observations remain eligible.
- Persist stable member IDs and active waiting state at supported checkpoints; restore without regrouping or duplicated actors, and clear on reset. Document checkpoint limits for Prompt 62. Defer richer multi-person conversations.

## Acceptance and verification
- Complete new-game motorcycle arrival through Act 1 vote to Act 2; bike stays parked and available.
- Legacy checkpoint loads safely. Test wrong parking, reset, clipping and reachable witness locations.
- Verify the compound usable-area ratio is 3:1 with recorded baseline/result measurements; exclude decorative/off-compound expansion. Exercise entrances, queue, private voting, social anchors, discovery/witness access and count gathering without clipping or blocked routes.
- Verify fresh seeded cohorts target 5/25/55/15 and distinguish assigned intentions from realized attendance. Compare calm-run retention against the historical 10/25/40/25 baseline at the same elapsed time and population budget; explain deviations caused by capacity/deadlines rather than silently removing observers.
- Profile desktop and mobile-sized viewport; record actual device results only if available.

## Scope boundaries
No expanded city, enterable buildings, real polling maps or dynamic traffic AI.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 55`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Start a new game, ride the tutorial route, park, dismount, complete voting and confirm the same bike remains available in Act 2.
- Check a legacy checkpoint and reachable neighborhood locations; verify collision and safe parking using the implemented controls.
- Show the measured 3× usable compound area, walk the expanded queue/social/observation routes and verify mission reachability. Observe a fresh calm cohort with the higher stay target, then load an older checkpoint to confirm unchanged intentions and safe migrated positions.
- Use documented deterministic fixtures for solos, pairs, trios and fours: observe loose arrival, individual queue/voting and optional waiting/departure; show distinct IDs and no repeat ballots.
- Talk to one companion, split a group, block an entrance and fill the population cap; verify individual movement, bounded waiting, fair admission, safe departure and attainable witness fallback. Verify shared hearsay cannot farm corroboration and greeting cannot compromise cover.
- Reset and reload supported checkpoints during group arrival, waiting and separation; verify stable identities/memory, no reroll or stale waits, and keyboard/touch interaction access.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 56 — Implement polling closure, counting and fictional result record

**Recommended model:** Claude Sonnet for procedure/state design; Gemini 3.8 Flash High

**Suggested commit message (user only; do not execute):** `feat: add polling closure and count sequence`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Provide a complete polling-unit resolution while protecting ballot secrecy and continuity.

## Implementation requirements
- Extend clock/phase and existing cutoff logic. Closing transition admits no new ineligible arrivals while preserving previously eligible queued voters under the verified applicable fictional procedure. Record source/date/version for factual election rules; if uncertain, explicitly label simplified fiction and defer to officials.
- Wait for eligible voting lifecycle to finish or an authorized terminal interruption. Count is official-led; player observes tally progression, reconciles displayed aggregate figures and records result, never handles ballots or determines validity.
- Use a single authoritative aggregate tally and bounded animations; player vote choice is not exposed, logged or used for scoring. No result fabrication to force a preferred party outcome.
- Support paused count and integrity-hold state for later crisis outcomes. No final accepted record while unresolved integrity issue exists. Count cannot duplicate on reset/resume.
- Phone record distinguishes completed, pending assessment and unresolved. No collation yet.

- Connect real closure/count milestones to Prompt 41 observation routines; existing stayers and returning voted civilians may observe without rejoining voting. Reserve access for officials and eligible queued voters; use bounded gathering and release at terminal outcome.
- Integrate Prompt 55 companions with count gathering: individual eligibility and attendance intentions remain authoritative; companions may separate, observe or leave independently. Test a waiting pair spanning closure and a partially present group without blocked access or forced attendance.

- Ballot box fill (added after Prompt 42 playtest): the unique ballot box visibly fills as polling progresses, driven by the single authoritative deposited-ballot aggregate (player and NPC deposits alike), not only the player's paper. Render a bounded, roughly proportional pile (capped instanced/merged paper meshes or fill levels, shared materials); papers carry no per-ballot data or party marks. Rebuild the visual from the aggregate on reload/reset without re-animating past deposits or double-counting; keep it consistent with box custody in Prompts 58/60 (missing box shows no fill at the station) and with the count sequence draining or transferring the pile. Replace the current single-paper `PollingUnitBlockout.depositPaper` behavior rather than adding a parallel box.

## Acceptance and verification
- Queue cutoff fixture preserves eligible voters; no duplicate ballots/counting.
- Box fill level tracks the deposited aggregate through polling, survives reload/reset without duplication, and never exposes individual ballots.
- Aggregate totals reconcile in clean run; private ballot data absent from UI/debug export.
- Count pause/resume/hold test and legacy save migration; clean completion possible without crisis.

## Scope boundaries
No real result submission, detailed legal adjudication or collation.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 56`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use a pre-close fixture, advance the clock, observe existing eligible voters finish and confirm new arrivals do not incorrectly join.
- Observe a clean count and compare the aggregate record; test count hold/resume and reload without duplicate tally or private ballot disclosure.
- Observe previously voted stayers and returnees gathering at count while eligible voters and officials keep access; no second ballot.
- Watch the ballot box during polling as NPCs and the player deposit; confirm the visible pile grows with the aggregate, then reload and reset and confirm the fill matches the aggregate with no duplicate papers.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 57 — Evaluate conditional fictional crisis outcomes at the count milestone

**Recommended model:** Claude Opus for release-critical outcome design; Gemini 3.8 Flash High; GPT Astra only if unresolved cross-system risk

**Suggested commit message (user only; do not execute):** `feat: add readiness based crisis outcome evaluation`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Make preparation matter and make prevention achievable on every difficulty.

## Implementation requirements
- Freeze a controlled decision snapshot at the defined pre-count/count milestone: scenario variant/revision, difficulty, readiness, verified information acted upon, unresolved pressure and cover state. Use seeded one-time evaluation; no reroll on load.
- Define abstract outcome enum: no threat/prevented, contained, fictional box lost (recovery available), unresolved. Excellent performance must offer a guaranteed prevention path for authored credible scenarios; weak performance may trigger crisis, never automatically blame citizens.
- Use transparent configurable thresholds and reason codes for testing. Separate external fictional threat conditions from player metrics; no real-world infiltration strategy or calculation of security vulnerabilities.
- Provide preview/qualitative feedback based on player-known state only. Avoid incentivizing intentional poor play: prevention earns equal or better grade than chase; optional standalone chase practice may come later.
- Ensure one outcome per milestone and immutable resolution decision except explicit recovery transition.

- Freeze resource ledger summary (initial units, secured units, remaining capability and applicable reason codes) in the same immutable decision snapshot. Evaluate prevention/containment/loss using the existing civic-readiness decision; then use remaining capability to select a bounded authored abstract intensity tier (minimal/reduced/standard). Lower capability must never worsen intensity at otherwise identical inputs; securing all resources gives a minimal or abandoned fictional event, not a guarantee about real-world safety. Keep excellent coordination sufficient for prevention even with zero secured objects. Use no-threat and zero-resource handling without division by zero.
- Include explicit paired fixtures in which loss still occurs at the same low-readiness/seed inputs but the resource-reduced run has a lower intensity tier. No extra probability roll on load or double-count of readiness/resource events. Use abstract presentation and arcade challenge modifiers only; do not model weapon effectiveness or attacker tactics.

## Acceptance and verification
- Table-driven tests for all difficulties and high/medium/low performance; strong coordination prevents crisis, poor coordination can trigger it, no-threat scenario never spawns attack.
- Verify seed reproducibility, revision effect, reload idempotency and reason trace.
- All outcome branches remain reachable in development fixtures.

- Paired tests hold seed, difficulty, readiness, pressure and cover fixed while varying secured resources; prove monotonic intensity reduction and verify full/partial/zero cases, no-threat and revision.

## Scope boundaries
No actual snatch scene, enemy AI tactics or pursuit yet.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 57`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Run deterministic prevention, containment and loss-eligible outcome fixtures using actual developer controls or test commands; inspect outcome and reason code.
- Compare strong and weak performance across difficulty and reload the decision; verify the no-threat case and note that the crisis scene is not implemented yet.
- Run paired loss-eligible fixtures with zero and several secured objects, compare the capability and intensity reason codes, and verify prevention remains achievable without exhaustive search.

If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 58 — Add conditional ballot-box crisis and safe world-state transition

**Recommended model:** Gemini 3.8 Flash High; GPT-6.2 Sol for difficult state integration

**Suggested commit message (user only; do not execute):** `feat: add conditional fictional ballot box crisis`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Deliver a dramatic fictional set piece only on the eligible outcome branch.

## Implementation requirements
- Consume the one-time decision from Prompt 57. For prevention/containment, provide satisfying narrative feedback and continue counting. For loss, use a short authored non-graphic fictional cutscene/state transition that changes the box to missing and opens an optional recovery objective.
- Use an abstract staged event, not a simulation of real attack methods, access weaknesses, distraction tactics or routes. No weapons or combat system needed.
- Officials pause or hold count as appropriate, civilians react safely, and player receives a concise objective and option to decline/stop. Never require confrontation in a real-world sense; include clear fictional-game framing.
- Maintain unique ballot-box identity and custody state; never duplicate box or count while missing. Vehicle remains where parked; player can reach it through normal movement.
- Lock conflicting modals/mission transitions and keep world coherent. Debug trigger each outcome; no production force-spawn.

- Consume the frozen intensity tier from Prompt 57. Reflect reduced capability visibly through authored non-graphic presentation (less intense fictional disruption, calmer reactions and/or simpler arcade objective setup), rather than merely showing a score. Preserve the same custody/count/optional-pursuit guarantees. No weapons or combat mechanics. Do not spawn an item already secured earlier.

## Acceptance and verification
- Prevention and containment branches do not spawn loss or chase; count proceeds as allowed.
- Loss branch starts once, box missing, count held, player can choose pursuit or safe unresolved ending.
- Reset/reload mid-transition is consistent; no duplicate box, timer or actors.

- With the same eligible loss outcome, compare standard and reduced-intensity presentation; both may offer recovery, and the reduced version is perceptibly less demanding.

## Scope boundaries
No real-world attack choreography, weapons, violence tutorials or tactical opponent planning.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 58`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Trigger each abstract fictional crisis outcome with development fixtures; check prevention feedback, count state, unique box custody and optional recovery objective.
- Decline recovery or reset/reload mid-transition and confirm a coherent state; do not require the future pursuit controller.
- Trigger two otherwise equivalent loss fixtures with different secured-resource totals and identify visible intensity differences; verify box custody and count hold in both.

If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 59 — Build fictional motorcycle pursuit and distance-based failure

**Recommended model:** Gemini 3.8 Flash High; GPT-6.2 Sol for vehicle/state bugs; GPT Astra only for exceptional multi-system integration

**Suggested commit message (user only; do not execute):** `feat: add arcade pursuit and escape conditions`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Provide an optional, bounded action recovery mission using the existing motorcycle.

## Implementation requirements
- Use a predefined fictional arcade course and generic target vehicle following authored movement; no real pursuit/evasion tactics. Start from normal player position/bike state and make the objective readable.
- Track target lead using monotonic progress on the same authored course with consistent meter scale. Do not rely on straight-line distance at bends; validate projection and handle off-course/backtracking. Use configured escape threshold, initially 1,000 m Medium; illustrative Easy 1,200 m and Hard 800 m, subject to playtest and actual course scale.
- Add HUD distance/warning, short configurable grace window beyond threshold, course-end and explicit abandon outcomes. Failure is terminal for recovery branch, not an endless chase; no invisible teleport or arbitrary unfair timer.
- Adjust assist level, target pace and grace via shared difficulty profile. Recovery via non-violent arcade finish/checkpoint interaction; no tackling or real-world interception instructions.
- Keep mobile controls, camera, collision, route progression and return destination coherent. Use placeholder assets if necessary; avoid open-world traffic.

- Consume the frozen intensity tier only through bounded arcade challenge parameters such as assistance or forgiving grace, using the shared difficulty profile. Do not change the user-agreed initial distance thresholds solely due to securing resources. At equivalent difficulty, reduced capability must not increase challenge. No real-world weapon, pursuit or evasion model.

## Acceptance and verification
- Test successful recovery, threshold failure, grace recovery, course-end failure, abandon, collision/out-of-bounds and reload/reset.
- Verify route-distance logic with corners, loops/projection and all difficulties; course length makes configured threshold meaningful.
- Confirm no failure while paused or due to hidden-tab time jump; no duplicated target or vehicle.

- Compare standard vs reduced intensity on the same course and difficulty; demonstrate a measurable, fair benefit with unchanged threshold policy.

## Scope boundaries
No real-world pursuit techniques, combat, traffic AI or expanded city.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 59`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Start the fictional arcade course using the existing controls, test normal progress and the nonviolent recovery finish.
- Use fixtures to verify the configured lead limit, warning/grace recovery, escape, abandon and pause behavior across difficulties; include actual measured values.
- Compare the paired pursuit fixtures using the actual implemented arcade assistance/forgiveness differences; confirm lower capability does not make pursuit harder.

If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 60 — Implement recovery, return and official integrity assessment

**Recommended model:** Claude Sonnet for state review; Gemini 3.8 Flash High

**Suggested commit message (user only; do not execute):** `feat: add recovery return and integrity assessment`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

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
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 60`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Use recovered, held and lost/abandoned fixtures; follow the implemented return interaction and inspect custody and official assessment.
- Reload at a recovery/return boundary and confirm no duplicate box, score or accepted tally during hold.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 61 — Add release endings, performance report and result handoff

**Recommended model:** Gemini 3.8 Flash Medium/High; DeepSeek V4.1 Flash for bounded bilingual copy/test fixtures

**Suggested commit message (user only; do not execute):** `feat: add polling unit endings and final report`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Give the first release a complete payoff independent of later collation.

## Implementation requirements
- Map actual terminal state to endings: secure/prevented, contained, recovered and cleared, recovered but unresolved/held, lost/unresolved. Include benign no-threat variant. Use neutral names; do not blame victims or award more points for violent outcomes.
- Summarize vote participation, verified evidence and reporting, resolved incidents, readiness, civic trust, discretion and outcome. Use attributable reason codes and avoid exposing private ballot choice or undiscovered witness identities.
- Prevention grade equal to or better than equivalent recovery. Show why outcomes occurred in the fictional simulation and distinguish held result from official accepted aggregate.
- Add replay/new game with seed/difficulty options and optional seed reproduction in debug. Preserve release result handoff contract for future result transport/collation; no implementation of that next release.
- Provide clear fictional safety note: real election violence should be avoided and reported to appropriate authorities; pursuit is fictional.

- Add a resource-discovery report section showing player-known noticed, reported, confirmed secured and cleared counts, plus a plain-language explanation of actual reduced crisis intensity where applicable. Do not expose undiscovered locations or hidden identities. Give credit for partial securing without ranking recovery above prevention. Benign/no-resource runs display not applicable rather than a failure percentage.

## Acceptance and verification
- Every outcome fixture ends exactly once; no blank screen, impossible report or fake tally.
- Grade tests prevent chase reward inversion; no private vote in report/save export.
- Verify bilingual, mobile, replay and future handoff record version.

- Report derives counts from unique ledger records; mere discovery/benign items are not secured. Verify resource-related reason codes match actual outcome and no-threat is not penalized.

## Scope boundaries
No leaderboard, social sharing, account system or collation required.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 61`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Reach each terminal outcome using fixtures and inspect the ending report, aggregate result status and replay action.
- Compare prevention and recovery grades at equivalent performance; verify no hidden identities or private ballot choice in the report and handoff.
- Compare an ending after partial securing with one without securing; confirm report attribution, cleared-object counts and no hidden information leakage.

If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 62 — Harden persistence, reset and deterministic replay

**Recommended model:** Gemini 3.8 Flash High; GPT-6.2 Sol if migration difficult

**Suggested commit message (user only; do not execute):** `fix: harden release persistence and replay`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Ensure all new systems survive reload and reset without broken or contradictory state.

## Implementation requirements
- Version existing save schema; persist only necessary run state: seed, RNG streams/cursors where needed, clock, phase, NPC logical identities/availability, mission/evidence, scenario revision, cover, incidents, metrics, bike and terminal/custody state.
- Keep historical checkpoints compatible with explicit migration or safe restart explanation. Do not silently erase progress or claim exact resume if unsupported. If pursuit mid-frame save is impractical, checkpoint at documented safe boundary without rerolling outcome.
- Transactional snapshot/restore for scenario revision and crisis evaluation; idempotent domain events prevent replayed rewards. Pause time while unloaded.
- Reset all per-run subscriptions, timers, reservations, modal locks, Three.js resources and scheduler state; preserve user settings on ordinary replay as intended.
- Test corrupt/incomplete saves, invalid IDs and version mismatch with graceful recovery. No real personal data or private party-choice persistence.
- Cover Prompt 55 expanded-compound position migration and retention-default changes: old saved intentions/deadlines remain intact; migrate invalid positions to valid accessible locations without duplicate votes, lost identity or random regrouping. Fresh runs use 5/25/55/15.

- Persist stable prop IDs, assigned anchor IDs, lifecycle status, pending assessment, scenario applicability, resource ledger and frozen intensity decision. Legacy saves migrate deterministically without restoring secured props; if an exact migration cannot be reconstructed, document a safe boundary and do not invent prior accomplishments.

- Include stable post-vote intention, deposit-relative deadline, away/return state, voted status, social memory and budget reservations in applicable checkpoint/migration tests; restore without new ballot, duplicate mesh or rerolled intention.
- Include Prompt 55 companion IDs, membership, separation and active clock-based waits. Round-trip arrival, individual voting, waiting, split departure and same-ID return; test absent members, legacy saves without groups and repeated reset. Never regroup existing actors randomly, extend expired waits or duplicate queue slots on restore.

## Acceptance and verification
- Automated snapshot round-trips at mission, revision, pre-count, crisis, recovery and ending milestones.
- Run repeated resets (at least five) and compare timers/listeners/NPC counts; no leak or duplicate state.
- Reproduce seeded outcome after reload; no expired mission due solely to offline time.

- Round-trip discovered, reported, secured and cleared items plus the frozen outcome; repeated restore cannot replenish resources or rescore.

## Scope boundaries
No backend, login, cloud save or speculative distributed state.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 62`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Save and reload at representative mission, revision, crisis and ending checkpoints; specify the state that should persist.
- Run repeated resets and a corrupt/legacy save fixture using a safe test profile; show expected cleanup/migration and same-seed reproducibility.
- Save/reload a pending report and secured prop, then reset and replay the same seed; verify ledger and visual state at each step.

- Save/reload a temporarily away voted NPC and check its scheduled return, memory and identity; verify reset clears plans.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 63 — Balance difficulty, mission pacing and release performance

**Recommended model:** Claude Sonnet for review; Gemini 3.8 Flash High implementation

**Suggested commit message (user only; do not execute):** `perf: balance and optimize release simulation`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Make all modes genuinely different while preserving a stable, fair first release.

## Implementation requirements
- Use shared difficulty profile for hint specificity, reading allowance, clue availability, cooperation, incident overlap, escalation, cover consequence, recovery and vehicle assist. Do not alter factual procedure or make Hard guarantee failure.
- Target roughly 30–40 minutes for full run, adjust after measured playtests. Ensure there is always an achievable primary path or meaningful partial resolution before terminal milestones. Tune quiet windows, conversation length and lead redundancy.
- Compare same seed across Easy/Medium/Hard; no adaptive hidden difficulty in release unless explicitly approved. Optional accessibility settings remain independent of difficulty.
- Profile rendering, simulation tick, dialogue UI, vehicle course and long-run memory. Use existing caps, culling, shared materials and low-frequency systems. Document target vs measured FPS (target ~30 mobile / ~60 desktop where feasible).
- Prioritize bug fixes, clear clues and performance over extra content. No false claim of real-device testing from viewport emulation.

- Balance discovery lead frequency, time cost, benign props and intensity reduction with the same-seed difficulty comparison. Test partial securing and zero securing; prevention remains achievable on all modes without exhaustive collecting. Keep good-faith reporting fair.

- Measure calm seeded post-vote retention, dwell and return attendance alongside queue throughput and frame budget. Tune distribution and admission fairly across difficulties; do not solve performance by indiscriminate post-vote removal.
- Use Prompt 55 fresh-run 5/25/55/15 as the provisional retention baseline (80% initial stay, 55% through-count). Measure realized calm attendance against the prior baseline and assess travel times, crowd distribution and frame cost in the 3× usable compound; retain the higher-stay design intent when tuning.
- Tune companion-group frequency and bounded waits using seeded cohorts: plenty of solos, pairs more frequent than trios, fours occasional. Measure actual group sizes, queue throughput, cap deferrals, entrance congestion and frame cost on documented desktop/mobile environments. Preserve individual attendance intentions and mission availability; these are design weights, not demographic claims.

## Acceptance and verification
- Complete at least one Medium run and targeted Easy/Hard paths; compare timing, overlap, clues, consequences and prevention reachability.
- Test idle, aggressive completion, wrong source/revision and pursuit failure; verify no event starvation.
- Record actual performance environment and unresolved bottlenecks.

- Compare paired crisis/pursuit fixtures at equal readiness and difficulty; weaker resource capability must reduce intensity and not introduce a new failure path.

## Scope boundaries
No city expansion, extra crisis types or runtime LLM.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 63`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Compare equivalent seeded runs in Easy, Medium and Hard; specify observable differences, elapsed playtime, and objective completion checks.
- Provide actual profiling steps and expected caps/targets, including a sustained mobile-sized session and reset check; distinguish measured results from goals.
- Test a run prioritizing investigation, one prioritizing civic coordination and one pursuing optional discovery; verify attainable outcomes and time budget without mandatory completion of all objectives.

- Show measured cohort retention/return and cap/throughput comparisons with the same seed.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 64 — Polish assets, UI, animation, audio and accessibility

**Recommended model:** Gemini 3.8 Flash High; Gemini 4 Hydrogen for 3D layout; DeepSeek trial for localized copy

**Suggested commit message (user only; do not execute):** `polish: refine first release presentation and accessibility`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Turn the working systems into a cohesive browser game ready for external playtesting.

## Implementation requirements
- Audit character asset variation, idle/talking reactions, readable NPC gestures, motorcycle animation, camera transitions, visible count feedback and prevention payoff. Use existing asset pipeline; do not require expensive new art for every role.
- Verify all human NPCs share neutral conversational affordance; visual cues communicate availability/mood without revealing hidden allegiance. Add subtitles and readable speaker names where known.
- Improve mobile touch targets, keyboard navigation, text contrast, motion/camera comfort, pause, audio controls and localized dialogue. Ensure Hard remains accessible without giving away answers.
- Use restrained ambient sound, contextual cues and optional music; no dependence on voice generation. Track asset licenses/attribution and replace unlicensed placeholders before release.
- Polish opening ride → vote → investigation → outcome transitions. Avoid visual clutter, excessive popups and repeated greetings.

- Polish generic prop readability and accessible interaction status; avoid revealing hidden classifications or giving realistic concealment/weapon-handling guidance. Add concise bilingual secured/cleared feedback and visible reduced-crisis cues.

## Acceptance and verification
- Full flow on desktop and narrow viewport; test input conflicts and language switch.
- Verify key scenes readable with sound off and reduced motion; no missing asset errors.
- Review all endings, prevention feedback and casual dialogue quality. Record real-device/asset gaps honestly.

- Verify ordinary exploration can notice generic props without visual clutter; all prop status changes are readable with sound off and on touch.

## Scope boundaries
No new core systems or content explosion during polish.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 64`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Walk through the opening, conversations and ending screens with keyboard and touch, English/Pidgin, sound off and reduced motion where available.
- Specify concrete visual/audio/input acceptance observations and how to reproduce any missing asset or camera issue.
- Test prop interactions and their status text on desktop/mobile with sound off, and compare reduced-intensity feedback in crisis fixtures.

If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Prompt 65 — Final first-release architecture, acceptance and deployment gate

**Recommended model:** Claude Opus for final high-risk review; Gemini 3.8 Flash High for ordinary fixes; GPT-6.2 Sol then GPT Astra for genuinely difficult unresolved blockers

**Suggested commit message (user only; do not execute):** `test: complete polling unit release acceptance gate`

```text
Apply the shared execution contract at the top of this file. Never stage, commit or push changes; leave all edits in the working tree. End your final response with the full Markdown Manual Playtest guide in the mandatory template (How to start, numbered Case headings with pass criteria, numbered actions and immediate Expected results, final Pass per case, and Verification status). Do not replace it with a table or brief checklist.

## Objective
Validate the complete playable polling-unit release and establish a clean future collation handoff.

## Implementation requirements
- Read RELEASE_1_ACCEPTANCE.md. First review state ownership, clock, seed determinism, mission reachability, cover revisions, incident pacing, difficulty, vehicle, custody/count, persistence, mobile and privacy. Separate must-fix blockers from deferrable improvements.
- Execute automated tests, build, seed sweeps and manual path matrix; attach actual commands/results. Do not sign off on features only because prompt history says completed.
- Verify fresh setup/ride/park/vote, all-human conversation, safe greetings, witness identification, branching MCQ, corroboration, reporting, prevented outcome, compromised-cover recovery, conditional fictional loss, successful pursuit, escape failure and count/integrity outcomes.
- Verify no runtime model inference, real political data, secret vote exposure, hidden-role UI leakage or real-world attack guidance. Confirm fictional pursuit safety framing and appropriate asset licensing.
- Check production build/deployment instructions, static hosting base path, asset loading, debug removal, privacy and browser/device constraints. Do not deploy without user authorization. Document the existing baseline commit, working-tree diff for the release candidate and unresolved blockers; do not create a release commit.
- Ensure future handoff contains aggregate result or unresolved status, not private vote, and no requirement to rebuild the polling-unit simulation for collation.

- Audit full discovery → report → official secure → reduced capability → frozen intensity → visible crisis/pursuit difference → final report. Include benign, no-threat, partial, duplicate, expiry, revision and persistence fixtures. Confirm no realistic weapon or concealment mechanics.

- Verify F31–F35 in RELEASE_1_ACCEPTANCE.md: all four post-vote profiles, same-ID returns without repeat voting, active observer crowd, cap fairness, count gathering and reset/resume. Include deterministic tests and a full calm run with actual population traces.
- Verify F36–F38 for companion arrivals, individual voting, bounded waiting/splitting, provenance independence, cap/route edge cases and save/reset. Include observed desktop/mobile interaction and performance evidence; do not mark this planned extension complete from documentation alone.
- Verify F39 compound-area evidence and F31 increased-retention targets together: safe routes, reachable missions, active retained crowd, preserved legacy intentions/positions and measured desktop/mobile performance.

## Acceptance and verification
- Release gate passes only if all mandatory criteria in RELEASE_1_ACCEPTANCE.md are demonstrated; explicitly list untested or failed criteria.
- Run all terminal paths with deterministic fixtures; full Medium playthrough plus targeted Easy/Hard checks; repeated reset, save/resume and browser performance.
- Opus identifies no outstanding architecture blockers; use Astra independent review only if material uncertainty remains. Update docs to match actual implemented code and mark release complete only with evidence.

- Demonstrate paired loss fixtures at equal Readiness/difficulty with different secured totals, verify visible difference, and confirm prevention achievable without exhaustive discovery. Treat ledger corruption, no observable benefit, hidden truth leak and mandatory search soft locks as release blockers.

## Scope boundaries
No automatic deployment, collation, online services or speculative expansion. Stop and report if release blockers remain.

## Required manual playtest handoff
Follow the mandatory developer-facing playtest contract above. End your response with `Manual Playtest — Prompt 65`, giving exact steps and expected results for the newly implemented behavior. At minimum, cover these cases:
- Provide an end-to-end Medium playthrough checklist and reproducible fixtures for every terminal branch, including prevention, revision recovery, fictional pursuit success and escape.
- Give exact test/build/production-preview commands and the release acceptance checklist; identify unverified real-device checks and blockers rather than claiming a pass.
- Provide exact manual tests for exploration, witness/phone leads, benign clearing and paired weakened-crisis outcomes; verify no double credit across revision/reload.

- Provide a calm full-run crowd retention walkthrough and fixtures for all four intentions, same-ID return, count gathering and cap/reset checks.
If a case depends on unavailable future functionality, use an existing executable fixture or state inspection and explicitly identify what cannot yet be tested in gameplay.
```

---

# Completion gate

Use `RELEASE_1_ACCEPTANCE.md`. Prompt 65 must pass before proceeding to result transport or collation.
