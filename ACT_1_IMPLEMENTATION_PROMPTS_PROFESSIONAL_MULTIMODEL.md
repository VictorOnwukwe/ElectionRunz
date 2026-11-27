# Election Day — Act 1 Implementation Prompts
## Professional Multi-Model Workflow

## Purpose

This document contains the detailed implementation sequence for **Act 1: Arrive and Vote**.

It is intentionally more explicit than a normal task list. Each prompt defines the player-facing goal, expected technical behavior, architectural boundaries, edge cases, mobile behavior, verification requirements, and exact commit boundary.

The current project direction is not a combat-first game. The game is a **browser-based 3D Nigerian civic-action experience** where the player participates in the election, remains engaged after voting, follows the result through collation, verifies continuity, and stays until the final result is declared.

Act 1 covers only:

> **Arrive → Learn → Join Queue → Accredit → Receive Ballot → Vote → Deposit Ballot → Continue**

Do not implement later acts unless a prompt explicitly says to prepare an interface for them.

---


## Current Implementation Status

**Prompts 1–28 are already completed and committed.**

Do not rerun or rewrite Prompts 1–24 unless a regression specifically requires it.

The next implementation task is:

> **Prompt 29 — Act 1 Polish, Game Feel, and Cohesion Pass**

All new Act 1 work should proceed from the repository state produced by Prompt 24.

---

# Required Reading Before Any Prompt

Before executing any prompt in this file, read:

- `PROJECT_CONTEXT.md`
- `AGENTS.md`
- `PRD.md`
- `ELECTION_DAY_EXTENDED_GAME_VISION.md`

Then inspect the existing repository before editing. Never assume the repository still matches an earlier prompt.

---

# Model Routing Strategy

The governing priority is:

> **Effective and professional first. Cost-efficient second.**

Do not assign a weaker model to a feature merely because it is cheaper.

The cheapest model is only cheaper if it reliably completes the task without repeated retries, rework, or architectural damage.

## Primary Implementation Model

**Gemini 3.8 Flash via Antigravity**

Use for most feature implementation.

Use **Medium** reasoning for:
- straightforward feature implementation,
- UI,
- configuration,
- localization,
- simple state wiring,
- ordinary interactions,
- isolated gameplay systems.

Use **High** reasoning for:
- multi-file features,
- queue/NPC coordination,
- camera/input work,
- save/resume,
- reset/replay,
- performance,
- non-trivial Three.js behavior,
- features that must adapt to a changing repository.

Gemini should be expected to:
- inspect the current repository before editing,
- adapt to current file contents,
- continue through recoverable mismatches,
- run build/tests,
- fix issues it introduces,
- and complete the requested feature rather than stopping at the first patch conflict.

## Architecture / Review Model

**Claude Sonnet via Claude Code**

Use for:
- architecture,
- game-state design,
- cross-system planning,
- acceptance audits,
- code review,
- diagnosing difficult bugs,
- determining the smallest safe fix,
- identifying regressions and coupling.

Prefer Claude to review/diagnose before asking another model to perform a broad refactor.

## Strong Implementation Model

**GPT-6.2 Sol via Codex**

Use when:
- Gemini 3.8 Flash High fails meaningfully,
- implementation spans multiple tightly coupled systems,
- a difficult bug requires repeated test-and-revise cycles,
- repository state has diverged enough that a stronger implementation agent is justified,
- the task requires careful refactoring while preserving behavior.

Default reasoning:
- **Medium** for ordinary hard implementation,
- **High** for difficult cross-system debugging,
- **Extra High** only for genuinely stubborn problems.

OpenAI currently recommends Sol as the starting point for most serious coding and multistep work, while Luna is positioned for bounded repetitive tasks.

## Specialist / Experimental Model

**Gemini 4 Hydrogen via Antigravity**

Use selectively when the task is specifically helped by stronger spatial/3D reasoning, such as:
- 3D layout interpretation,
- spatial relationships,
- camera/scene reasoning,
- physical arrangement,
- environment composition,
- collision/layout analysis.

Do not use Hydrogen as the default general-purpose repo coder unless it proves more reliable on this codebase.

## Micro-Task Model

**GPT-6 Luna via Codex**

Use only for small, tightly bounded edits such as:
- renaming a field,
- adding a config value,
- changing one localized string,
- adding a trivial helper,
- updating documentation,
- writing a small isolated unit test,
- mechanical edits with clear expected output.

Do not assign Luna ownership of a full feature.

## Lightweight Review Model

**Claude Haiku via Claude Code**

Use for:
- copy review,
- localization review,
- documentation cleanup,
- tiny non-architectural code-reading tasks.

# Quality-First Routing Rule

Use this routing ladder:

```text
Architecture, review, diagnosis?
→ Claude Sonnet

Normal feature implementation?
→ Gemini 3.8 Flash Medium

Complex feature / multi-file / changing repo?
→ Gemini 3.8 Flash High

Gemini High fails or task needs stronger implementation?
→ GPT-6.2 Sol Medium/High

3D/spatial specialist problem?
→ Consider Gemini 4 Hydrogen

Tiny mechanical edit only?
→ GPT-6 Luna

Copy/localization review only?
→ Claude Haiku
```

Do not optimize for the lowest nominal model cost.

Optimize for:
1. correctness,
2. completion,
3. maintainability,
4. professional quality,
5. then model usage.

A model that fails three times is more expensive than a stronger model that completes the feature once.

# Global Engineering Rules

For every prompt:

1. Read the relevant files first.
2. Preserve existing working behavior.
3. Make the smallest coherent change.
4. Do not refactor unrelated systems.
5. Keep gameplay state separate from Three.js presentation objects.
6. Keep mobile support in mind.
7. Use semantic input actions rather than raw key codes inside gameplay logic.
8. Avoid adding dependencies unless clearly justified.
9. Add comments only where they improve maintainability.
10. Run the build before finishing.
11. Run relevant tests if they exist.
12. Report exactly what changed.

---

# Act 1 Target Experience

```text
Launch Game
↓
Choose Language
↓
Choose Basic Character Appearance
↓
Short Motivation Sequence
↓
Spawn Near Polling Unit
↓
Learn Movement
↓
Learn Camera
↓
Approach Polling Unit
↓
Observe Queue / Officials / Environment
↓
Join Queue
↓
Queue Advances
↓
Reach Accreditation
↓
Complete Simplified Accreditation
↓
Collect Ballot
↓
Enter Voting Area
↓
Select Fictional Party Privately
↓
Confirm Vote
↓
Deposit Ballot
↓
Receive Vote-Cast Confirmation
↓
Act 1 Complete
↓
Election Day Continues
```

---
# Prompt 1 — Audit the Existing Repository Before Act 1

**Model:** Claude Sonnet via Claude Code

**Commit message:** `docs: define act 1 implementation plan`

```text
Read, in this order:

1. PROJECT_CONTEXT.md
2. AGENTS.md
3. PRD.md
4. ELECTION_DAY_EXTENDED_GAME_VISION.md
5. this prompt file

Then inspect the full repository.

Do not implement gameplay yet.

Your job is to produce a concrete technical implementation plan for Act 1: Arrive and Vote based on the actual repository state.

PRODUCT CONTEXT
This is not primarily a combat game. Act 1 is a civic participation sequence that should teach the player how the game world works and take them through a fictionalized, simplified election-day voting flow.

The player is:
- an ordinary patriotic citizen,
- politically neutral,
- not a police officer,
- not a party operative,
- not an election official.

YOUR AUDIT MUST IDENTIFY

A. Existing reusable systems
For each reusable system, state:
- file/module name,
- what it already does,
- whether it is sufficient for Act 1,
- whether it needs extension.

Inspect especially:
- app bootstrap,
- game loop,
- input,
- camera,
- player,
- UI,
- asset loading,
- settings,
- save state,
- event system,
- state machines,
- debug tools.

B. Missing systems
Identify what Act 1 still needs, including:
- language selection,
- player appearance selection,
- act/phase state,
- tutorial state,
- queue,
- election officials,
- accreditation,
- ballot possession,
- private voting interaction,
- ballot deposit,
- Act 1 completion.

C. Architecture conflicts
Look for assumptions that would cause problems, especially:
- combat-first progression,
- player state mixed into rendering,
- hard-coded keyboard controls,
- UI directly mutating game state,
- scene objects acting as source of truth,
- lack of reset support,
- no mobile path.

D. Recommended implementation order
Give a numbered order that follows the least risky dependency chain.

E. Risks
Call out likely architectural traps, mobile concerns, save/reset concerns, duplicated state, or anything likely to block later collation acts.

DO NOT
- add gameplay,
- introduce dependencies,
- restructure the whole project,
- rewrite files simply because you prefer another style.

OUTPUT
### Repository State
### Reusable Systems
### Missing Systems
### Architecture Issues
### Recommended Act 1 Build Order
### Risks
### Recommended Next Prompt
```

---

# Prompt 2 — Add Act and Election Phase State Architecture

**Model:** Claude Sonnet via Claude Code

**Commit message:** `feat: add act and election phase state model`

```text
Read the project documentation and the repository audit from Prompt 1.

Implement the minimum reusable state architecture needed for the game to understand acts and election phases.

PRODUCT REQUIREMENT
The game will eventually progress through:
- Act 1: Arrive and Vote
- Act 2: Remain Engaged at Polling Unit
- Act 3: Stay for the Count
- Act 4: Follow the Result
- Act 5: Collation
- Act 6: Higher Collation
- Act 7: Final Declaration

Only Act 1 gameplay is being implemented now.

REQUIRED STATE MODEL
Create an explicit top-level GameAct representation:
- act1_vote
- act2_polling
- act3_count
- act4_follow
- act5_collation
- act6_higher_collation
- act7_declaration

Create explicit Act 1 phases:
- setup
- arrival
- tutorial
- queue
- accreditation
- ballot_received
- voting
- ballot_cast
- complete

REQUIRED BEHAVIOR
- one authoritative source of truth for current act,
- one authoritative source of truth for current phase,
- controlled transition methods,
- act/phase change events,
- reset to initial Act 1 state,
- development-time invalid-transition validation.

Minimum transition path:
setup → arrival → tutorial → queue → accreditation → ballot_received → voting → ballot_cast → complete

ARCHITECTURAL CONSTRAINTS
- State must not live inside UI.
- State must not depend on a Three.js mesh.
- Later acts must be addable without replacing the Act 1 API.
- Do not build a generic workflow engine.
- Do not add a state-machine library unless already used.

TESTING
Add tests for valid transitions, invalid transitions, and reset behavior.

VERIFICATION
Run typecheck/build and relevant tests.

FINAL REPORT
### Changed
### State Model
### Allowed Transitions
### Tests
### Known Limitations
```

---
# Prompt 3 — Add Language Preference and Localization Foundation

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: add english and pidgin language preference`

```text
Read PROJECT_CONTEXT.md, AGENTS.md, and the current Act 1 state architecture.

Implement the language preference foundation used by Act 1 and later game content.

SUPPORTED LANGUAGES
- English
- Nigerian Pidgin

PLAYER-FACING FLOW
Before normal Act 1 gameplay begins, the player should be able to choose English or Nigerian Pidgin. If a preference already exists locally, preload it, but the setup flow must still be able to change it.

TECHNICAL REQUIREMENTS
Create:
- typed language identifier,
- small settings service/store,
- localization lookup mechanism,
- clean API such as t("tutorial.move") instead of scattered language conditionals.

PERSISTENCE
Persist selected language locally. Handle missing, invalid, or stale values. Default safely to English.

UI
Create a minimal language selection screen that is usable with keyboard, mouse, and touch; has clear selection state; uses accessible buttons; works on narrow mobile widths; and causes no horizontal overflow.

TEST STRINGS
Add a small localization set proving the path works, such as Continue, Move, Interact, and Your vote has been cast. Use restrained, natural Pidgin.

DO NOT
- add voice acting,
- add auto-detection,
- add more languages,
- embed election logic in the localization engine.

VERIFICATION
Test first launch, language switching, page reload, invalid local storage, and narrow mobile width. Run build.

FINAL REPORT
### Changed
### Localization API
### Persistence
### Mobile Verification
### Remaining
```

---

# Prompt 4 — Add Basic Character Customization

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: add basic player character customization`

```text
Read AGENTS.md and inspect the current player/rendering setup.

Implement lightweight character customization for Act 1.

PRODUCT GOAL
Give the player enough appearance control to feel represented without turning this into a full character-creator project.

REQUIRED OPTIONS
Body preset: male, female
Skin tone: at least 4 configurable options
Hairstyle: at least 4 placeholder/configurable options
Clothing preset: at least 4 placeholder/configurable options

DATA ARCHITECTURE
Create a typed PlayerAppearanceConfig. It must be serializable, persistable, independent from gameplay stats, and independent from later combat logic.

RENDERING
If final assets do not exist, use placeholder humanoid/simple model, material/color swaps, and clearly named asset hooks. Do not invent binary assets. The character must visibly change enough to prove the pipeline.

PERSISTENCE
Save selection locally and handle stale values gracefully.

UI
Show current selections, allow cycling/choosing options, support mouse and touch, and remain usable on narrow screens.

DO NOT
- add facial sliders,
- add body sliders,
- add stats,
- add inventory,
- add cosmetic unlocks.

INTEGRATION
Selected appearance must be available to the player system and allow Act 1 setup to continue into arrival.

VERIFICATION
Test every category, reload persistence, reset, body-preset switching, and mobile layout. Run build.
```

---

# Prompt 5 — Create the Act 1 Polling Unit Blockout

**Model:** Gemini 3.8 Flash High via Antigravity

**Commit message:** `feat: add act 1 polling unit blockout`

```text
Read the project docs and current world architecture.

Create the first polling-unit blockout as a fictional Nigerian primary-school polling location. This is gameplay blockout, not final art.

ENVIRONMENT GOALS
The player should immediately understand where the polling unit is, where the queue is, where officials are, where voting happens, where the ballot box is, and where they approach from.

REQUIRED ELEMENTS
- primary school building mass,
- entrance/gate,
- perimeter or partial boundary wall,
- roadside,
- open forecourt,
- polling canopy/shaded area,
- election-official desk,
- waiting/queue lane,
- private voting area,
- ballot box area,
- a few basic environmental props,
- clear walkable space.

REQUIRED GAMEPLAY MARKERS
- player spawn,
- queue start/end,
- queue slots,
- accreditation point,
- ballot collection point,
- voting interaction point,
- ballot deposit point,
- official positions,
- civilian spawn points,
- security positions,
- future incident entry points,
- future flee points.

Markers must be data-driven and independent of arbitrary child mesh names.

COLLISION
Use only simple collision required to prevent walking through major masses while keeping every interaction point reachable.

DEBUG SUPPORT
Add development-only marker visualization that distinguishes queue, official, interaction, and player-spawn markers.

CAMERA / READABILITY
Check approach path, sightline to queue, officials, ballot box, and mobile camera usability.

DO NOT
- add combat,
- add thugs,
- add detailed election logic,
- add final art,
- add expensive decorative complexity.

VERIFICATION
Manually confirm the player can navigate the blockout and reach all markers. Check narrow viewport. Run build.
```

---
# Prompt 6 — Add the Opening Motivation Sequence

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: add act 1 opening motivation sequence`

```text
Read the extended game vision carefully before editing.

Implement the short Act 1 opening sequence.

NARRATIVE GOAL
The player should understand that they are an ordinary patriotic citizen, here to vote, care about the process, and are politically neutral. This is the beginning of a longer election-day journey.

TONE
Grounded, hopeful, civic, restrained. Avoid melodrama, partisan language, action-movie framing, or references to defeating enemies.

FLOW
1. language/customization complete
2. short opening panel appears
3. player continues
4. Act 1 moves to arrival/tutorial
5. normal third-person control begins

COPY
All copy must be localized. English and Pidgin must communicate the same meaning. Keep it brief.

TECHNICAL REQUIREMENTS
- strings in localization/config data,
- no hard-coded narrative strings in state logic,
- continue works on mouse/touch/keyboard where appropriate,
- opening does not repeat after completion unless Act 1 resets.

DO NOT
- add cinematic camera tooling,
- add voice acting,
- add real parties,
- add combat references.

VERIFICATION
Test fresh run, reset, English, Pidgin, mobile width. Run build.
```

---

# Prompt 7 — Integrate the Act 1 Tutorial State Machine

**Model:** Claude Sonnet via Claude Code

**Commit message:** `feat: add act 1 tutorial progression`

```text
Read the current input, player, camera, act-state, and UI systems.

Implement an explicit tutorial progression system for Act 1.

REQUIRED STEPS
1. movement
2. camera look
3. approach polling unit
4. basic interaction
5. join queue

Each step must have an entry condition, localized prompt, completion condition, optional hint, and clean transition. Do not advance merely because time passed.

MOVEMENT
Complete after meaningful movement distance.

CAMERA
Complete after measurable camera input.

APPROACH
Complete when player enters a defined arrival zone.

INTERACTION
Use a harmless interaction, e.g. checking polling information.

JOIN QUEUE
Complete only after queue system confirms membership.

MOBILE
Desktop and mobile inputs must satisfy the same semantic actions. Avoid key-specific instructions as the only copy.

DEBUG
Add development-only skip current step, reset tutorial, and current-step display.

FAILURE PREVENTION
Guard against double advancement, stuck state after reset, joining queue before tutorial catches up, and stale UI after skipping.

VERIFICATION
Test keyboard/mouse, touch path if available, reset, skip controls, and sequence breaks. Run build/tests.
```

---

# Prompt 8 — Build the Voter Queue System

**Model:** Claude Sonnet via Claude Code

**Commit message:** `feat: add polling unit voter queue system`

```text
Read AGENTS.md and inspect NPC, movement, world-marker, and interaction systems.

Implement the first reusable voter queue system. This is a core Act 1 system and must be deterministic enough to debug.

PLAYER-FACING BEHAVIOR
The player approaches the queue, sees Join queue, joins at the back, advances gradually with civilians, and eventually reaches the front.

DATA MODEL
The queue should have ordered slot positions, current occupants, clear front/back, player insertion, front release, and reset support. Do not encode order through scene hierarchy.

NPC BEHAVIOR
Civilians occupy assigned slots, move to the next slot when instructed, avoid large overlap, and use subtle idle variation. Simple marker-to-marker movement is enough.

PLAYER BEHAVIOR
The player should not be fully on rails, but queue order must be preserved. They cannot access accreditation before reaching the front. If they walk far away, choose one simple documented rule: remove them from queue after a threshold, or explicitly pause queue membership.

PROGRESSION
Joining updates Act phase as needed. Reaching the front enables accreditation but does not auto-complete it.

RESET
Restore NPC order, player membership, slots, front index, and movement-in-progress state.

EDGE CASES
- player joins twice,
- reset while queued,
- NPC moving during reset,
- player reaches front during another animation.

DEBUG
Show slot indices, occupant IDs, and player queue status in development.

DO NOT
- add arguments,
- add punishment systems,
- add navmesh,
- add full crowd simulation.

VERIFICATION
Test join, advance, front, leave/rejoin according to rule, reset, repeated run. Run build/tests.
```

---

# Prompt 9 — Implement the Complete Civilian Voter Lifecycle

**Model:** Gemini 3.8 Flash High via Antigravity

**Commit message:**  
`feat: add complete civilian voter lifecycle`

```text
Read:

- PROJECT_CONTEXT.md
- AGENTS.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md

Then inspect the current implementation from Prompts 1–8 before editing.

You are extending the voter queue system created in Prompt 8.

Do not assume the repository still matches an earlier turn. Read the actual current files and adapt to them.

## Product problem

Civilian NPCs must not behave like queue decorations that disappear after reaching accreditation.

Each civilian should complete a simplified voter journey:

ARRIVING
→ FINDING_QUEUE
→ QUEUED
→ MOVING_FORWARD
→ AT_ACCREDITATION
→ BEING_ACCREDITED
→ ACCREDITED
→ COLLECTING_BALLOT
→ WALKING_TO_VOTING_AREA
→ VOTING_PRIVATELY
→ WALKING_TO_BALLOT_BOX
→ CASTING_BALLOT
→ POST_VOTE
   → LEAVING_POLLING_AREA
   OR
   → STAYING_TO_OBSERVE

You may rename states to fit the existing architecture, but preserve this progression.

## Election-process abstraction

For NPCs, the intended sequence is:

1. arrive,
2. join queue,
3. move forward,
4. complete simplified accreditation,
5. receive ballot,
6. walk to private voting area,
7. spend a short believable time voting,
8. walk to ballot box,
9. deposit ballot,
10. transition to post-vote behavior.

Do not simulate real identity data.
Do not model a named real election device in detail.
Do not reveal which fictional party an NPC voted for.

## Architecture

The lifecycle must be state-driven.

There must be one authoritative civilian voter state.

Do not derive lifecycle state from:
- animation completion alone,
- mesh parenting,
- scene hierarchy,
- scattered timers.

If an NPC state machine already exists, extend it rather than creating a competing system.

Keep state separate from Three.js presentation.

## Queue integration

When a civilian reaches the front:

1. the queue system hands them into accreditation,
2. the front slot is released when appropriate,
3. remaining voters advance,
4. the civilian continues to accreditation instead of disappearing.

If Prompt 8 currently despawns/removes front voters, replace that behavior with a lifecycle transition.

## Accreditation

NPC accreditation is autonomous and lightweight:

- move to accreditation marker,
- face official if practical,
- pause for a configurable short duration,
- mark accreditation complete,
- continue to ballot collection.

Do not build the player's detailed accreditation UI here.

## Ballot collection

After accreditation:

- move to ballot official / collection marker,
- pause briefly,
- set NPC ballot possession to true,
- continue toward voting area.

A visible ballot mesh is optional.
Logical state is mandatory.

## Voting behavior

At the voting area:

- occupy the configured voting point,
- enter private-voting state,
- remain for a small randomized duration,
- exit with a completed ballot.

Use a configurable range such as roughly 2–5 seconds in the accelerated simulation.

Do not expose vote choice.

## Ballot-box behavior

After voting:

- move to ballot-box marker,
- pause briefly,
- enter casting-ballot state,
- set ballot possession to false,
- mark NPC as having voted.

Do not despawn the civilian beside the ballot box.

## Post-vote behavior

Assign one of two configurable outcomes:

### Leave
- walk toward a configured exit/departure route,
- leave the active polling area,
- only despawn or return to pool after reaching a safe off-screen departure point.

### Stay to observe
- move to a configured observation/waiting area,
- leave the voting queue permanently,
- remain alive in the world,
- use relaxed idle behavior,
- remain available for later Act 2/Act 3 systems.

Use configurable game-design defaults, for example:

leaveAfterVoting: 0.65
stayToObserve: 0.35

These are game-design values, not real-world voter statistics.

## Environment markers

If missing, add data-driven markers for:

- accreditation point,
- ballot collection point,
- voting position,
- ballot box,
- post-vote observation positions,
- exit/departure route,
- safe despawn/pooling point.

Do not rely on arbitrary mesh names.

## Movement

Use the existing simple NPC movement approach.

Do not add a navmesh solely for this feature.

The visible path should read:

queue
→ accreditation
→ ballot collection
→ voting area
→ ballot box
→ exit OR observation area.

Avoid obvious wall/desk intersections where practical.

## Timing variation

Add small configurable variation to:

- walking speed,
- accreditation duration,
- ballot collection pause,
- voting duration,
- ballot-box pause,
- leave/stay decision.

Avoid robotic synchronization, but keep throughput predictable.

## Concurrent voters

The polling process must support several civilians being at different stages simultaneously.

Example:

- one at accreditation,
- one collecting a ballot,
- one voting,
- one approaching ballot box,
- one leaving,
- while the queue continues.

Do not serialize the entire polling unit around one global voter.

## Capacity

If only one voting point or ballot-box functional point exists:

- prevent multiple NPCs from occupying the exact same spot,
- use a tiny waiting/holding mechanism if necessary.

Keep this local and lightweight.
Do not build a general reservation framework unless one already exists.

## Reset requirements

Reset must restore:

- civilian lifecycle state,
- queue membership/order,
- ballot possession,
- has-voted state,
- observation/leave assignment,
- positions,
- movement targets,
- timers,
- temporary reservations.

After reset, no NPC should remain:
- accredited,
- already voted,
- duplicated,
- invisible,
- stuck at booth,
- stuck at ballot box.

## Debug support

In development, make it possible to inspect:

- NPC id,
- current voter state,
- current movement target,
- ballot possession,
- has-voted flag,
- post-vote choice.

Extend existing debug labels if available.

## Performance

Avoid:

- per-NPC production DOM,
- unnecessary per-frame allocations,
- expensive pathfinding,
- repeated full-world scans.

This system should be simple enough to scale to the current polling-unit population.

## Edge cases

Explicitly verify:

1. civilian reaches front,
2. queue advances behind them,
3. accreditation completes,
4. ballot is collected,
5. civilian reaches voting area,
6. civilian exits voting area,
7. ballot is cast,
8. civilian leaves correctly,
9. civilian stays to observe correctly,
10. multiple civilians occupy different stages concurrently,
11. reset during accreditation,
12. reset during voting,
13. reset while walking to ballot box,
14. reset after observation assignment,
15. no civilian votes twice,
16. no civilian permanently blocks the queue front.

## Acceptance criteria

This feature is complete only when:

- civilians no longer disappear after reaching the front,
- civilians continue visibly beyond accreditation,
- civilians autonomously complete the simplified voting journey,
- the queue keeps processing new voters,
- multiple civilians can be at different stages simultaneously,
- ballots are deposited,
- post-vote civilians either leave through a believable route or remain in an observation area,
- nobody disappears beside accreditation or ballot box,
- observing civilians remain available in-world,
- reset is reliable,
- production build succeeds,
- no obvious console errors are introduced.

## Do not implement

Do not implement:

- player accreditation UI,
- player ballot UI,
- NPC party choices,
- counting,
- result recording,
- misinformation,
- thugs,
- combat,
- Act 2 incidents,
- navmesh/pathfinding framework,
- final art.

This prompt is only about completing the civilian voter lifecycle.

## Verification

Before finishing:

1. run the game,
2. observe several NPCs from queue through post-vote,
3. verify at least one leaving voter,
4. verify at least one observing voter,
5. reset while NPCs are in different lifecycle stages,
6. replay,
7. run relevant tests,
8. run production build,
9. fix errors introduced by this implementation.

Do not stop simply because a file/import differs from an earlier prompt.

If the repository differs from your assumptions:
- inspect the current file,
- adapt,
- continue.

Only stop for a genuine blocker that cannot be resolved safely from the repository and project docs.

## Final response

### Changed
### Civilian Lifecycle
### Queue Integration
### Post-Vote Behavior
### Verification
### Remaining
```

# Prompt 10 — Add Election Officials and Polling Desk Behavior

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: add election officials and polling desk`

```text
Read the existing NPC and interaction systems.

Implement two officials: Accreditation Official and Ballot Official.

Use placeholder humanoids or existing compatible models. Do not block on final art.

BEHAVIOR
Officials remain near assigned markers, face relevant interaction areas, use subtle idle/work behavior if available, and expose interactions only when the player is eligible.

ELIGIBILITY
Accreditation official: inactive before front of queue, active at front when phase allows, inactive after accreditation.
Ballot official: inactive before accreditation, active after success, inactive after ballot received.

PROMPTS
Use localized data such as Proceed for accreditation and Collect ballot, with concise natural Pidgin equivalents.

ARCHITECTURE
Officials must not directly mutate Act state. Interactions call a service/controller. Eligibility derives from authoritative state. Reset-safe.

DO NOT
- add branching dialogue,
- add voice,
- add facial animation,
- add real election branding.

VERIFICATION
Test every eligibility state before/after progression. Run build.
```

---

# Prompt 11 — Implement Simplified Accreditation

**Model:** Claude Sonnet via Claude Code

**Commit message:** `feat: implement simplified voter accreditation flow`

```text
Read queue, official, interaction, UI, and Act state systems.

Implement a fictional simplified accreditation sequence.

PRODUCT INTENT
Teach that verification occurs before ballot receipt. Do not reproduce a real device in technical detail.

PRECONDITIONS
Player joined queue, reached front, is not already accredited, and Act phase is correct.

FLOW
1. reach front
2. official becomes interactable
3. activate interaction
4. pause/reduce normal movement as needed
5. short accreditation UI
6. brief verification progress
7. success
8. UI closes
9. control returns
10. accreditation state stored
11. ballot official becomes eligible

STATE
Use explicit accreditation state such as not_started, in_progress, success. Debug failure may exist but normal flow succeeds.

EDGE CASES
Repeated presses, reset during accreditation, phase mismatch, already accredited.

DO NOT
- build a complex minigame,
- reproduce a named device,
- store mock sensitive voter data.

DEBUG
Force success, force failure, reset accreditation.

VERIFICATION
Test preconditions, duplicate prevention, reset, ballot eligibility, mobile interaction. Run build/tests.
```

---

# Prompt 12 — Implement Ballot Receipt

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: add ballot receipt interaction`

```text
Read accreditation, officials, interaction, state, and UI systems.

Implement ballot receipt.

PRECONDITIONS
Accreditation complete, no existing ballot, vote not already cast, correct Act phase.

FLOW
1. ballot official becomes interactable
2. prompt appears
3. player interacts
4. short handoff feedback
5. ballot possession becomes true
6. Act phase becomes ballot_received
7. voting area becomes next objective

STATE
Represent ballot possession explicitly. Do not infer it from UI visibility, mesh parenting, or animation.

VISUAL
If practical, attach a paper placeholder to hand or show a subtle UI indicator. If no socket exists, use UI only.

BALLOT DATA
Use fictional parties in config. Do not expose selection yet.

EDGE CASES
Repeated interaction, reset, pre-accreditation access, voting without ballot.

VERIFICATION
Test queue → accreditation → ballot receipt. Run build.
```

---
# Prompt 13 — Create the Fictional Ballot UI

**Model:** Claude Sonnet via Claude Code

**Commit message:** `feat: add fictional ballot selection interface`

```text
Read political neutrality requirements before editing.

Implement the fictional ballot selection interface.

PRODUCT GOAL
The player makes a private choice without the game endorsing, ranking, or emotionally favoring any fictional party.

BALLOT DATA
Create 3–5 fictional parties with fictional name, symbol, color, and optional candidate/party label. Do not copy real Nigerian branding.

NEUTRAL PRESENTATION
All options must have equal visual weight and interaction behavior. No recommendation state, no favorable ordering cue, no gameplay advantage.

UI FLOW
1. opens only in voting interaction
2. player selects one option
3. selected state is visible
4. player confirms
5. choice locks for current run
6. UI closes after confirmation or explicit pre-confirmation cancel

PRIVACY
Selected fictional party must not appear in general HUD, affect later political messaging, be exposed to NPCs, be logged unnecessarily, or persist longer than required.

INPUT / ACCESSIBILITY
Support keyboard, mouse, touch; mobile-sized buttons; visible focus; clear selected state; not color-only.

DO NOT
- use real parties,
- add campaign messaging,
- add party rewards,
- persist vote preference in analytics-like state.

VERIFICATION
Test each option, cancel, confirmation lock, mobile layout, keyboard focus. Run build.
```

---

# Prompt 14 — Add Voting Booth / Privacy Interaction

**Model:** Gemini 3.8 Flash High via Antigravity

**Commit message:** `feat: add private voting interaction flow`

```text
Read player controller, camera, interaction, ballot UI, and Act state systems.

Implement the private voting interaction.

PRECONDITIONS
Player possesses ballot, has not completed ballot selection, Act phase allows voting, and player is within interaction range.

FLOW
1. approach voting point
2. prompt appears
3. activate interaction
4. third-person movement temporarily suspends
5. camera transitions into privacy-focused framing
6. ballot UI opens
7. select and confirm
8. completed-ballot state becomes true
9. ballot UI closes
10. camera returns smoothly
11. movement resumes
12. player still possesses completed ballot
13. ballot box becomes next objective

STATE SEPARATION
Keep distinct: has physical ballot, has selected vote, has deposited ballot. Do not collapse to one boolean.

PRIVACY
After completion, selected party does not appear in HUD and causes no nearby NPC reaction.

EDGE CASES
Cancel before confirmation, repeated interaction, reset while in voting mode, orientation change, tab blur/focus.

DO NOT
- build a cinematic system,
- expose vote choice.

VERIFICATION
Test complete sequence on desktop and narrow viewport. Run build.
```

---

# Prompt 15 — Add Ballot Box Deposit

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: add ballot box deposit interaction`

```text
Read ballot, interaction, Act state, and player state systems.

Implement ballot deposit.

PRECONDITIONS
Player possesses ballot, ballot selection is complete, vote not already cast, player is near ballot box, and phase allows deposit.

FLOW
1. approach ballot box
2. localized prompt
3. interact
4. short deposit animation/feedback
5. ballot possession false
6. vote-cast true
7. Act phase ballot_cast
8. confirmation appears

CONFIRMATION
English: Your vote has been cast.
Pidgin: natural equivalent.

FEEDBACK
Short animation, sound, or subtle UI. Restrained.

EDGE CASES
Prevent duplicate deposit, early deposit, no-ballot deposit, and state mismatch after reset.

RESET
Restore ballot box, ballot state, vote-cast state, and interaction availability.

DO NOT
- end entire game,
- trigger Act 2 incidents,
- reveal selected party.

VERIFICATION
Test all invalid and valid paths. Run build.
```

---
# Prompt 16 — Add “Stay Engaged” Transition After Voting

**Model:** Claude Sonnet via Claude Code

**Commit message:** `feat: transition from voting into continued civic engagement`

```text
Read ELECTION_DAY_EXTENDED_GAME_VISION.md carefully.

Implement the end of Act 1.

PRODUCT PURPOSE
The player understands that voting is complete, Act 1 is complete, the fictional election-day experience continues, and they can remain engaged without the game implying unlawful interference.

FLOW
1. vote-cast confirmation finishes
2. Act 1 phase moves to complete
3. short completion messaging appears
4. player remains in the world
5. future Act 2 handoff point becomes available

SUGGESTED MESSAGE
Your vote is cast. Election Day continues.
Stay informed. Observe the process.

BOUNDARIES
Do not imply confrontation with security, interference with officials, that every voter must physically follow materials, or that voting is meaningless unless they remain.

TECHNICAL REQUIREMENTS
Act completion event fires once; UI dismisses cleanly; player control remains; later systems can detect Act 1 completion.

DO NOT
- implement Act 2 incidents,
- trigger combat,
- start counting.

VERIFICATION
Test normal completion, reset, repeated deposit prevention, and both language variants. Run build.
```

---


# Prompt 17 — Add Autonomous Polling-Unit Population and Social Activity

**Model:** Gemini 3.8 Flash High via Antigravity

**Commit message:**  
`feat: add autonomous polling unit population simulation`

```text
Read:

- PROJECT_CONTEXT.md
- AGENTS.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md

Then inspect the current repository, especially the systems implemented through Prompts 8, 9, and 16.

Do not assume the current code still matches an earlier version.

## Problem to solve

The polling unit currently behaves too much like a player-triggered scene.

Observed problems include:

- NPC voting activity does not begin naturally until the player joins the queue,
- the player tends to become the last voter,
- new voters do not naturally arrive behind the player,
- NPC population does not continuously change,
- post-vote civilians do not create believable social activity,
- the polling unit feels like it is waiting for the player rather than operating independently.

This is not the intended experience.

The polling unit must feel like an active civic environment that continues functioning whether or not the player participates.

The player is one participant in an already-running election process.

## Core design principle

The simulation must be **player-independent**.

NPC arrival, queue progression, voting, post-vote decisions, observation, loitering, and departure must continue without requiring:

- the player to join the queue,
- the player to approach the polling unit,
- the player to trigger a tutorial step,
- or the player to interact with officials.

The player can enter this ongoing process at any point.

## Desired world behavior

At any given time, the polling unit may contain a mix of:

- civilians approaching the polling unit,
- civilians joining the queue,
- civilians already queued,
- civilians being accredited,
- civilians collecting ballots,
- civilians voting,
- civilians depositing ballots,
- civilians leaving,
- civilians staying to observe,
- civilians standing alone,
- civilians sitting/standing around the outer polling area,
- small social groups chatting,
- a few people waiting outside the core polling area.

The exact composition should change over time.

Do not make every civilian behave identically.

## Introduce an Ambient Population Director

Create a small, explicit system responsible for maintaining believable civilian flow.

Suggested responsibility:

`PollingPopulationDirector`

or an equivalent name that fits the current architecture.

Its job is to coordinate:

- incoming voter arrivals,
- active population targets,
- queue replenishment,
- post-vote population distribution,
- ambient non-queue civilians,
- simple social grouping,
- population caps,
- cleanup/pooling.

It must NOT contain the detailed logic for every NPC state.

Individual NPCs should still use the voter lifecycle/state machine implemented earlier.

The director manages population flow; NPC state machines manage individual behavior.

## NPC arrival system

New voters should arrive independently of the player.

Implement configurable arrival behavior.

Suggested configuration:

- initial voter population,
- minimum active voter population,
- maximum active voter population,
- arrival interval range,
- arrival burst probability,
- maximum queue size,
- maximum total civilian count.

Example only:

```ts
initialVoters: 8
minActiveVoters: 6
maxActiveVoters: 20
arrivalIntervalSeconds: [4, 10]
maxQueueSize: 12
maxTotalCivilians: 28
```

Do not copy these values blindly if the current scene scale requires different numbers.

Keep them in polling-unit/game configuration.

## Arrival behavior

New voters should:

1. spawn or become active at configured off-screen / edge-of-world arrival points,
2. walk toward the polling unit,
3. choose the queue as their normal destination,
4. join at the current back of the queue,
5. participate in the full voter lifecycle.

NPCs should be able to arrive:

- before the player joins,
- while the player is queued,
- after the player has voted.

This means the player must no longer always be the final voter.

## Queue integration

The queue must remain open to new NPC arrivals while the player is inside it.

If the player is already in the queue:

- new voters should join behind the current final occupant,
- not insert ahead of the player,
- not wait for the player to leave.

If the player is at the back and a new voter arrives later:

- that voter should occupy a position behind the player,
- the queue should extend or reuse available queue slots as designed.

If the current queue implementation uses a fixed-size slot list, adapt it so new voters can join up to the configured queue capacity.

Do not break the player's queue membership.

## Simulation start

NPC election activity must begin when the polling-unit scene becomes active.

It must NOT wait for:
- player queue join,
- player interaction,
- tutorial completion.

If tutorial progression currently gates NPC voting, remove that dependency.

The tutorial should observe the world; it should not control whether the world functions.

## Initial world population

When the polling unit loads, do not spawn every NPC into the queue.

Create a believable initial distribution.

For example, the initial population may include:

- several people already queued,
- one voter already at accreditation,
- one voter between accreditation and voting,
- one or two post-vote observers,
- one small social group outside the main queue,
- one or two ambient individuals.

The precise numbers should be configurable and scaled to performance.

This makes the scene feel active immediately.

## Ambient civilian categories

Not every civilian visible at the polling unit needs to be actively voting at that exact moment.

Support lightweight ambient roles such as:

### Incoming Voter
Walking toward the queue.

### Active Voter
Currently somewhere in the voter lifecycle.

### Post-Vote Observer
Has voted and remains near the observation area.

### Loitering / Waiting Civilian
Stays near the outer polling environment without joining the queue immediately.

### Social Civilian
Participates in a small conversational group.

These may be represented as states, roles, or behavior modes depending on the existing NPC architecture.

Do not create a second conflicting state machine if one can be extended cleanly.

## Social grouping

Add lightweight small-group behavior.

Some civilians should occasionally form groups of:

- 2 people,
- 3 people,
- occasionally 4 people.

Groups can exist:
- outside the polling-unit core,
- near shade,
- near perimeter wall,
- near waiting/observation area.

They should:

- stand with reasonable spacing,
- face roughly toward one another where practical,
- use idle/chatter-ready behavior,
- remain for a randomized duration,
- eventually dissolve naturally.

When a group dissolves, members may:

- leave,
- continue observing,
- join the queue if they have not yet voted,
- move to another ambient position.

Keep this behavior simple.

Do not build a full social-AI simulation.

## Solo civilians

Some civilians should remain alone.

Possible behaviors:

- standing under shade,
- checking phone,
- observing queue,
- waiting quietly,
- standing near perimeter,
- sitting if a suitable placeholder seat exists.

Do not make every idle civilian form a group.

## Inside vs outside activity

Use explicit configured zones or markers for:

### Core polling area
Where voting operations happen.

### Observation/waiting area
Where post-vote observers can remain.

### Outer polling area
Where civilians may loiter or socialize without blocking voting.

### Arrival/exit area
Used for NPC entry and departure.

NPC distribution should make these areas visually distinct.

Avoid crowding all civilians around the ballot box or accreditation table.

## Post-vote distribution

The earlier voter lifecycle already supports:

- leave,
- stay to observe.

Extend this into a richer but still simple distribution.

For civilians who stay after voting, configure possible behaviors such as:

- remain as observer,
- move to a small social group,
- stand alone,
- move to outer waiting area.

Example weighted distribution for post-vote civilians:

```text
leave: 0.55
observe: 0.20
socialize: 0.15
stand_alone: 0.10
```

These are game-design values only.

Keep them configurable.

Do not claim they represent real Nigerian voter statistics.

## Pre-vote ambient civilians

Optionally allow a small percentage of newly arrived civilians to:

- pause outside,
- chat briefly,
- then join the queue.

This should create a more natural entrance flow.

Do not let too many NPCs delay indefinitely.

Eventually, an intending voter should join the queue unless assigned a non-voter ambient role.

## Election throughput

The polling operation should continue independently.

Ensure:

- voters keep reaching accreditation,
- voters keep receiving ballots,
- voters keep voting,
- voters keep depositing ballots,
- queue vacancies are filled over time,
- arrivals continue according to configured limits.

The world should not freeze because the player is standing still.

## Player relationship to simulation

The player must not be treated as the simulation's clock or trigger.

The player can:

- join an existing queue,
- have NPCs arrive behind them,
- watch several NPCs vote without participating,
- leave the queue and see polling continue,
- finish voting and watch additional voters continue afterward.

This is a critical acceptance requirement.

## Population cap and performance

The system must remain suitable for browser/mobile targets.

Use configurable caps.

Avoid:

- unlimited spawning,
- expensive global searches every frame,
- per-NPC heavy decision trees,
- creating/destroying geometry repeatedly.

Prefer:

- object pooling where existing architecture supports it,
- event-driven state changes,
- low-frequency director updates,
- capped social groups,
- reused NPC models/materials.

The population director does not need to update every frame.

A lower-frequency simulation tick is acceptable.

## Despawning / recycling

NPCs who leave should:

1. walk to a configured departure point,
2. move out of the player's useful view,
3. then despawn or return to a pool.

Never pop out visibly beside:
- queue,
- officials,
- voting booth,
- ballot box,
- observation area.

If NPC pooling exists, reuse it.

If not, implement the smallest clean lifecycle cleanup necessary.

## Spawn safety

Do not spawn civilians:

- directly in front of the player,
- inside walls,
- on top of another civilian,
- inside voting booth,
- inside officials' desks.

Use configured arrival markers.

If multiple arrival markers exist, choose among them with light variation.

## Time-based variation

Prepare the population director so its configuration can eventually change by election time/phase.

For Act 1, a simple static profile is sufficient.

However, avoid hard-coding arrival rate directly into the NPC class.

Later acts may reduce or stop new arrivals after polls close.

## Debug controls

Add development-only visibility for:

- current total civilians,
- queued voters,
- active voters,
- post-vote observers,
- social groups,
- arrivals waiting/spawning,
- configured population cap.

If practical, add a debug toggle to:

- pause/resume population director,
- force one new arrival,
- clear ambient civilians.

Do not build a large debug dashboard.

## Reset behavior

Act 1 reset must restore the population simulation cleanly.

Reset should:

- cancel pending arrival timers,
- remove/recycle dynamically spawned civilians,
- rebuild the intended initial population,
- clear social groups,
- clear occupancy/reservations,
- restore queue state,
- restart autonomous population flow.

No duplicates should accumulate after repeated resets.

## Edge cases

Explicitly test:

1. player never joins queue for several minutes,
2. NPCs continue arriving and voting,
3. player joins after several NPCs have already voted,
4. NPC arrives behind player while player is queued,
5. multiple NPCs arrive over time,
6. player leaves queue and NPC flow continues,
7. player completes voting and more NPCs continue afterward,
8. some voters leave after voting,
9. some voters stay to observe,
10. some stayers join social groups,
11. some civilians remain alone,
12. small groups form and dissolve,
13. population does not exceed configured cap,
14. queue does not exceed its configured capacity,
15. reset removes dynamic population cleanly,
16. repeated resets do not duplicate timers or NPCs,
17. NPCs do not visibly pop in/out near the player.

## Acceptance criteria

The prompt is complete only when all of the following are true:

- the polling unit visibly operates before player queue participation,
- NPC voting no longer depends on the player joining,
- new voters naturally arrive over time,
- new voters can join behind the player,
- the player is not always the last voter,
- polling continues after the player votes,
- civilians exist in multiple meaningful roles at once,
- post-vote civilians do not all behave identically,
- some civilians leave,
- some remain as observers,
- some gather in small groups,
- some remain alone,
- the outer polling area feels inhabited,
- the core polling area remains readable and functional,
- population remains within performance caps,
- reset/replay remains reliable,
- production build succeeds,
- no obvious console errors are introduced.

## Do not implement

Do not implement:

- detailed dialogue content,
- the full chatter system from the next prompt,
- misinformation,
- combat,
- thugs,
- crowd panic,
- counting,
- poll closing,
- result recording,
- advanced navigation,
- schedules for an entire city,
- relationship simulation,
- personality AI.

This prompt is specifically about autonomous population flow and lightweight natural social distribution.

## Verification procedure

Before finishing:

1. start the game and do not touch the queue,
2. observe the polling unit for long enough to confirm autonomous voting,
3. verify new arrivals appear,
4. join the queue midway through ongoing activity,
5. verify at least one NPC joins behind the player,
6. complete the player's voting flow,
7. verify NPC voting continues afterward,
8. inspect post-vote observation/leave/social/solo behaviors,
9. perform at least three resets,
10. verify no population/timer duplication,
11. run relevant tests,
12. run production build,
13. fix regressions introduced by this work.

If the current repository differs from the assumptions in this prompt:

- inspect the actual implementation,
- adapt the change to the current code,
- continue.

Do not stop at a recoverable mismatch.

Only stop if there is a genuine blocker that cannot safely be resolved from the repository and project documentation.

## Final response format

### Changed
List important modules/files changed.

### Autonomous Population
Explain how NPC arrivals and activity now continue independently of the player.

### Queue Integration
Explain how new voters join before/behind/after the player.

### Social Distribution
Explain observer, leave, group, and solo behaviors.

### Performance
State caps/update strategy/pooling behavior.

### Verification
List manual flows, tests, and build performed.

### Remaining
State what is deliberately deferred to later prompts.
```

# Prompt 18 — Fix NPC Collision, Queue Ordering, and Arrival Timing

**Model:** Gemini 3.8 Flash High via Antigravity

**Commit message:**  
`fix: improve npc collision queue order and arrival pacing`

```text
Read:

- PROJECT_CONTEXT.md
- AGENTS.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md
- the current Act 1 prompt file

Then inspect the current implementation of:

- NPC movement,
- queue logic,
- polling-unit markers,
- autonomous population spawning,
- player collision,
- wall/building collision.

Do not assume the current files match an earlier prompt.

## Problem to solve

The autonomous polling-unit population is now conceptually active, but movement and queue discipline are incorrect.

Observed issues:

- NPCs pass through the player.
- NPCs pass through walls.
- NPCs ignore proper entrances and cut through geometry.
- NPCs joining the queue pass through the player instead of respecting their position.
- Incoming NPCs do not reliably stand behind the player when the player is already queued.
- NPC arrivals occur too quickly, making the polling unit feel artificially rushed.

These issues break immersion and undermine the queue simulation.

Your task is to fix these behaviors without introducing a large navigation or physics rewrite.

## Primary goals

Implement:

1. reliable NPC-vs-world collision,
2. reliable NPC-vs-player spacing,
3. reliable NPC-vs-NPC spacing where needed,
4. correct queue ordering,
5. entrance-aware routing,
6. slower, more natural arrival timing,
7. safe movement transitions through the voting lifecycle.

## 1. NPC collision with world geometry

NPCs must no longer pass through:

- walls,
- school building masses,
- boundary structures,
- desks,
- large fixed obstacles.

Use the simplest reliable method compatible with the current architecture.

Prefer:

- existing collider volumes,
- simple AABB/capsule collision,
- existing collision helpers,
- lightweight obstacle checks,
- explicit waypoint routing.

Do NOT add a heavy navigation framework unless it is genuinely required.

### Required behavior

If an NPC's intended movement intersects blocked world geometry:

- prevent penetration,
- stop, slide, or reroute using valid waypoints,
- maintain deterministic behavior that can be debugged.

## 2. Entrance-aware routing

NPCs should use actual entrances and gates.

They must not cut directly through:

- perimeter walls,
- building walls,
- closed geometry.

Use explicit routing markers.

Add or reuse markers such as:

- arrivalOutside,
- gateEntry,
- pollingAreaEntry,
- queueApproach,
- queueBack.

A typical incoming route should be:

spawn
→ gate
→ polling-area entry
→ queue approach
→ queue back

If multiple valid entrances exist, selecting among them is acceptable.

Do not use direct straight-line movement if a wall blocks the route.

## 3. NPC spacing with player

NPCs should not pass through the player.

Implement lightweight personal-space handling.

Requirements:

- maintain a minimum separation radius,
- slow or stop when the player blocks the path,
- avoid jittering through the player,
- resume movement when space opens.

The player should behave like a physical queue occupant.

Do not allow NPCs to push the player using physics impulses.

If advanced avoidance is unnecessary, a stop-and-wait rule is acceptable.

## 4. NPC spacing with other NPCs

NPCs should avoid obvious overlap.

Use simple local separation.

Requirements:

- avoid identical positions,
- avoid passing through each other at queue entry,
- maintain believable walking spacing,
- avoid several NPCs stacking at the same waypoint.

Do not build advanced crowd steering.

## 5. Queue ordering must be authoritative

The queue must behave like a true ordered line.

If the player is already queued, newly arriving NPCs must join behind the current last occupant.

Example:

front
NPC A
NPC B
Player
NPC C
NPC D
back

NPC C and NPC D must not:

- walk through the player,
- insert ahead of the player,
- skip occupied slots,
- occupy the same slot.

### Queue rules

Each queue slot should have at most one occupant.

Track:

- occupant identity,
- ordered index,
- target slot,
- current slot,
- slot reservation status.

When a new NPC joins:

1. determine the current queue tail,
2. reserve the next valid slot,
3. move toward that slot,
4. stop behind the previous occupant,
5. advance only when the next slot becomes free.

The player must count as a normal queue occupant.

## 6. Queue slot reservation

If reservation logic does not already exist, add a lightweight mechanism.

Each queue slot should be:

- free,
- reserved,
- occupied.

Do not allow two NPCs to target the same slot.

When a voter leaves the front:

- release their slot,
- shift queue occupants forward,
- update reservations cleanly.

Avoid race conditions where several new arrivals choose the same back slot.

## 7. Player movement inside the queue

If the player is queued:

- their queue position remains reserved,
- incoming NPCs must respect that position,
- NPCs behind should wait if the player delays moving forward.

If the player's current queue rules remove membership after walking far away:

- release the player's slot,
- allow following NPCs to advance.

Do not allow NPCs to pass through the player simply because the player is slow.

## 8. Route transitions across voting stages

Apply the same route/collision rules to:

- queue → accreditation,
- accreditation → ballot official,
- ballot official → voting area,
- voting area → ballot box,
- ballot box → observation area,
- ballot box → departure route.

NPCs must use valid paths and entrances.

Do not allow stage-to-stage straight lines through walls or obstacles.

Use waypoint chains where needed.

## 9. Arrival timing is too fast

Slow the autonomous population flow.

The polling unit should feel active but not flooded.

Use configurable timing.

Recommended starting values:

arrival interval:
- minimum: 12 seconds
- maximum: 28 seconds

Allow occasional longer pauses such as:
- 25–45 seconds

Do not spawn a new voter every few seconds continuously.

## 10. Queue-aware arrival throttling

The population director should consider:

- current queue length,
- total civilians,
- active voters,
- population cap.

If the queue is already long:

- increase the next arrival delay.

If queue capacity is reached:

- pause new voter arrivals until space becomes available,
- unless a deliberate outer waiting behavior already exists.

Do not continuously spawn blocked voters at the edge of the scene.

## 11. Natural arrival patterns

Avoid perfectly regular timing.

Desired behavior:

- one voter arrives,
- short pause,
- another arrives,
- longer pause,
- occasionally two arrive relatively close together,
- another longer gap.

Do not make arrivals feel clockwork.

## 12. Initial population

Keep the initial scene active without overcrowding it.

A reasonable starting distribution:

- several voters already queued,
- one at accreditation,
- one farther through the voting lifecycle,
- a few observers/ambient civilians,
- then a slower incoming flow.

Do not compensate for slow arrivals with an excessive initial crowd.

## 13. Collision performance

Keep this suitable for mobile browser targets.

Prefer:

- simple collider shapes,
- local distance checks,
- low-frequency route correction,
- shared obstacle data,
- queue-specific logic.

Avoid:

- full navmesh generation,
- per-NPC full-scene raycasts every frame,
- continuous dynamic physics impulses.

## 14. Debug tooling

Add development-only visibility for:

- NPC collider radius,
- player collider radius,
- queue slot positions,
- slot reservation state,
- NPC current route waypoint,
- queue index,
- arrival timer.

If practical, support toggles for:

- show colliders,
- show queue slots,
- show waypoint routes.

Keep debug rendering development-only.

## 15. Edge cases to test

Explicitly verify:

1. player stands in queue and a new NPC joins behind,
2. two NPCs arrive close together,
3. NPC reaches an occupied queue slot and waits,
4. player delays advancing,
5. NPCs do not walk through player,
6. NPCs do not stack on each other,
7. NPCs use gate instead of wall,
8. NPCs move from accreditation to voting area without geometry clipping,
9. NPCs leave through a valid exit,
10. arrival slows when queue becomes long,
11. arrival resumes when queue shrinks,
12. reset clears reservations,
13. repeated resets do not duplicate colliders or timers,
14. mobile performance remains acceptable.

## Acceptance criteria

This task is complete only when:

- NPCs no longer visibly walk through the player,
- NPCs no longer visibly walk through walls,
- incoming NPCs use configured entrances/routes,
- queue ordering is preserved,
- new NPCs join behind the player when appropriate,
- queue slots are not shared,
- NPCs wait instead of clipping through blocked queue positions,
- arrival flow is noticeably slower and more natural,
- arrival timing varies,
- long queues reduce arrival rate,
- voter lifecycle still works,
- reset works,
- production build succeeds,
- no obvious console errors are introduced.

## Do not implement

Do not add:

- full navmesh,
- advanced crowd simulation,
- combat collision,
- ragdolls,
- pushing physics,
- city-wide pedestrian AI,
- complex traffic simulation.

This task is specifically about polling-unit pedestrian movement, queue discipline, and arrival pacing.

## Verification procedure

Before finishing:

1. start the game,
2. let the polling unit run without joining the queue,
3. verify arrivals use entrances,
4. join the queue,
5. wait until at least two NPCs arrive behind the player,
6. deliberately block the queue path,
7. verify NPCs stop/wait instead of clipping through,
8. observe at least five NPCs complete queue-to-vote flow,
9. verify no wall clipping,
10. observe arrival pacing for several minutes,
11. perform at least three resets,
12. run relevant tests,
13. run production build,
14. fix regressions introduced by the change.

Do not stop at a recoverable file/import mismatch.

Inspect the current code and adapt.

## Final response format

### Changed
### Collision
### Queue Ordering
### Routing
### Arrival Timing
### Verification
### Remaining
```

# Prompt 19 — Add Basic Civic Atmosphere and NPC Chatter

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: add act 1 polling unit ambience and chatter`

```text
Read game tone/audio direction.

Add lightweight Act 1 atmosphere.

AUDIO LAYERS
- low crowd murmur,
- distant road traffic,
- subtle generator hum,
- occasional footsteps,
- low official activity.

CHATTER
Add a small data-driven pool of short NPC text chatter around waiting, heat, queue movement, first-time uncertainty, and ordinary small talk.

LANGUAGE
Provide English and Pidgin where appropriate.

BEHAVIOR
Chatter should not spam, repeat too frequently, overlap excessively, or compete with tutorial prompts.

POLITICAL NEUTRALITY
No candidate praise, party persuasion, real names, or real politicians.

AUDIO SAFETY
Respect browser user-gesture requirements, master volume, and muted state.

DO NOT
- add cinematic music,
- add combat tension music,
- add voice synthesis.

VERIFICATION
Test safe audio initialization, no autoplay errors, language switching, reset/replay, and mobile behavior if possible. Run build.
```

---

# Prompt 20 — Add Simple Voter Assistance Interactions

**Model:** Claude Sonnet via Claude Code

**Commit message:** `feat: add basic voter assistance interactions`

```text
Read the extended game vision and civic gameplay goals.

Add 2–3 lightweight non-combat voter-assistance interactions during Act 1.

PURPOSE
Establish early that helping the election process is broader than fighting.

IMPLEMENT AT LEAST TWO
1. Confused voter asks where queue starts.
2. First-time voter asks what happens next.
3. Elderly voter needs help identifying correct waiting/queue area.

INTERACTION DESIGN
Each is optional, takes under ~20 seconds, does not block main flow, uses simple prompt/dialogue UI, has one clearly helpful response, and avoids complex branching.

REWARD
If civic metric exists, grant a small positive change. Do not make it farmable.

LOCALIZATION
Support English and Nigerian Pidgin.

STATE
Each interaction completes once per Act 1 run.

DO NOT
- provide real-world legal advice,
- make player impersonate an official,
- add political persuasion,
- create dialogue trees.

VERIFICATION
Test optional skip, completion, repeat prevention, reset, language. Run build.
```

---
# Prompt 21 — Add INEC-Inspired Procedural Edge Cases and Voter Guidance

**Model:** Gemini 3.8 Flash High via Antigravity

**Architecture review:** Claude Sonnet via Claude Code if the current interaction framework needs structural changes before implementation.

**Commit message:**  
`feat: add procedural voter edge case interactions`

```text
Read:

- PROJECT_CONTEXT.md
- AGENTS.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md

Then inspect the interaction framework already implemented in Prompt 20.

Do not rewrite Prompt 20’s interaction architecture unless the current implementation genuinely cannot support the scenarios below.

## Purpose

Add realistic procedural edge cases that:

- commonly confuse voters,
- can disrupt the voting process,
- teach election procedure through gameplay,
- make the polling unit feel less scripted,
- give the player meaningful non-combat civic interactions.

These are fictionalized gameplay scenarios inspired by official INEC procedures.

The game is not a substitute for official election guidance.

## Design principle

Do not turn this into a quiz.

Prefer:

situation
→ observation
→ interaction
→ consequence

instead of:

question
→ textbook answer

The player should encounter believable problems and respond naturally.

## Use the existing interaction framework

Use the reusable interaction system introduced in Prompt 20.

Do not create a second dialogue or interaction system.

Each scenario should define, where relevant:

- unique id,
- category,
- trigger conditions,
- NPC eligibility,
- dialogue/prompt localization keys,
- player response,
- outcome,
- civic metric effect,
- repeat/cooldown policy,
- cleanup/reset behavior.

Suggested categories include:

- PROCEDURAL_GUIDANCE
- ACCESSIBILITY
- ACCREDITATION_EXCEPTION
- BALLOT_EXCEPTION
- QUEUE_EXCEPTION

Use existing project naming conventions if different.

## Required Scenario 1 — Wrong Polling Unit

Scenario:

A voter arrives with a PVC but is at the wrong polling unit.

Gameplay flow:

1. NPC approaches the polling unit or attempts to join the queue.
2. The mismatch is discovered through the official/process interaction.
3. NPC becomes confused.
4. Player may help direct them toward checking/finding the correct polling unit.
5. NPC exits or transitions into a departure/help-seeking state.

Do not teleport them magically.

Do not invent a real destination unless one exists in configured game data.

Learning goal:

A voter must vote at the polling unit where they are registered.

## Required Scenario 2 — Fingerprint Verification Fails

Scenario:

A voter's fingerprint is not recognized during BVAS accreditation.

Gameplay flow:

1. fingerprint attempt fails,
2. NPC becomes worried/confused,
3. official proceeds to fallback verification,
4. player may reassure or clarify that the process is not necessarily over.

Current official INEC guidance provides for facial recognition when fingerprint verification fails.

Important:

- player must not operate the BVAS,
- do not expose biometric data,
- do not imply every failed fingerprint attempt automatically results in successful accreditation,
- keep the scenario simplified.

## Required Scenario 3 — Priority / Accessibility Assistance

Implement at least one meaningful accessibility/priority case.

Possible voters:

- elderly voter,
- pregnant voter,
- nursing mother,
- voter with disability,
- visually impaired voter.

Gameplay may include:

- directing them toward priority handling,
- helping identify the correct path/area,
- clearing an obstructed route,
- pointing them toward the appropriate official.

Do not make the player physically control the voter.

Do not patronize the NPC.

## Required Scenario 4 — Accidental Ballot Spoilage

Scenario:

A voter accidentally damages or improperly marks/handles a ballot before successfully casting it.

Gameplay flow:

1. NPC becomes confused before ballot deposit,
2. asks what to do,
3. correct guidance is to return to / notify the appropriate election official,
4. official handles the simplified spoiled-ballot process.

The player must not advise the NPC to:

- hide the ballot,
- throw it away,
- cast it anyway without guidance.

Do not simulate detailed legal adjudication.

## Required Scenario 5 — Phone / Photography in Voting Cubicle

Scenario:

A voter approaches or enters the private voting area while visibly using a phone or photographic device.

Gameplay:

- official reminds the voter about ballot secrecy / device restriction,
- player may reinforce the privacy guidance if the interaction system allows.

Do not create a confiscation mechanic.

Do not encourage photographing a marked ballot.

Learning goal:

The voter's choice should remain private.

## Required Scenario 6 — Queue Closing / Last Eligible Voter

Prepare a lightweight representation of the queue cutoff rule.

Current official guidance allows voters already in the queue at official closing time to complete accreditation and voting.

Gameplay concept:

1. trigger a debug/demo “queue cutoff” state,
2. voters already in queue remain eligible,
3. newly arriving voters after cutoff are not added to the voting queue.

Do not fully implement poll closing/counting here.

This may be partially scaffolded if Act 1 timing does not yet support closing time.

## Optional Scenario 7 — BVAS Malfunction

If it fits without a major architecture expansion:

- accreditation pauses,
- queue progression pauses,
- official communicates a delay,
- voters show mild frustration,
- after a short simulated resolution/replacement interval, polling resumes.

Do not make the player repair the BVAS.

Do not build hardware simulation.

If this requires major new systems, document it for Act 2 instead.

## Optional Scenario 8 — Polling Location / Voting Point Confusion

Scenario:

A voter reaches the polling venue but is unsure which queue or voting point applies to them.

Gameplay:

- NPC asks for help,
- player directs them using signage or a fictional locator/help interface.

Do not build multiple polling units solely for this scenario.

Keep it compatible with future expansion.

## Scenario frequency

These edge cases must be occasional.

Normal voting should remain dominant.

Use configurable trigger probabilities / cooldowns.

Do not hard-code scenario probability inside NPC classes.

Suggested philosophy:

- ordinary voting: very common,
- minor confusion: occasional,
- equipment/process disruption: rare.

## Prevent repetition

Use:
- once-per-NPC,
- once-per-run,
- category cooldowns,
or similar existing interaction controls.

Do not let the player get the same procedural case repeatedly in a short period.

## NPC autonomy

These scenarios must coexist with the autonomous polling simulation.

Ordinary voters should continue:

- arriving,
- queueing,
- accrediting,
- voting,
- leaving/observing,

unless the scenario logically affects the whole process, such as equipment malfunction.

Do not freeze the entire polling unit for a local interaction.

## Civic metric

Correct assistance may:

- slightly increase Civic Courage / Public Trust,
- help an NPC resume voting,
- reduce confusion,
- redirect an NPC correctly.

Do not make score rewards excessive.

Ignoring an optional interaction should usually have little or no penalty.

## Localization

Support:

- English,
- Nigerian Pidgin.

Keep Pidgin natural and restrained.

Keep recognizable official acronyms like:

- PVC
- BVAS

where appropriate.

## Official-guidance boundary

If a procedural detail is uncertain, changed, or not clearly supported by current INEC guidance:

- do not invent a definitive rule,
- keep the scenario generic,
- let the fictional election official make the decision,
- document the uncertainty.

The game should improve process literacy, not act as legal advice.

## Debug triggering

Because these scenarios may be rare, add development-only ways to trigger them intentionally.

Examples:

- triggerWrongPollingUnit()
- triggerFingerprintFallback()
- triggerSpoiledBallot()
- triggerQueueCutoff()

Use the existing debug system.

Do not expose debug triggers in production.

## Reset behavior

Reset must clear:

- active scenario state,
- NPC scenario assignments,
- temporary queue cutoff state,
- malfunction state,
- special prompts,
- completion flags,
- cooldowns as appropriate.

NPCs must not remain stranded in an exception state after reset.

## Edge cases to test

Explicitly verify:

1. wrong-PU voter exits cleanly,
2. fingerprint fallback does not freeze accreditation,
3. priority/accessibility voter reaches the proper area,
4. spoiled-ballot voter returns to official flow,
5. phone/cubicle reminder resolves cleanly,
6. already-queued voter remains eligible after cutoff,
7. post-cutoff arrival does not enter queue,
8. two procedural scenarios do not overlap on one NPC,
9. reset clears all scenario state,
10. player walking away does not strand the NPC,
11. ordinary autonomous voters continue around local edge cases,
12. localization works.

## Acceptance criteria

Complete when:

- at least five required procedural edge cases are functional,
- they use Prompt 20’s interaction framework,
- scenarios are occasional rather than constant,
- NPC voting remains autonomous,
- scenarios teach procedure through gameplay,
- no scenario reveals private vote choice,
- player does not become an election official,
- reset works,
- debug triggering works,
- English/Pidgin work,
- production build succeeds,
- no obvious console errors are introduced.

## Do not implement

Do not add:

- real voter personal data,
- actual biometric storage,
- legal enforcement simulation,
- arrests/prosecution,
- vote-buying systems,
- violence/intimidation,
- counting disputes,
- result transmission,
- collation discrepancies.

Those belong to later prompts/acts.

## Verification

Before finishing:

1. manually trigger every implemented scenario,
2. observe normal polling between scenarios,
3. test interruption/cancellation,
4. test reset,
5. test English/Pidgin,
6. test mobile UI,
7. run relevant tests,
8. run production build,
9. document any scenario deferred to Act 2.

Do not stop at a recoverable repository mismatch.

Inspect the actual current implementation and adapt.

## Final response format

### Changed
### Procedural Scenarios Added
### INEC-Inspired Behaviors
### Interaction Framework Integration
### Verification
### Deferred Scenarios
```

---

# Prompt 22 — Add Act 1 Public Trust / Civic Courage Hooks

**Model:** Gemini 3.8 Flash Medium via Antigravity

**Commit message:** `feat: connect act 1 actions to civic trust`

```text
Read the current civic metric system if one exists.

Connect Act 1 actions to the game's civic metric. If none exists, create the smallest reusable implementation needed.

METRIC
Use current chosen name if defined. Otherwise use CivicCourage or PublicTrust based on docs. Do not create multiple factions yet.

SUGGESTED INPUTS
Positive: help confused voter, help first-time voter, complete voting flow correctly.
Negative: repeatedly bypass queue, intentionally disrupt flow, harm civilian if combat already exists.

DESIGN RULE
Do not heavily reward mandatory progression. The metric represents civic behavior, not simply moving forward.

TECHNICAL REQUIREMENTS
Clamp range, keep values in config, use service/API, emit changes, avoid direct global mutation, reset-safe, checkpoint-safe.

UI
If visible, keep subtle. If not visible, expose state cleanly for later use.

TESTS
Test positive change, negative change, clamp, reset. Run build/tests.
```

---

# Prompt 23 — Add Act 1 Checkpoint and Resume Support

**Model:** Gemini 3.8 Flash High via Antigravity

**Commit message:** `feat: add act 1 checkpoint and resume support`

```text
Read AGENTS.md and inspect save/settings architecture.

Implement a simple Act 1 checkpoint/resume system. Do not build save-anywhere.

PERSISTED SETUP
- language,
- appearance.

MINIMUM GAMEPLAY CHECKPOINT
After setup. Optionally after accreditation only if reconstruction remains clean.

PERSISTABLE GAMEPLAY STATE
If storing later checkpoint, include only Act phase, accreditation complete, ballot possession, ballot completion, vote-cast state, and checkpoint spawn identifier. Never store Three.js object references.

POLITICAL PRIVACY
Do not persist fictional party choice longer than necessary. If a post-selection checkpoint truly requires it, clear after deposit/run end.

VERSIONING
Add simple save schema version. Malformed/old data falls back safely.

RESUME
Restore setup, reconstruct Act state, place player at checkpoint, restore interaction eligibility.

RESET
Provide clear progress/restart.

EDGE CASES
Reload before setup, after setup, invalid storage, stale version, reset then reload.

DO NOT
- add cloud saves,
- add accounts,
- add multiple save slots.

VERIFICATION
Run build/tests and manually test reload paths.
```

---

# Prompt 24 — Mobile UX Review for Act 1

**Model:** Claude Sonnet via Claude Code

**Commit message:** `fix: improve act 1 mobile interaction flow`

```text
Perform a dedicated mobile UX audit of Act 1. Do not add new gameplay features.

AUDIT EVERY STEP
language, customization, opening, movement, camera drag, tutorial, queue join, queue waiting, accreditation, ballot receipt, ballot UI, private voting, deposit, completion.

CHECK TOUCH
- target size,
- double taps,
- gesture conflict,
- overlapping controls,
- touch-through overlays.

CHECK LAYOUT
- 320px width,
- narrow portrait,
- wider portrait,
- landscape,
- orientation change.

CHECK CAMERA
- drag conflict with UI,
- jump after modal close,
- touch lock-up.

CHECK BROWSER BEHAVIOR
- page scrolling,
- overscroll,
- unwanted gestures,
- viewport changes from browser chrome.

FIX
Targeted fixes only. No whole-UI redesign.

VERIFICATION
Document tested/simulated viewports, issues found/fixed, and remaining limitations. Run build.
```

---

# Prompt 25 — Add Game Difficulty Profiles and Difficulty-Aware Act 1 Systems

**Model:** Claude Sonnet via Claude Code for design review, then Gemini 3.8 Flash High via Antigravity for implementation.

**Recommended workflow:**
1. Claude Sonnet inspects the current repository and validates the smallest architecture for difficulty.
2. Gemini 3.8 Flash High implements the approved design.
3. Use GPT-6.2 Sol only if implementation becomes a difficult cross-system refactor.

**Commit message:**  
`feat: add easy medium and hard gameplay profiles`

```text
Read:

- PROJECT_CONTEXT.md
- AGENTS.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md
- the current Act 1 prompt file

Then inspect the repository as it exists after Prompt 24.

Do not modify completed Act 1 systems blindly. First identify which systems currently own:

- game settings,
- civic trust / civic courage,
- polling-unit population,
- arrival pacing,
- interaction hints,
- procedural edge cases,
- queue logic,
- tutorial guidance,
- NPC cooperation,
- checkpoint/save state,
- mobile UI.

## Product goal

Introduce three selectable difficulty levels:

- Easy
- Medium
- Hard

Difficulty must create noticeably different gameplay experiences.

It must NOT simply change enemy health, movement speed, or arbitrary numeric multipliers.

For this civic-action game, difficulty should primarily affect:

1. how much information/help the player receives,
2. how quickly problems escalate,
3. how cooperative NPCs are,
4. how frequently procedural/social incidents occur,
5. how forgiving civic-trust losses and recovery are,
6. how much overlap exists between problems,
7. how demanding timing windows are,
8. how severe later threat/readiness consequences may become.

Act 1 contains no major thug/ballot-box crisis yet, but the difficulty architecture must be designed so later Acts can read the same profile.

## Difficulty selection

Add a difficulty choice during setup.

Required choices:

### Easy
Label concept:
“Guided”

Description concept:
- clearer guidance,
- slower escalation,
- more cooperative voters,
- more forgiving recovery.

### Medium
Label concept:
“Standard”

Description concept:
- intended/default experience,
- moderate guidance,
- believable pressure,
- normal consequences.

### Hard
Label concept:
“High Pressure”

Description concept:
- limited guidance,
- faster escalation,
- less cooperative crowds,
- more overlapping problems,
- slower recovery from mistakes.

Use localized English/Pidgin copy.

The default should be Medium unless project docs/settings already specify otherwise.

Persist the selected difficulty.

## Architecture

Create one authoritative typed difficulty profile system.

Do not scatter logic such as:

if (difficulty === "hard")

through dozens of modules.

Prefer a configuration shape conceptually similar to:

```ts
type DifficultyLevel = "easy" | "medium" | "hard";

interface DifficultyProfile {
  hintStrength: number;
  tutorialAssistance: number;
  incidentRateMultiplier: number;
  escalationSpeedMultiplier: number;
  npcCooperation: number;
  trustLossMultiplier: number;
  trustRecoveryMultiplier: number;
  proceduralEventOverlap: number;
  arrivalPressureMultiplier: number;
  interactionTimeAllowance: number;
  threatDetectionAssistance: number;
  futureReadinessPressure: number;
}
```

Exact fields may differ based on existing systems.

Use named values/configuration rather than unexplained magic numbers.

## Required behavior differences

### Easy

The player should notice:

- clearer objective guidance,
- stronger tutorial/hint support,
- slower procedural-event frequency,
- slower escalation,
- fewer simultaneous issues,
- more cooperative NPC responses,
- smaller civic-trust penalties,
- faster trust recovery,
- more generous interaction timing,
- easier recognition of important problems.

Easy must still contain meaningful gameplay.

Do not turn it into an automatic win mode.

### Medium

This is the intended baseline.

Use approximately current Act 1 balancing unless current balancing is obviously too easy/hard.

Medium should contain:

- normal hints,
- normal incident rate,
- normal NPC cooperation,
- normal trust loss/recovery,
- occasional overlapping problems,
- believable election-day pressure.

### Hard

The player should notice:

- fewer explicit hints,
- less highlighting,
- faster escalation,
- more procedural/social event overlap,
- lower NPC cooperation,
- stronger trust consequences,
- slower recovery,
- less generous timing,
- more ambiguous warning information,
- higher probability that unresolved small issues create secondary problems.

Hard must remain fair.

Do not make required election procedure itself different.

The rules remain the same; pressure and assistance change.

## Important rule: election procedure does not change by difficulty

Do NOT change:

- who is eligible to vote,
- the conceptual accreditation flow,
- ballot secrecy,
- queue eligibility,
- how the player casts a ballot,
- correct INEC-inspired procedural outcomes.

Difficulty affects context and pressure, not factual election rules.

## Hint system integration

Inspect how tutorial prompts and contextual guidance currently work.

Difficulty should influence guidance.

Examples:

Easy:
- explicit prompt,
- stronger visual indicator,
- clearer next action.

Medium:
- ordinary contextual prompt.

Hard:
- minimal prompt,
- rely more on observation and NPC dialogue.

Do not make Hard opaque to the point of being unfair.

## Procedural edge-case integration

Prompt 21 introduced INEC-inspired procedural edge cases.

Difficulty should influence:

- how frequently these occur,
- whether two can overlap,
- how obvious the correct resolution is,
- how quickly NPC frustration increases.

Do not make every Hard-mode voter encounter a problem.

Ordinary voting must still dominate.

## NPC cooperation

Integrate difficulty with existing NPC behavior without rewriting the entire state machine.

Examples:

Easy:
- confused voters accept guidance quickly,
- social groups calm more easily,
- queue behavior remains highly orderly.

Medium:
- mixed cooperation.

Hard:
- some NPCs take longer to respond,
- some remain frustrated,
- small social pressure spreads faster.

Do not make NPCs irrational.

## Civic metric integration

Difficulty should alter consequences through configuration.

Example philosophy:

Easy:
- trust loss reduced,
- trust recovery increased.

Medium:
- baseline.

Hard:
- mistakes cost more,
- recovery is slower.

Do not directly award or remove trust solely because the player chose a difficulty.

## Arrival/population integration

Do not simply spawn more NPCs on Hard.

Difficulty may moderately affect pressure, but preserve the natural pacing introduced earlier.

Possible Hard changes:

- slightly more arrival overlap,
- slightly less long-pause frequency,
- higher chance of a queue becoming temporarily pressured.

Easy may create more breathing room.

Respect performance caps on every difficulty.

## Event overlap

Create a controlled mechanism for how many optional problems may be active at once.

Example design target:

Easy:
- usually one problem at a time.

Medium:
- occasional overlap.

Hard:
- two concurrent issues can occur more often.

Do not allow uncontrolled event spam.

## Future compatibility

The same profile must later support systems such as:

- misinformation spread,
- suspicious-person detection,
- polling-unit readiness,
- infiltration probability,
- ballot-box-snatching risk/severity,
- chase difficulty,
- transport/collation pressure.

Do not implement those future systems in this prompt.

Expose clean fields/hooks only where justified.

Avoid speculative giant configuration objects.

## Save/checkpoint integration

Persist:

- selected difficulty.

Resume must restore it.

Act reset should normally preserve difficulty selection unless the user chooses a full new game/setup reset.

Invalid saved difficulty should fall back to Medium.

## UI

Add a clean difficulty-selection screen/card group during setup.

Requirements:

- concise description,
- visually equal choices,
- Medium clearly marked as recommended/default,
- keyboard usable,
- touch usable,
- mobile readable,
- localized.

Do not use language that insults Easy players or glorifies Hard players.

## Debug support

In development, show current difficulty in existing debug state.

If practical, support changing difficulty during development only.

Production difficulty should normally remain fixed for the run after Act 1 begins.

## Verification matrix

Test the same scenarios across all three difficulties.

At minimum verify:

1. setup selection,
2. persistence/reload,
3. tutorial hint difference,
4. procedural-event rate difference,
5. civic trust loss/recovery difference,
6. interaction timing difference if applicable,
7. NPC cooperation difference,
8. event-overlap difference,
9. reset preserves difficulty,
10. invalid save falls back to Medium.

## Acceptance criteria

Complete only when:

- Easy, Medium, and Hard are selectable,
- differences are visibly noticeable in Act 1,
- difficulty is configuration-driven,
- election procedure remains identical across difficulties,
- current autonomous polling still works,
- INEC-inspired edge cases still work,
- civic metric remains coherent,
- save/resume works,
- mobile UI works,
- production build succeeds,
- no obvious console errors are introduced.

## Do not implement

Do not implement yet:

- thug attacks,
- ballot-box snatching,
- combat difficulty,
- chase difficulty,
- misinformation system if it does not yet exist,
- full adaptive difficulty,
- dynamic Election Director,
- Act 2 incidents.

This prompt establishes the shared difficulty foundation.

## Final response format

### Changed
### Difficulty Architecture
### Easy
### Medium
### Hard
### Existing-System Integration
### Verification
### Future Hooks
```

---

# Prompt 26 — Performance Pass for Act 1

**Model:** Gemini 3.8 Flash High via Antigravity

**Escalation:** GPT-6.2 Sol via Codex if Gemini 3.8 Flash High fails to isolate or resolve a material issue after one serious retry.

**Commit message:** `perf: optimize act 1 polling unit performance`

```text
Perform a targeted performance audit of Act 1. Do not rewrite stable architecture.

INSPECT RENDERING
- draw calls,
- material count,
- geometry count,
- shadow cost,
- pixel ratio,
- texture dimensions,
- transparent objects.

INSPECT NPCS
- active count,
- per-frame updates,
- animation mixers,
- queue update frequency.

INSPECT INPUT / INTERACTION
- raycast frequency,
- event listeners,
- pointer/touch handler cost.

INSPECT GAME LOOP
- allocations per frame,
- repeated object creation,
- unnecessary traversal,
- expensive logging.

INSPECT UI
- unnecessary DOM updates,
- layout thrashing,
- repeated expensive work.

OPTIMIZATION RULES
Prefer cached objects, lower update frequency, shared geometry/materials, simple shadows/colliders, object reuse, event-driven UI. Avoid speculative micro-optimization and architecture rewrites.

TARGET
Smooth desktop, practical ~30 FPS mid-range mobile, stable memory across repeated restarts.

DEBUG PANEL
If no simple dev FPS indicator exists, add a minimal one. Do not add a large profiling framework.

VERIFICATION
Run build, repeated Act 1 flow, at least five restarts, and document before/after observations if measurable.

FINAL REPORT
### Bottlenecks Found
### Changes
### Performance Impact
### Remaining Risks
```

---

# Prompt 27 — Harden Act 1 Reset and Replay

**Model:** Gemini 3.8 Flash High via Antigravity

**Commit message:** `fix: harden act 1 reset and replay behavior`

```text
Audit and harden the complete Act 1 reset/replay path. The player must be able to restart without reloading the browser.

RESET PLAYER
position, movement state, interaction state; appearance remains unless full setup reset chosen.

RESET CAMERA
follow state, orientation, temporary voting mode.

RESET ACT STATE
phase, vote state, accreditation, ballot, tutorial.

RESET QUEUE
NPC order, player membership, slot occupancy, in-progress movement.

RESET NPCS
officials, civilians, optional assistance interactions.

RESET UI
modals, prompts, localization, completion messages.

RESET CIVIC METRIC
as intended for Act start.

RESET AUDIO
temporary layers/prompts.

LEAK AUDIT
Check duplicated listeners/NPCs, stale timers, animation callbacks, promises, DOM nodes, Three.js resources, debug objects.

STRESS TEST
At least five partial-progress resets and three full-completion replays.

DO NOT
- add gameplay,
- rewrite stable systems.

VERIFICATION
Run build/tests and report remaining reset limitation.
```

---
# Prompt 28 — Act 1 Acceptance Audit

**Model:** Claude Sonnet via Claude Code

**Commit message:** `test: complete act 1 acceptance audit`

```text
Read all core project docs before auditing. Do not add new gameplay systems.

REQUIRED FLOW
1. Game loads.
2. Choose English/Pidgin.
3. Configure appearance.
4. Opening motivation appears once.
5. Gain control.
6. Movement tutorial.
7. Camera tutorial.
8. Approach polling unit.
9. Environment clearly communicates voting area.
10. Join queue.
11. Queue progresses.
12. Reach front.
13. Accreditation available.
14. Accreditation completes.
15. Ballot official available.
16. Receive one ballot.
17. Enter private voting.
18. Ballot UI is neutral.
19. Select fictional party.
20. Confirm vote.
21. Exit voting mode.
22. Ballot box becomes valid.
23. Deposit ballot.
24. Vote-cast confirmation.
25. Party choice not exposed afterward.
26. Act 1 completes.
27. Election Day continues message.
28. Player remains in world.
29. Mobile input remains usable.
30. Restart without page refresh.

AUDIT PRODUCT CORRECTNESS
Civic-process direction preserved, not combat-first, politically neutral.

AUDIT TECHNICAL CORRECTNESS
State transitions, queue, accreditation, ballot state, voting state, reset.

AUDIT PRIVACY
Fictional vote not unnecessarily persisted/exposed.

AUDIT MOBILE
Touch-only completion possible.

AUDIT PERFORMANCE
No obvious severe regressions.

AUDIT MAINTAINABILITY
No duplicated source of truth, no phase logic hard-coded in UI, no raw key handling in gameplay systems.

FIX POLICY
Fix only blockers, material bugs, obvious regressions, broken acceptance criteria. No optional features.

FINAL REPORT
### Acceptance Checklist (PASS/FAIL)
### Files Changed
### Verification
### Known Limitations
### Recommended Act 2 Entry Point
```

---

# Prompt 29 — Act 1 Polish, Game Feel, and Cohesion Pass

**Primary model:** Claude Sonnet via Claude Code

**Implementation model:** Gemini 3.8 Flash High via Antigravity

**Escalation options:**
- **Claude Opus** — use only if the polish review uncovers deep cross-system design problems, contradictory gameplay systems, or architectural decisions that require the strongest reasoning/review available.
- **GPT-6.2 Sol via Codex** — use for difficult implementation fixes that Gemini cannot complete reliably.
- **GPT-6 Astra** — use only for rare, highest-complexity implementation/debugging work where the issue spans multiple systems, repeated attempts have failed, and preserving behavior during a substantial refactor is critical.

**Commit message:**  
`polish: refine act 1 game feel and cohesion`

```text
Read:

- PROJECT_CONTEXT.md
- AGENTS.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md
- the current Act 1 prompt file

Then inspect the repository as it exists after Prompt 28.

Prompt 28 completed the Act 1 acceptance audit.

Do not add new core gameplay systems in this prompt.

Your task is to refine the existing Act 1 experience so that it feels cohesive, deliberate, professional, and enjoyable from start to finish.

## Recommended workflow

### Phase 1 — Review with Claude Sonnet

First inspect the complete Act 1 implementation.

Do not edit immediately.

Identify:

- awkward pacing,
- inconsistent game feel,
- excessive friction,
- unclear player feedback,
- overly tutorial-like moments,
- robotic NPC behavior,
- UI clutter,
- poor mobile ergonomics,
- difficulty inconsistencies,
- abrupt transitions,
- audio/visual mismatches,
- immersion-breaking bugs,
- unnecessary waiting,
- areas where the polling unit feels staged rather than alive.

Produce a short prioritized polish plan.

### Escalate review to Claude Opus only if necessary

Use Claude Opus only if the review uncovers issues such as:

- several systems pulling the game in conflicting directions,
- difficulty architecture causing systemic contradictions,
- interaction framework and autonomous population interfering in complex ways,
- major ambiguity about what should be refactored vs preserved,
- an architectural problem that cannot be resolved confidently with Sonnet.

Do not use Opus simply because it is available.

If Sonnet can clearly identify and prioritize the issues, stay with Sonnet.

### Phase 2 — Implement with Gemini 3.8 Flash High

After the polish plan is clear, use Gemini 3.8 Flash High to implement the approved improvements.

Gemini must:

- inspect actual current files,
- adapt to the current repository,
- preserve working behavior,
- complete each approved polish item,
- run tests/build,
- fix regressions it introduces.

If Gemini encounters a difficult cross-system implementation failure:

1. let it make one serious repair attempt,
2. if still unresolved, move to GPT-6.2 Sol,
3. escalate to GPT-6 Astra only for genuinely high-complexity rescue/refactor work.

## Polish goals

Act 1 should feel like one coherent experience rather than a sequence of separately implemented prompts.

Review and improve the following.

---

## 1. Opening and setup pacing

Check:

- language selection,
- difficulty selection,
- character appearance,
- opening motivation,
- transition into the world.

The setup should feel efficient.

Avoid forcing the player through too many screens before gameplay starts.

Ensure:

- Medium is clearly recommended/default,
- difficulty descriptions are understandable,
- setup works on mobile,
- opening narrative remains concise.

Do not remove meaningful player choices merely to reduce clicks.

---

## 2. Player movement

Review:

- walking speed,
- acceleration/deceleration,
- turning,
- stopping,
- collision response,
- interaction positioning.

Movement should feel responsive without becoming arcade-like.

Fix:

- sliding,
- abrupt velocity changes,
- awkward stopping at interaction markers,
- collision jitter.

Do not overhaul the player controller unless clearly necessary.

---

## 3. Camera

Review:

- normal follow camera,
- collision/clipping,
- queue readability,
- polling-unit visibility,
- voting interaction transition,
- mobile camera dragging.

Fix:

- camera clipping through walls,
- abrupt transitions,
- camera ending in bad orientation after UI closes,
- excessive closeness,
- poor visibility of important spaces.

Do not build a cinematic camera framework.

---

## 4. Autonomous polling-unit life

The polling unit must continue to feel active independently of the player.

Review:

- arrival pacing,
- queue length,
- voter throughput,
- post-vote observers,
- people leaving,
- social groups,
- solo civilians,
- outer-area activity.

Look for:

- obvious cycles,
- identical NPC timing,
- unnatural synchronization,
- overcrowding,
- empty periods that feel broken,
- excessive arrivals.

Keep performance caps intact.

---

## 5. NPC movement and collision

Verify that previous collision/queue fixes remain solid.

NPCs should:

- use entrances,
- respect walls,
- respect the player,
- respect queue positions,
- avoid obvious overlap,
- transition between voting stages cleanly.

Fix visible:

- clipping,
- stacking,
- jitter,
- route hesitation,
- abrupt teleport-like correction.

Do not introduce a heavy navigation system.

---

## 6. Queue experience

The queue should feel natural, not mechanical.

Review:

- spacing,
- progression rate,
- player insertion,
- NPCs joining behind player,
- queue pressure on each difficulty.

Avoid:

- excessively long passive waiting,
- overly fast throughput,
- identical idle loops,
- queue order instability.

The player must remain one participant among many.

---

## 7. Accreditation

Keep accreditation:

- understandable,
- short,
- readable,
- believable,
- clearly fictionalized.

Review:

- prompt timing,
- UI duration,
- official behavior,
- transition to ballot collection.

Avoid making it feel like a loading screen.

---

## 8. Ballot receipt and voting privacy

Review:

- ballot handoff feedback,
- transition to voting mode,
- ballot UI,
- selected-state clarity,
- confirmation,
- exit from voting mode.

Ensure:

- neutral presentation,
- no accidental disclosure of selected fictional party,
- touch targets work,
- camera transition is smooth.

---

## 9. Ballot deposit

Review:

- approach,
- prompt,
- deposit feedback,
- sound/animation,
- state transition.

It should feel meaningful without becoming overdramatic.

The player should clearly understand:

> vote cast successfully.

Then the game should continue naturally.

---

## 10. Civic interactions

Review all implemented interaction types.

Check:

- timing,
- frequency,
- repetition,
- clarity,
- interruption/resume behavior,
- localization.

Interactions should feel like situations encountered in the world, not pop-up tutorials.

Reduce repetition where needed.

---

## 11. INEC-inspired procedural edge cases

Verify that these feel integrated rather than forced.

Examples may include:

- wrong polling unit,
- fingerprint fallback,
- accessibility/priority assistance,
- spoiled ballot,
- voting privacy/device issue,
- queue cutoff,
- equipment delay.

Ensure:

- ordinary voting remains dominant,
- edge cases are occasional,
- NPC autonomy continues,
- the player does not become an election official,
- guidance remains simplified and clearly game-based.

---

## 12. Civic Trust / Civic Courage

Review:

- how often the value changes,
- magnitude of changes,
- UI visibility,
- difficulty multipliers.

Avoid:

- score spam,
- farming,
- punishing harmless choices,
- making mandatory progression feel like an achievement farm.

The metric should reflect civic handling quality.

---

## 13. Difficulty cohesion

Verify that all three profiles feel noticeably different.

### Easy
Should feel:
- guided,
- forgiving,
- calmer.

### Medium
Should feel:
- balanced,
- intended,
- naturally pressured.

### Hard
Should feel:
- less guided,
- more demanding,
- more overlapping,
- less forgiving.

Do not change election rules between difficulties.

If Hard merely increases numbers without changing the experience, improve the profile integration.

If Easy removes meaningful gameplay, restore enough pressure to remain interesting.

---

## 14. UI / HUD

Review:

- tutorial prompts,
- interaction prompts,
- civic metric display,
- setup screens,
- voting UI,
- procedural interactions.

Remove unnecessary persistent UI.

Important information should be readable without cluttering the 3D view.

---

## 15. Localization

Review English and Nigerian Pidgin.

Pidgin should be:

- natural,
- restrained,
- readable,
- not exaggerated.

Avoid mechanically translating every English phrase.

Use Claude Haiku for a lightweight final copy review if useful.

---

## 16. Audio and ambience

Review:

- crowd ambience,
- traffic,
- generator,
- footsteps,
- UI feedback,
- interaction sounds,
- deposit feedback.

Avoid:

- excessive repetition,
- competing audio layers,
- overly cinematic scoring.

The soundscape should support the polling-unit atmosphere.

---

## 17. Quiet moments

Do not eliminate every pause.

The game should have short periods where the player can simply observe:

- queue flow,
- conversations,
- people leaving,
- voters approaching,
- ambient life.

Polish should improve pacing, not turn the game into nonstop events.

---

## 18. Mobile

Run the full flow on mobile-sized viewports.

Check:

- touch controls,
- camera,
- modal conflicts,
- text size,
- button targets,
- orientation,
- overlays.

Do not sacrifice mobile usability for desktop polish.

---

## 19. Performance

Do not undo performance work from Prompt 26.

After polish:

- profile FPS,
- inspect active NPC count,
- check memory across resets,
- verify Hard-mode event overlap does not exceed caps.

---

## 20. Reset / replay

After all polish changes:

- replay Act 1 several times,
- reset from multiple phases,
- confirm no stale state remains.

---

## Acceptance criteria

Prompt 29 is complete when:

- Act 1 feels like a coherent experience,
- no major system feels obviously bolted on,
- movement/camera are comfortable,
- NPC activity feels natural,
- queue behavior remains reliable,
- interactions are not excessively repetitive,
- procedural edge cases feel contextual,
- Easy/Medium/Hard are noticeably different,
- mobile remains usable,
- performance remains acceptable,
- reset still works,
- production build succeeds,
- no obvious console errors remain.

## Do not implement

Do not add:

- Act 2 incidents,
- misinformation system if absent,
- thugs,
- ballot-box snatching,
- counting,
- result recording,
- driving,
- collation.

This is a polish pass, not a scope-expansion pass.

## Final response format

### Review Findings
### Polish Changes
### Game Feel
### Difficulty Verification
### Mobile / Performance
### Verification
### Remaining Rough Edges
```

---

# Prompt 30 — Final Act 1 Architecture, Quality Gate, and Act 2 Handoff

**Primary review model:** Claude Opus via Claude Code

**Secondary review option:** GPT-6 Astra

**Implementation model for ordinary fixes:** Gemini 3.8 Flash High via Antigravity

**Implementation escalation:** GPT-6.2 Sol → GPT-6 Astra only if required

**Commit message:**  
`refactor: finalize act 1 and prepare act 2 handoff`

```text
Read:

- PROJECT_CONTEXT.md
- AGENTS.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md
- the full current Act 1 implementation prompt file

Then inspect the entire repository as it exists after Prompt 29.

## Why this prompt uses a highest-level model

This is the final Act 1 architecture and quality gate before the project begins building Act 2 systems that will add:

- misinformation,
- voter confidence pressure,
- suspicious activity,
- incidents,
- Polling Unit Readiness,
- future infiltration risk,
- eventual counting and major disruption.

This is one of the rare points where a highest-capability review is justified because a poor architecture decision here can compound across every later Act.

Use Claude Opus as the primary reviewer.

Do not use Opus to rewrite code simply for style.

Its job is to evaluate whether the existing system boundaries are strong enough for the next phase.

## Optional GPT-6 Astra second review

Use GPT-6 Astra only if one of the following is true:

- Opus identifies a deep architectural risk and a second independent review would materially reduce risk,
- the proposed refactor is large and touches several critical systems,
- there is unresolved disagreement between earlier model recommendations,
- a difficult cross-system bug remains after Prompt 29,
- the next-step architecture for Act 2 remains genuinely ambiguous.

Do not use Astra merely to duplicate Opus's review.

If Opus produces a clear, convincing architecture assessment, continue without a second premium review.

## Review scope

Perform a final architecture and quality audit of:

- game act/phase state,
- player state,
- difficulty,
- autonomous population,
- voter lifecycle,
- queue,
- NPC movement,
- interactions,
- procedural edge cases,
- civic metrics,
- save/checkpoint,
- reset,
- mobile input,
- performance,
- debug tooling.

## Key question

The review must answer:

> Can we add Act 2 pressure/incident systems without rewriting Act 1?

If the answer is no, identify the smallest structural fixes required now.

## Act 2 requirements that architecture must support

Act 2 will introduce systems such as:

- voter confidence,
- misinformation,
- suspicious activity,
- minor/medium incidents,
- incident escalation,
- player prioritization,
- coordination,
- Polling Unit Readiness.

Act 3 will later introduce:

- polling close,
- counting,
- readiness evaluation,
- threat buildup,
- possible ballot-box-snatching crisis.

Act 4+ will later introduce:

- result transport,
- driving,
- collation,
- verification.

Do not implement these systems now.

Only make sure Act 1 exposes clean seams for them.

## Architecture checks

### 1. Game progression

Verify:

- Act state is authoritative,
- Act 1 completion is explicit,
- Act 2 can begin without resetting the world,
- phase transitions are event-driven or otherwise clean.

### 2. Polling-unit world continuity

After Act 1:

- player remains in world,
- NPCs remain active,
- voters continue behaving naturally,
- officials remain available,
- population director continues.

Act transition must not destroy and rebuild the entire polling unit unnecessarily.

### 3. Difficulty continuity

Difficulty must remain available after Act 1.

Future systems must be able to read the same profile for:

- incident pressure,
- misinformation,
- readiness,
- threat detection,
- later chase difficulty.

Do not create separate difficulty systems per Act.

### 4. Civic metric continuity

Civic Trust / Civic Courage must remain available.

Future readiness should be able to consume relevant signals without directly coupling to UI.

### 5. Interaction extensibility

Verify that future interaction categories can be added:

- misinformation,
- intimidation,
- suspicious behavior,
- incident reporting,
- counting,
- result verification.

If current interaction code is too specific to voter assistance, fix the boundary now.

### 6. NPC extensibility

Verify NPCs can later respond to:

- panic,
- misinformation,
- suspicious activity,
- crowd pressure,
- poll closing,
- counting,
- observation.

Do not implement those behaviors.

Only ensure current state architecture does not block them.

### 7. Population director

Verify the population director can later respond to:

- time,
- poll closing,
- incidents,
- difficulty,
- pressure.

Do not build Election Director yet.

### 8. Event / signal architecture

Future incident chains will require systems to communicate.

Verify there is a clean mechanism for events such as:

- voter helped,
- queue delayed,
- trust changed,
- procedural issue resolved,
- NPC left,
- player voted,
- Act changed.

If communication currently depends on arbitrary module imports or UI callbacks, improve it minimally.

Do not introduce an enterprise event bus unless justified.

### 9. Polling Unit Readiness seam

Do not implement readiness yet.

But identify the inputs later readiness may consume:

- civic trust,
- unresolved incidents,
- crowd stability,
- suspicious-activity response,
- observation coverage.

Ensure future implementation can gather these signals without rewriting Act 1.

### 10. Major-incident seam

Do not implement ballot-box snatching.

Verify only that future major incidents can:

- pause/alter ordinary NPC behaviors,
- introduce hostile NPCs,
- change objectives,
- trigger pursuit,
- later resume/resolve world state.

Do not add hostile code now.

### 11. Save evolution

Verify checkpoint/versioning can later expand to:

- Act 2,
- readiness,
- incidents,
- result recording.

Do not prematurely persist every runtime state.

### 12. Mobile future-proofing

Ensure future incident UI can coexist with:

- movement controls,
- camera controls,
- phone UI,
- interaction prompts.

### 13. Performance headroom

Act 2 will add more active logic.

Assess whether Act 1 currently leaves reasonable headroom.

Identify any system that already scales poorly.

Do not optimize hypothetical problems without evidence.

## Highest-level review output

Claude Opus should first produce:

### Architecture Strengths
### Architecture Risks
### Must-Fix Before Act 2
### Safe to Defer
### Recommended Handoff Contract

Do not edit until this review is complete.

## Implementation

For ordinary approved fixes:
use Gemini 3.8 Flash High.

For difficult approved refactors:
use GPT-6.2 Sol.

Escalate implementation to GPT-6 Astra only when:

- the refactor spans several tightly coupled core systems,
- earlier implementation attempts fail,
- preserving current behavior while restructuring is unusually difficult,
- or the highest-level reviewer explicitly identifies the task as high risk.

Astra should not be used for trivial cleanup.

## Required Act 1 → Act 2 handoff

Define a clear handoff contract.

At minimum:

### Act state
Act 1 becomes complete.

### Player
Remains controllable in the polling-unit world.

### Voting state
Future systems can know:
- player has voted.

They cannot access:
- player's fictional party choice for persuasion/gameplay.

### Difficulty
Remains active.

### Civic metric
Remains active.

### Population
Continues autonomously.

### Interactions
Can continue and accept new Act 2 categories.

### Phone
Can receive future Act 2 messages.

### Save
Can distinguish completed Act 1.

## Final regression run

After any approved fixes:

Run the full Act 1 flow:

- Easy targeted checks,
- complete Medium playthrough,
- Hard targeted checks,
- mobile,
- reset/replay,
- save/resume,
- autonomous NPC activity,
- procedural edge cases.

## Acceptance criteria

Act 1 is officially complete when:

- no must-fix architecture blockers remain,
- the full flow works,
- Easy/Medium/Hard work,
- autonomous simulation continues,
- interactions remain extensible,
- save/reset work,
- mobile works,
- performance is acceptable,
- Act 2 can begin without rewriting Act 1,
- build/tests pass,
- documentation matches implementation.

## Documentation update

If architecture or naming changed during this prompt:

update:

- PROJECT_CONTEXT.md,
- AGENTS.md,
- PRD.md,
- ELECTION_DAY_EXTENDED_GAME_VISION.md

only where necessary to keep them aligned with the actual repository.

## Do not implement

Do not build:

- Act 2 incidents,
- misinformation,
- hostile NPCs,
- combat,
- ballot-box snatching,
- counting,
- result recording,
- driving,
- collation.

This is the final Act 1 gate and handoff.

## Final response format

### Highest-Level Architecture Review
### Must-Fix Items
### Changes Implemented
### Act 1 → Act 2 Handoff Contract
### Regression Verification
### Documentation Updated
### Act 1 Completion Status
```

---

# Model Escalation Guide Going Forward

Use models based on the level of risk, not prestige.

## Level 1 — Routine implementation

**Gemini 3.8 Flash Medium**

Use for:
- ordinary UI,
- config,
- small feature wiring,
- straightforward interactions.

## Level 2 — Complex implementation

**Gemini 3.8 Flash High**

Use for:
- multi-file systems,
- NPC behavior,
- Three.js integration,
- save/reset,
- performance-sensitive gameplay.

## Level 3 — Architecture / diagnosis

**Claude Sonnet**

Use for:
- architecture planning,
- reviews,
- root-cause analysis,
- acceptance audits.

## Level 4 — Strong implementation / rescue

**GPT-6.2 Sol**

Use for:
- hard cross-system bugs,
- difficult refactors,
- implementation after Gemini fails.

## Level 5A — Highest-level architecture / review

**Claude Opus**

Use rarely for:
- major architectural gates,
- deeply coupled system reviews,
- high-risk design decisions,
- resolving ambiguity across several subsystems.

## Level 5B — Highest-level implementation / reasoning

**GPT-6 Astra**

Use rarely for:
- extremely difficult cross-system implementation,
- deep debugging after lower tiers fail,
- high-risk refactors where preserving behavior is critical,
- a second independent expert view when it materially reduces risk.

## Specialist

**Gemini 4 Hydrogen**

Use selectively for:
- spatial/3D reasoning,
- layout,
- camera/geometry relationships,
- environment analysis.

## Micro-task

**GPT-6 Luna**

Use only for:
- mechanical edits,
- tiny helpers,
- simple docs/tests,
- very bounded changes.

## Governing rule

> **Use the least expensive model that is still professionally reliable for the risk level of the task.**

Do not use Opus or Astra simply because they are available.

Use them where a wrong answer would be expensive.
