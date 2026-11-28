# AGENTS.md

This file defines how AI coding agents should work in this repository.

## Required Reading

Before substantial changes, read:

1. `PROJECT_CONTEXT.md`
2. `PRD.md`
3. `ELECTION_DAY_EXTENDED_GAME_VISION.md`
4. the relevant section of `ACT_1_IMPLEMENTATION_PROMPTS_CURRENT.md`

## Current Status

Act 1 (Prompts 1–30) is complete, including the final architecture gate and the Act 1 → Act 2 handoff.

Do not rerun them wholesale.

Act 2 is in progress: follow `ACT_2_IMPLEMENTATION_PROMPTS.md` (Prompts 31–34 done; next is Prompt 35), built on the handoff contract in `PROJECT_CONTEXT.md`.

## Project Identity

Election Day is a browser-based Nigerian civic-action game.

It is not primarily an action game.

Core philosophy:

> The process is the game.

## Core Stack

Prefer:

- TypeScript
- Three.js
- Vite
- GLTF/GLB
- Web Audio API
- browser persistence
- lightweight collision

Do not introduce large dependencies without clear need.

## Architecture Principles

### One source of truth

Gameplay state must not be inferred from:
- mesh positions alone,
- UI state,
- animation state.

Use explicit state.

### State separate from rendering

Three.js objects reflect state.

They do not own core election/business logic.

### Reusable systems

Prefer reusable modules for:

- Act/phase state,
- polling-unit configuration,
- population director,
- NPC voter lifecycle,
- queue,
- interaction framework,
- civic metrics,
- difficulty profile,
- phone,
- result record,
- verification,
- incident framework.

### Avoid premature abstraction

Do not build:
- generic workflow engines,
- giant ECS architecture,
- city-wide simulation,
unless actual requirements demand it.

## Difficulty

Difficulty must be configuration-driven.

Levels:

- Easy
- Medium
- Hard

Difficulty may influence:

- hint strength,
- escalation speed,
- incident rate,
- event overlap,
- NPC cooperation,
- trust loss/recovery,
- timing,
- future threat/readiness pressure.

Difficulty must NOT change factual election procedure.

Avoid scattered:

```ts
if (difficulty === "hard")
```

through unrelated systems.

Use a typed profile/service.

## Autonomous NPC Rule

NPC polling activity must not depend on player actions.

The world continues if the player:
- waits,
- leaves queue,
- has not yet voted,
- already voted.

## NPC Movement Rule

NPCs must:
- respect walls,
- use configured entrances,
- respect queue order,
- treat player as queue occupant,
- avoid visible overlap/clipping where practical.

Prefer:
- waypoints,
- simple collision,
- slot reservation,
over heavy navigation.

## Interaction Rule

Interactions are extensible.

Do not hard-code every interaction inside NPC classes.

Use reusable definitions/categories and trigger conditions.

Interactions must not freeze autonomous simulation unless the scenario logically affects the whole process.

New interaction kinds register an `InteractionPoint` with their own `onInteract` handler. Do not add branches to the Act 1 `interacted` switch in `Game.ts`.

## INEC-Inspired Procedure

Where official election procedure is represented:

- keep it simplified,
- use current official guidance,
- do not invent certainty where guidance is unclear,
- let fictional officials make procedural decisions,
- do not expose/store sensitive voter data.

## Political Neutrality

Use fictional:
- parties,
- candidates,
- logos,
- results.

Never personalize political persuasion based on the player's fictional vote.

The choice is readable only through `officials.ballot.selectedPartyId`, and only between marking and deposit (for the mid-booth checkpoint). No event carries it, and nothing keeps it after the deposit. Later systems use `officials.hasVoted` only.

## Civic Metrics

Current/near-term:

- Civic Trust / Civic Courage.

Act 2:

- Observation (`ObservationSystem`): a new kind of issue is a new `ObservationDefinition` registered with it, not new checks in `Game`. Cues only point at things that are really happening; no detective vision, no X-ray, no always-on overlays; Hard relies on the people and the surroundings. It never pauses the simulation.
- Crowd mood (`CrowdMood`): short-term and self-settling. Do not accumulate it, save it, or turn it into a score, and do not let it touch Civic Trust or Readiness. Report new causes with `mood.apply(kind)` or the world sample; add effects to `crowdMoodEffects.ts`. Mood may nudge how voters behave, never election procedure, and never affects anyone already in the line. Difficulty scales rates only.
- Polling Unit Readiness (`PollingUnitReadiness`), separate from Civic Trust. Change it only with `improve` / `degrade` and a reason, from the system that owns the cause. No automatic decay, and difficulty only scales changes: it must never lower readiness by itself.

Readiness should later influence:
- infiltration risk,
- severity of disruption,
- ballot-box crisis probability,
- prevention success.

Do not implement future systems before their prompt.

## Major Incident Design

Ballot-box snatching is intended later.

It should be:
- conditional,
- consequence-driven,
- preventable by good coordination,
- more severe under poor readiness / higher difficulty.

Do not randomly guarantee it.

## Input

Gameplay consumes semantic actions.

Avoid raw keyboard checks inside gameplay logic.

## Mobile

Always consider:

- touch target size,
- virtual controls,
- camera drag,
- modal/input conflicts,
- orientation,
- performance.

## Performance

Prefer:

- shared geometry/materials,
- bounded populations,
- low-frequency directors,
- event-driven logic,
- limited shadows,
- object reuse,
- proper disposal.

## Reset / Replay

Every system must support clean reset.

No:
- duplicate listeners,
- duplicate timers,
- stale reservations,
- leaked Three.js resources,
- stranded NPC state.

Difficulty-specific state must reset correctly.

Reset works from any act: systems clear themselves on the `progress` `reset` event (`Game.restart()`).

## Save / Persistence

Persist only what is needed.

Currently:
- language,
- appearance,
- difficulty,
- checkpoint data.

Do not persist fictional political preference longer than required.

Checkpoints record their `act`. A later act widens `act` and adds its own fields; saves with no `act` are Act 1, and saves from an unknown act are dropped, not misread.

## Acts and Phases

`src/election/acts.ts` holds every act's phases and transitions as tables (Acts 1 and 2 have phases). To give an act phases, add its rows there; `ActStateMachine` needs no change. Phase names repeat across acts (`complete`), so `phaseChanged` listeners check `e.act`. Act 2 phases describe what is dominant; incidents are not phases and may happen in any of them. Entering an act starts in its first phase (or `null` if it has none). Never gate a system's `update` on Act 1 phases unless it is Act 1 procedure.

## Agent Responsibilities

### Claude Sonnet
Default architect/reviewer/diagnostician.

Use for normal architecture, code review, root-cause analysis, and acceptance work.

### Gemini 3.8 Flash
Primary implementation engineer.

Use Medium for routine feature work and High for multi-file/gameplay systems.

### GPT-6.2 Sol
Strong implementation/rescue.

Use for difficult cross-system implementation or when Gemini fails meaningfully.

### Claude Opus
Rare highest-level architecture/review model.

Use only for:
- final architecture gates,
- deeply coupled system review,
- high-risk design decisions,
- resolving difficult ambiguity across several systems.

Do not use Opus for routine reviews.

### GPT-6 Astra
Rare highest-level implementation/reasoning model.

Use only for:
- exceptionally difficult cross-system bugs,
- high-risk refactors,
- implementation failures that remain unresolved after Sol,
- second-opinion reasoning where the risk justifies it.

Do not use Astra for routine coding.

### Gemini 4 Hydrogen
Selective spatial/3D specialist.

Use for scene layout, camera/geometry relationships, and spatial reasoning when useful.

### GPT-6 Luna
Micro-edits only.

Use for small mechanical changes, tiny helpers, simple tests, and docs.

## Agent Behavior

Agents must:

1. inspect actual current files,
2. adapt to repository changes,
3. not stop at recoverable patch mismatch,
4. make smallest coherent change,
5. run build/tests,
6. fix introduced errors,
7. report remaining limitations.

## Completion Report Format

### Changed
### Behavior
### Verification
### Remaining


## Highest-Level Escalation Rule

Do not escalate based on task size alone.

Escalate based on **risk and uncertainty**.

Use Claude Opus or GPT-6 Astra only when at least one is true:

- a wrong architectural choice would create significant downstream rework,
- multiple core systems are tightly coupled,
- lower-tier models disagree materially,
- a difficult implementation has failed repeatedly,
- preserving current behavior through a large refactor is unusually risky.

Preferred order:

```text
Routine implementation
→ Gemini 3.8 Flash Medium

Complex implementation
→ Gemini 3.8 Flash High

Architecture / diagnosis
→ Claude Sonnet

Hard implementation rescue
→ GPT-6.2 Sol

Highest-level architecture / review
→ Claude Opus

Highest-level implementation / second expert
→ GPT-6 Astra
```

Opus and Astra are exceptional tools, not defaults.
