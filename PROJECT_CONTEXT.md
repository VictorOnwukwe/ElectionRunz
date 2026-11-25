# PROJECT_CONTEXT.md

## Read This First

This file is the fastest orientation document for Codex, Claude Code, and any other coding agent working on this repository.

For detailed requirements, also read:
- PRD.md
- ELECTION_DAY_EXTENDED_GAME_VISION.md
- AGENTS.md

For the current implementation sequence, read:
- ACT_1_IMPLEMENTATION_PROMPTS_CHATGPT_CLAUDE.md

## What We Are Building

Election Day is a browser-based 3D Nigerian civic-action game.

It is not primarily a brawler.

The player's journey begins with voting and continues until the final election result is declared.

The core idea is:

> Cast your vote. Follow the result. Stay until it counts.

## Current Design Direction

Earlier versions of the concept emphasized fighting thugs across 10 polling units.

That is no longer the correct product interpretation.

Action remains in the game, but the central gameplay is now:

- participation
- observation
- voter confidence
- misinformation
- civic assistance
- result recording
- result verification
- transport following
- collation
- staying through final declaration

## Core Journey

Act 1 — Arrive and Vote
Act 2 — Remain Engaged at Polling Unit
Act 3 — Stay for the Count
Act 4 — Follow the Result
Act 5 — Collation
Act 6 — Higher Collation
Act 7 — Final Declaration

## Current Milestone

We are currently implementing:

> Act 1 — Arrive and Vote

Do not build later acts unless explicitly requested.

## Act 1 Goal

Act 1 should prove:

- language selection
- character customization
- opening motivation
- third-person movement
- third-person camera
- polling unit environment
- voter queue
- election officials
- accreditation
- ballot receipt
- private fictional voting
- ballot deposit
- Act 1 completion
- transition into continued civic engagement

## Technical Stack

Use:
- Three.js
- TypeScript
- Vite
- GLTF / GLB
- Web Audio API
- local browser storage
- lightweight collision
- Rapier only if useful

Target:
- desktop browser
- mobile browser

## Performance Philosophy

Mobile matters from day one.

Prefer:
- simple colliders
- limited active NPCs
- shared materials
- reused geometry
- instancing
- compressed assets
- limited shadows
- explicit cleanup

## Political Rules

All parties and candidates are fictional.

Never:
- advocate for a real political actor,
- use the player's fictional vote to personalize political messaging,
- turn the game into partisan persuasion.

## Player Role

The player is an ordinary patriotic citizen.

Later, where required for collation access inside the fictional world, the player may also have recognized observer status.

They are not:
- a police officer,
- a party operative,
- an election official.

## Combat

Combat is not the main loop.

If implemented later, it should be:
- rare
- non-lethal where possible
- contextual
- consequential

The player should often solve problems through:
- information
- observation
- civic help
- reporting
- avoiding escalation

## Phone

The phone will eventually be a major system.

Likely modules:
- polling status
- observer-friend messages
- recorded results
- verification
- incident reporting
- rumor verification

Language options:
- English
- Nigerian Pidgin

## Result Integrity

A defining mechanic is result continuity.

The player records a PU result.

Later, the player compares the same PU result at collation.

Possible statuses:
- Match
- Pending
- Discrepancy
- Unverified

This is central to the long-term game.

## Model Workflow

Use the existing subscriptions first.

### Default implementation
GPT-6 Luna via Codex

### Architecture / review
Claude Sonnet via Claude Code

### Difficult implementation escalation
GPT-6.2 Sol via Codex

### Lightweight copy/review
Claude Haiku via Claude Code

Do not use multiple models redundantly.

Preferred workflow:
1. Codex/Luna implements
2. human tests
3. Claude reviews only when needed
4. Codex/Luna fixes
5. Sol only for difficult implementation

## Agent Roles

Codex:
Implementation engineer.

Claude Code:
Reviewer / architect.

## Git Discipline

Each prompt in ACT_1_IMPLEMENTATION_PROMPTS_CHATGPT_CLAUDE.md includes a recommended commit message.

Work one prompt at a time.

Do not batch many prompts into one large commit.

## Important Product Principle

When deciding whether to build a feature, ask:

> Does this help the player understand, experience, protect, verify, or follow the election process?

If not, postpone it.

The process is the game.
