# AGENTS.md

This file defines how AI coding agents should work in this repository.

## Project Identity

Election Day is a browser-based 3D civic-action game built with Three.js and TypeScript.

The project is NOT primarily an action game.

The process is the game.

Core journey:
Participate → Observe → Protect → Verify → Follow → Stay until declaration.

## Required Reading

Before any substantial change, read:
- PROJECT_CONTEXT.md
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md

If implementing Act 1, also read:
- ACT_1_IMPLEMENTATION_PROMPTS_CHATGPT_CLAUDE.md

## Core Stack

Prefer:
- TypeScript
- Three.js
- Vite
- GLTF / GLB
- Web Audio API
- local browser storage
- Rapier only where it clearly helps

Do not add large frameworks without strong justification.

## Current Development Priority

The current milestone is Act 1: Arrive and Vote.

Act 1 must establish:
- language selection
- basic character customization
- opening motivation
- movement/camera
- polling-unit environment
- queue
- election officials
- accreditation
- ballot receipt
- private voting
- ballot deposit
- handoff into continued civic engagement

Do not prematurely build Act 2+ unless explicitly asked.

## Engineering Principles

### Build reusable systems, not one-off scenes
Prefer abstractions for:
- GameAct
- ElectionPhase
- PollingUnit
- NPC
- Player
- Interaction
- Phone
- ResultRecord
- Verification
- Trust / Civic Courage
- Incident
- GameClock

### Separate rendering from state
Three.js objects should reflect game state, not define it.

### Prefer explicit state machines
Use enums/state machines for:
- act progression
- tutorial
- queue
- NPC behavior
- incident behavior
- player interaction state
- voting state

Avoid scattered booleans when one explicit state is clearer.

### Avoid premature ECS
Use simple TypeScript modules/classes unless real scale demands more.

## Suggested Structure

src/
├── app/
├── core/
├── world/
├── player/
├── camera/
├── npc/
├── interaction/
├── election/
├── phone/
├── results/
├── input/
├── ui/
├── audio/
├── assets/
└── debug/

## Political Neutrality

Use fictional:
- parties
- candidates
- slogans
- logos
- results

Do not encode political persuasion.

Do not personalize political messaging based on the player's fictional ballot choice.

## Player Role

The player is:
- a patriotic citizen,
- politically neutral,
- not a party operative,
- not a police officer.

Later acts may grant fictional observer access where needed.

## Input Rules

Gameplay consumes abstract actions, not raw keyboard keys.

Good:
input.wasPressed("interact")

Avoid raw key handling inside gameplay systems.

This is required for desktop + mobile parity.

## Mobile Rules

Always consider:
- touch target size
- camera drag
- virtual movement controls
- narrow viewport layouts
- accidental browser gestures
- performance

## Performance Rules

Required:
- reuse geometry/materials
- cap active NPC counts
- avoid per-frame allocations
- avoid unnecessary raycasts
- throttle AI where possible
- simple colliders
- limited dynamic shadows
- proper resource disposal

## UI Rules

Keep UI minimal and functional.

Act 1 should only expose what is needed:
- tutorial prompts
- interaction prompts
- language/customization screens
- queue/voting interactions
- basic civic metric if used
- phone/message UI where needed

## Testing Expectations

For each meaningful system:
1. test state transitions
2. test reset/restart
3. verify no duplicate listeners
4. verify mobile path where relevant
5. verify resize
6. verify tab blur/focus
7. verify cleanup

Good unit-test candidates:
- phase transitions
- queue progression
- trust changes
- save/checkpoint validation
- result verification
- timer logic

## Debug Tooling

Useful dev-only controls:
- show markers
- show NPC state
- show act/phase
- force next phase
- reset Act 1
- modify trust/civic courage
- force accreditation
- spawn/remove test NPCs

## Change Discipline

Agents should:
1. read relevant files
2. make the smallest coherent change
3. avoid unrelated refactors
4. run build/tests
5. summarize changed files
6. state assumptions
7. preserve working architecture

## Agent Roles

### Codex
Implementation engineer.
Follow existing architecture.
Make the smallest coherent change.
Run build/tests.
Do not refactor unrelated systems.

### Claude Code
Reviewer / architect.
Inspect first.
Prefer diagnosis and targeted recommendations.
Preserve working systems unless there is a concrete reason to change them.

## Definition of Done for Act 1

Act 1 is complete when:
- language selection works
- character customization works
- movement/camera feel acceptable
- polling unit is readable
- queue works
- accreditation works
- ballot receipt works
- vote selection is private and neutral
- ballot deposit works
- Act 1 completes
- player understands election day continues
- mobile controls work
- restart works without reload
- performance is acceptable
- no major state leaks remain

## Response Format

When implementing a task, conclude with:

### Changed
- files/modules changed

### Behavior
- what now works

### Verification
- tests/builds run

### Remaining
- known limitations / next recommended step
