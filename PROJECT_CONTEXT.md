# PROJECT_CONTEXT.md

## Read This First

This file is the fastest orientation document for any coding agent working on Election Day.

Detailed sources of truth:

- `PRD.md`
- `ELECTION_DAY_EXTENDED_GAME_VISION.md`
- `AGENTS.md`
- `ACT_1_IMPLEMENTATION_PROMPTS_CURRENT.md`

## Current Status

The current milestone is:

> **Act 1 — Arrive and Vote**

**Prompts 1–28 are already completed and committed.**

Do not rerun them unless a regression specifically requires it.

The next implementation task is:

> **Prompt 29 — Act 1 Polish, Game Feel, and Cohesion Pass**

## Product Identity

Election Day is a browser-based 3D Nigerian civic-action game.

It is not primarily a brawler.

Core journey:

> Participate → Observe → Protect → Coordinate → Verify → Follow → Stay until declaration.

Tagline:

> **CAST YOUR VOTE. FOLLOW THE RESULT. STAY UNTIL IT COUNTS.**

## Important Design Evolution

Earlier concepts emphasized fighting thugs across multiple polling units.

That is no longer the correct interpretation.

The game now emphasizes:

- autonomous civic life,
- procedural realism,
- social coordination,
- voter confidence,
- information quality,
- observation,
- readiness,
- selective action,
- result continuity.

Combat/action still exists, but as occasional consequence-driven gameplay.

## Current Act 1 Systems

By the end of Prompt 24, the repository should already contain or have worked through:

- app/game foundation,
- act/phase state,
- language,
- appearance,
- polling-unit blockout,
- tutorial,
- voter queue,
- civilian voter lifecycle,
- election officials,
- accreditation,
- ballot receipt,
- private vote,
- ballot deposit,
- post-vote continuation,
- autonomous population,
- NPC routing/collision/queue-order fixes,
- ambience/chatter,
- voter assistance interactions,
- INEC-inspired procedural edge cases,
- civic metric hooks,
- checkpoint/resume,
- mobile UX review.

## Next Act 1 Work

Remaining work begins with:

### Prompt 25
Easy / Medium / Hard difficulty profiles.

Then:
- performance,
- reset/replay hardening,
- acceptance audit,
- polish,
- Act 2 handoff.

## Difficulty Philosophy

Difficulty affects:

- guidance,
- escalation,
- event frequency/overlap,
- NPC cooperation,
- trust consequences,
- recovery,
- timing,
- warning clarity.

Difficulty does NOT change factual election procedure.

### Easy
Guided and forgiving.

### Medium
Default intended experience.

### Hard
High-pressure systemic experience.

## Autonomous Polling Unit

The polling unit must function without the player.

NPCs:
- arrive,
- queue,
- vote,
- leave,
- observe,
- socialize,
- stand alone.

The player is one participant, not the simulation trigger.

## INEC-Inspired Edge Cases

Act 1 can include simplified situations such as:

- wrong polling unit,
- fingerprint failure / facial fallback,
- priority/accessibility assistance,
- spoiled ballot,
- phone/device privacy issue,
- queue cutoff,
- BVAS delay/malfunction.

Use official guidance as inspiration.

Do not present the game as legal advice.

## Civic Metrics

### Civic Trust / Civic Courage
Represents public cooperation/confidence.

### Polling Unit Readiness
Planned for later Act 2/3.
Represents organizational resilience and helps determine future major-incident risk/severity.

Do not call it a credit score.

## Future Major Crisis: Ballot-Box Snatching

This is part of the intended game but is not an Act 1 requirement.

It should be conditional.

Probability/severity should depend on:
- readiness,
- difficulty,
- unresolved incidents,
- suspicious-activity response,
- coordination quality.

Good performance should allow prevention.

Poor performance may produce:
- infiltration,
- snatching,
- pursuit,
- recovery,
- return,
- integrity review.

The player must not be rewarded for deliberately mismanaging the polling unit just to access action.

## Stimulation Model

The game should mix:

- constant ambient life,
- micro-events,
- medium incidents,
- rare crises,
- quiet atmospheric stretches,
- intellectual/result-verification tension.

Do not make every minute a fight.

## Technical Stack

- TypeScript
- Three.js
- Vite
- GLTF/GLB
- browser persistence
- lightweight collision
- mobile browser support

## Model Workflow

Quality first, cost second.

### Architecture / diagnosis
Claude Sonnet via Claude Code

### Primary implementation
Gemini 3.8 Flash Medium/High via Antigravity

### Difficult implementation / rescue
GPT-6.2 Sol via Codex

### Rare highest-level architecture/review
Claude Opus

### Rare highest-level implementation/reasoning
GPT-6 Astra

### Spatial/3D specialist
Gemini 4 Hydrogen selectively

### Micro-edits only
GPT-6 Luna

## Working Rule

When a task arrives:

1. inspect current repo,
2. adapt to actual files,
3. do not assume earlier structure,
4. complete the feature,
5. build/test,
6. fix recoverable issues,
7. commit one stable unit of work.

## Most Important Product Principle

> The process is the game.


## Premium Model Escalation

Claude Opus and GPT-6 Astra are available, but should be used selectively.

### Claude Opus
Reserve for rare, high-stakes architecture and review tasks.

Examples:
- final Act architecture gates,
- deeply coupled system reviews,
- resolving major design ambiguity.

### GPT-6 Astra
Reserve for rare, high-complexity implementation/reasoning tasks.

Examples:
- cross-system bugs unresolved by lower tiers,
- risky refactors,
- difficult second-opinion reasoning.

The goal is professional reliability, not maximum model usage.
