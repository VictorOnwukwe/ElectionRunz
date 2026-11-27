# AGENTS.md

This file defines how AI coding agents should work in this repository.

## Required Reading

Before substantial changes, read:

1. `PROJECT_CONTEXT.md`
2. `PRD.md`
3. `ELECTION_DAY_EXTENDED_GAME_VISION.md`
4. the relevant section of `ACT_1_IMPLEMENTATION_PROMPTS_CURRENT.md`

## Current Status

Prompts 1–24 of Act 1 are completed.

Do not rerun them wholesale.

Next task:

> Prompt 25 — difficulty system.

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

## Civic Metrics

Current/near-term:

- Civic Trust / Civic Courage.

Future:

- Polling Unit Readiness.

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

## Save / Persistence

Persist only what is needed.

Currently:
- language,
- appearance,
- difficulty,
- checkpoint data.

Do not persist fictional political preference longer than required.

## Agent Responsibilities

### Claude Sonnet
Architect/reviewer/diagnostician.

### Gemini 3.8 Flash
Primary implementation engineer.

### GPT-6.2 Sol
Strong implementation/rescue.

### Gemini 4 Hydrogen
Selective spatial/3D reasoning.

### GPT-6 Luna
Micro-edits only.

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
