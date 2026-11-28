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

**Act 1 is complete: Prompts 1–30 are done and committed**, including the final architecture gate (Prompt 30).

Do not rerun them unless a regression specifically requires it.

**Act 2 is in progress** (`ACT_2_IMPLEMENTATION_PROMPTS.md`). Prompts 31 (Act 2 phases), 32 (Polling Unit Readiness foundation), 33 (observation) and 34 (crowd mood) are done; the next task is **Prompt 35** in `ACT_2_IMPLEMENTATION_PROMPTS.md`.

Build on the handoff contract below.

## Act 1 → Act 2 Handoff Contract

- **Act state:** `Act2Entry` (`game.act2`) starts Act 2 once Act 1 is complete and its card has closed (OK or timeout); a run resumed at Act 1 `complete` starts it straight away. It calls `progress.advanceAct()` and nothing else; `act2.events.started` fires once per entry (live or resumed). Act 1 stays `complete` in `game.completion`.
- **Phases:** Act 2 has seven phases in `src/election/acts.ts`: `observe_polling`, `civic_assistance`, `pressure_building`, `incident_response`, `stabilization`, `pre_close`, `complete`. They say what is *dominant*, not a script: the transition table allows the unit to calm down, heat up again, or have an incident from most phases, and procedural cases keep running whatever the phase. Fixed rules: an incident is followed by stabilization or more pressure; Act 2 ends only from `pre_close`. The first entry of each row is the natural forward step (`advancePhase()`). Nothing moves these phases yet; Act 2 systems will, via `progress.transitionToPhase()`. Listeners must check `e.act`, since phase names such as `complete` repeat across acts.
- **Player:** stays in the world and controllable; no screen covers the game.
- **Voting:** read `officials.hasVoted` only. The fictional choice is unreachable after the deposit: not on any event, not in the save, not in memory.
- **Difficulty:** the same `DifficultyService` and profile stay active and locked. Add Act 2 fields to `DifficultyProfile` (`threatDetectionAssistance` and `futureReadinessPressure` are already reserved). No per-act difficulty systems.
- **Civic metric:** `game.civic` stays live (value, `changed` events with reasons). Its reward cap is per run today; Act 2 must give itself a budget rather than assume headroom.
- **Population:** queue, voters, observers and the population director keep running. Steer them through `population.pause/resume`, `arrivalPressure`, `queue.close/reopen`, `civilian.hold/sendHome/walkTo`. A player standing in the lane cannot freeze the line.
- **Interactions:** register new points with their own `onInteract` handler.
- **Phone / messages:** there is no phone module yet; the HUD message line stays available (Act 2's start uses it). The phone arrives as its own service whose messages are i18n keys, with its own HUD zone.
- **Save:** checkpoints carry `act`. Act 2 saves on entry and on every phase change, always as a voted save with no party id; reloading resumes the same Act 2 phase (spawning by the ballot box). A completed Act 1 is `{ act: 'act1_vote', phase: 'complete' }`.
- **Reset:** `game.restart()` works from any act; every new system must clear itself on `progress` `reset`.
- **Polling Unit Readiness (`game.readiness`, `src/election/readiness/`):** separate from Civic Trust; neither feeds the other. Five dimensions (`crowd_stability`, `access_awareness`, `observation_coverage`, `incident_resolution`, `information_quality`), each 0–100, starting at 60 at every difficulty, with a weighted overall `score` and a `band` (fragile < 30 ≤ strained < 50 ≤ steady < 75 ≤ strong). Weights, start values and bands live in `config.readiness`. The only way to change it is `improve(dimension, amount, reason, { once? })` / `degrade(...)`, called by the system that owns the cause; nothing decays or recovers on its own. Difficulty scales each change (`readinessRecoveryMultiplier` / `readinessDegradationMultiplier`) but never moves readiness by itself. Events: `changed`, `bandChanged`, `reset`, `restored`. Saved in Act 2 checkpoints (`readiness` field) on every change; reset with the run. Dev builds show a panel with +/- buttons. No consequences read it yet: infiltration risk, disruption severity, ballot-box-snatching risk and response effectiveness come later, from `snapshot()`.
- **Observation (`game.observation`, `src/election/observation/`):** after voting (Act 2, controls free, no card or help dialogue open) the player can notice trouble by being near it, facing it, for a moment. `ObservationSystem` reads a plain-data `ObservationWorld` (built by `Game.observationWorld()`), runs reusable `ObservationDefinition`s (`detect` + notice line + spoken clues), and emits `noticed` once per situation. Definitions exist for `queue_pressure`, `distressed_voter`, `blocked_access` (closed line, gate jam), `unusual_crowd` and `unattended_problem` (device fault); `misinformation_talk` and `suspicious_loitering` are reserved, with no source yet: the systems that produce them call `observation.register(...)`. Cues by difficulty (profile section 9): people nearby always speak up (once per situation, spaced out); Easy adds a ring marker whenever near and a "you notice" line, Medium a brief marker and line once noticed, Hard neither (14/10/7 m reach, 0.4/1.0/1.8 s look time). No new HUD, no buttons, never pauses. Not saved, reset with the run. It does not change readiness or Civic Trust yet; the `noticed` event is the hook for `observation_coverage`.
- **Crowd mood (`game.mood`, `src/election/mood/`):** the crowd's short-term feeling: `calm`, `concerned`, `frustrated`, `anxious`, `panicked`. Separate from Civic Trust and Readiness (neither reads or writes it) and deliberately not a score: one internal 0–100 intensity that always drifts back toward calm, is never saved or totalled, and starts calm when Act 2 begins and on reset. Active only in Act 2, so Act 1 behaves as before (calm's effects row is neutral and rolls no dice). Inputs: continuous pressures sampled from the world (`CrowdMoodSample`: stalled line, closed line, a delayed desk, a long line), each pushing only up to its own ceiling, and one-off events through `mood.apply(kind)`: `rumor`, `argument`, `disorder` (no source yet; the systems for them will call `apply`), `line_cutoff`, `case_ignored`, `grumble` (the existing delay mood), `assistance_success` and `reassurance` (officials restoring the line). Effects (table `crowdMoodEffects.ts`): mood lines and faster chatter, more fidgeting in `QueueView`, post-vote choices re-drawn with the mood's weights (frustrated crowds gather and stay, anxious/panicked ones leave sooner), a chance that a voter who is not yet in the line turns back at the gate (never anyone in the line), lingering time, and a cooperation factor passed to the cases' pressure. Difficulty (profile section 10) scales speed and spread only: Easy degrades 0.6x and recovers 1.5x, Hard degrades 1.4x, recovers 0.7x and spreads 1.6x. Spread between people deepens a mood that already exists, up to a cap, and never starts one. Tuning lives in `config.mood`. Panic needs real disorder or stacked events; waiting alone tops out at anxious.
- **Readiness inputs (to wire in later prompts):** `scenarios.snapshot().active` (unresolved cases → incident_resolution), `population.getSnapshot()` (observers → observation_coverage; crowd → crowd_stability), the queue snapshot, and future rumour/suspicious-activity systems (information_quality, access_awareness). All readable without the UI.

### Known gaps for Act 2 to design (not blockers)
- HUD cards use fixed pixel offsets, and `InteractionPrompt` is a single message slot on `setTimeout`. Act 2 needs layout zones and a priority notice queue before adding incident UI.
- Obstacle and avoidance lists come only from the queue's civilians; hostile or other non-voter NPCs must be added to them.
- There is no objective system; the tutorial prompt and messages stand in for one.
- `Game.ts` is the composition root (~1,100 lines). Wire Act 2 in its own module rather than growing it.
- The population director's NPC ids can collide if `civilianCount` > 3 (latent; the config uses 3).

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

The repository contains:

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
- checkpoint/resume (records the act),
- mobile UX review,
- Easy / Medium / Hard difficulty profiles,
- performance, reset/replay hardening, acceptance audit, polish,
- Act 1 → Act 2 handoff (table-driven acts/phases; see the contract above).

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
