# Election Day — Act 2 Implementation Prompts
## Remain Engaged at the Polling Unit
## Professional Multi-Model Workflow

## Current Project Status

**Act 1 is complete through Prompt 30.**

Do not rebuild Act 1 unless a regression requires it.

The next milestone is:

> **Act 2 — Remain Engaged at the Polling Unit**

Act 2 begins after the player has cast their vote and remains at the polling unit.

The gameplay focus becomes:

- observation,
- voter confidence,
- misinformation,
- suspicious behavior,
- incident prioritization,
- civic coordination,
- process continuity,
- pressure accumulation,
- Polling Unit Readiness.

---

# Model Routing

## Primary implementation
**Gemini 3.8 Flash Medium / High via Antigravity**

## Architecture / diagnosis
**Claude Sonnet via Claude Code**

## Strong implementation / rescue
**GPT-6.2 Sol via Codex**

## Rare highest-level architecture
**Claude Opus**

## Rare highest-level implementation / reasoning
**GPT-6 Astra**

## Spatial/3D specialist
**Gemini 4 Hydrogen**

## Micro-edits
**GPT-6 Luna**

Use the least expensive model that is still professionally reliable for the risk of the task.

---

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

# Prompt 35 — Add Rumor / Misinformation Framework

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add misinformation and rumor framework`

```text
Inspect interactions, phone, chatter, Civic Trust, mood, and difficulty.

Create a reusable misinformation framework.

Each rumor should support:

- id,
- claim,
- source type,
- truth status,
- spread rate,
- affected NPC group,
- verification method,
- correction method,
- consequences,
- difficulty modifiers,
- repeat/cooldown policy.

Player actions:

- ignore,
- investigate,
- verify,
- correct.

Rumors should spread through nearby social groups rather than instantly affecting the entire polling unit.

Difficulty:

Easy:
- slower spread,
- clearer verification guidance.

Medium:
- baseline.

Hard:
- faster spread,
- less obvious verification path.

Do not use real current political rumors, parties, or live election claims.

Acceptance:
one test rumor works end-to-end.

Run tests/build.
```

---

# Prompt 36 — Implement First Three Misinformation Incidents

**Model:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add first polling unit misinformation incidents`

```text
Using the rumor framework, implement three fictional incidents.

1. “Voting has stopped”
A local claim says voting has ended permanently.
Correct play:
verify with official/process state and correct the affected group.

2. “This queue will not be allowed to finish”
Creates anxiety among waiting voters.
Correct play:
verify current polling status and communicate accurate in-game guidance.

3. “BVAS is down everywhere”
A local delay is exaggerated into a broader unsupported claim.
Correct play:
distinguish the local problem from the unsupported wider claim.

Requirements:

- limited initial audience,
- spread if ignored,
- verification path,
- correction path,
- Civic Trust/mood/readiness effects,
- difficulty-sensitive spread,
- debug triggers,
- no real-world election claims.

Run tests/build.
```

---

# Prompt 37 — Add Incident Framework and Concurrent Prioritization

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add polling unit incident framework`

```text
Create a reusable incident framework.

Incident fields should support:

- id,
- category,
- severity,
- status,
- location,
- involved NPCs,
- start time,
- escalation timer,
- resolution paths,
- failure consequences,
- readiness impact,
- trust impact,
- difficulty modifiers.

Suggested statuses:

- pending
- active
- escalating
- resolving
- resolved
- failed

Allow multiple issues within limits.

Easy:
usually one issue.

Medium:
occasional overlap.

Hard:
more frequent overlap.

Do not build the Election Director yet.
Do not add combat or ballot-box snatching.

Acceptance:
at least two non-hostile incidents can coexist without corrupting state/UI.

Run tests/build.
```

---

# Prompt 38 — Add Queue Dispute and Access Obstruction Incidents

**Model:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add queue dispute and access incidents`

```text
Implement two incidents using Prompt 37.

A. Queue dispute
Possible causes:
- crowding,
- frustration,
- perceived queue jumping.

Player can:
- observe,
- clarify order,
- help de-escalate.

Effects:
- local mood,
- trust,
- throughput.

B. Access obstruction
A group/object/crowd blocks a path.

Player can:
- ask people to move,
- redirect flow,
- restore access.

Effects:
- arrivals,
- readiness,
- mood.

No combat.
No police powers.
Difficulty affects escalation/cooperation.

Run tests/build.
```

---

# Prompt 39 — Add Temporary Accreditation Delay Incident

**Model:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add accreditation delay incident`

```text
Implement a temporary accreditation/process delay.

Behavior:

- accreditation pauses,
- queue persists,
- officials communicate delay,
- frustration rises gradually,
- rumor risk may rise,
- process later resumes.

Player may:
- reassure,
- reduce confusion,
- correct misinformation,
- help preserve queue order.

Player does NOT repair equipment.

Difficulty:

Easy:
- shorter delay,
- clearer guidance.

Hard:
- more uncertainty,
- faster frustration,
- greater rumor pressure.

Acceptance:
pause/resume works without losing queue state.

Run tests/build.
```

---

# Prompt 40 — Add Suspicious Activity Framework

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add suspicious activity awareness framework`

```text
Introduce future threat buildup without implementing a major attack.

Suspicious behavior examples:

- unfamiliar people lingering near gate,
- repeated motorcycle pass,
- person observing officials instead of queueing,
- coordinated phone behavior,
- repeated movement between entrances.

Requirements:

- behavior-based suspicion only,
- suspicion level,
- observation window,
- acknowledgement/report action,
- readiness effect,
- difficulty-sensitive cue strength.

Difficulty:

Easy:
strong hints.

Medium:
partial cues.

Hard:
mostly environmental clues.

Do not label someone a thug immediately.
Do not profile based on ethnicity, clothing, or protected traits.
Do not add combat.

Acceptance:
at least two suspicious-behavior scenarios can be observed and reported/acknowledged.

Run build.
```

---

# Prompt 41 — Connect Suspicious Activity to Prevention and Readiness

**Model:** Gemini 3.8 Flash High

**Commit message:**  
`feat: connect suspicious activity to polling unit readiness`

```text
Make early awareness matter.

If player notices/responds appropriately:

- readiness improves or avoids degradation,
- observation coverage improves,
- future threat potential is reduced.

If ignored:

- readiness may degrade,
- suspicious behavior persists,
- future risk increases.

Important:
prevention must feel rewarding.

Provide restrained feedback such as:

- suspicious activity reported,
- observation coverage improved,
- potential disruption deterred.

Do not implement the major attack yet.

Run tests/build.
```

---

# Prompt 42 — Add Pressure Accumulation and Incident Chaining

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add polling pressure and incident chaining`

```text
Create a lightweight pressure model.

Suggested domains:

- crowd_pressure
- information_pressure
- process_pressure
- security_attention_pressure

Example chain:

accreditation delay
→ queue grows
→ frustration rises
→ queue dispute becomes more likely
→ attention shifts
→ suspicious activity becomes easier to miss

Requirements:

- bounded values,
- configurable thresholds,
- event-driven updates,
- debug visibility,
- no single deterministic chain,
- difficulty-sensitive escalation.

Do not build Election Director yet.
Do not guarantee a major crisis.

Acceptance:
at least one causal incident chain works without hard-coded sequencing.

Run tests/build.
```

---

# Prompt 43 — Extend Phone for Act 2 Alerts and Verification

**Model:** Gemini 3.8 Flash Medium

**Commit message:**  
`feat: add act 2 phone alerts and verification flow`

```text
Extend the phone system for:

- incident alerts,
- rumor verification,
- observer/friend messages,
- polling-status updates,
- suspicious-activity notes.

Language:
English / Nigerian Pidgin.

Difficulty:

Easy:
more explanatory alerts.

Medium:
concise alerts.

Hard:
fewer direct instructions.

Requirements:

- fictional in-game data only,
- no real reporting endpoint,
- no live election data,
- avoid alert spam.

Run build.
```

---

# Prompt 44 — Add Dynamic Civilian Reactions to Incidents

**Model:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add dynamic civilian incident reactions`

```text
Use local mood, social groups, and incidents.

Examples:

- small crowd gathers around a dispute,
- nearby voters comment on a delay,
- anxious voters hesitate,
- corrected rumor settles a group,
- observers move toward relevant area.

Requirements:

- not every NPC reacts,
- distance/group membership matters,
- reactions remain lightweight,
- difficulty affects intensity,
- polling continues where appropriate.

Do not add panic stampedes.

Run build/performance check.
```

---

# Prompt 45 — Add Voter Departure and Return Decisions

**Model:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add voter confidence departure decisions`

```text
Use local mood, trust, pressure, waiting time, rumor exposure, and difficulty.

Allow some voters to:

- remain,
- hesitate,
- leave,
- return later if reassured.

Do not make departure purely random.

Difficulty:

Easy:
fewer departures,
higher return chance.

Hard:
earlier departure,
lower return chance.

Do not morally blame voters for leaving confusing/unsafe situations.

Acceptance:
at least one leave/return sequence works without corrupting queue state.

Run tests/build.
```

---

# Prompt 46 — Add Act 2 Micro-Event Scheduler

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add act 2 micro event scheduler`

```text
Create a lightweight cadence scheduler.

This is NOT the Election Director.

Responsibilities:

- create quiet windows,
- avoid event spam,
- respect difficulty,
- respect active incident cap,
- choose from eligible micro-events,
- avoid immediate repetition.

Event categories:

- assistance,
- procedural,
- rumor,
- social,
- process delay,
- suspicious observation.

Difficulty:

Easy:
more quiet time.

Medium:
balanced.

Hard:
shorter quiet windows and more overlap.

Do not schedule major crises.

Acceptance:
a 10–15 minute Act 2 run has varied pacing and real quiet periods.

Run build.
```

---

# Prompt 47 — Add Act 2 Time Progression and Pre-Close Atmosphere

**Model:** Gemini 3.8 Flash Medium

**Commit message:**  
`feat: add act 2 time and pre close atmosphere`

```text
Extend visible time progression through Act 2.

Use:

- light/sun change,
- ambience,
- crowd composition,
- fatigue cues,
- reduced arrivals near pre-close,
- changing chatter.

Do not close polls yet.

Difficulty must not change actual election-clock rules.

Keep values configurable and mobile-friendly.

Run build.
```

---

# Prompt 48 — Add Pre-Close Readiness Evaluation and Act 3 Snapshot

**Architecture:** Claude Sonnet  
**Implementation:** Gemini 3.8 Flash High

**Commit message:**  
`feat: add pre close polling readiness evaluation`

```text
At the end of Act 2, generate a structured snapshot for Act 3.

Evaluate:

- Civic Trust,
- Polling Unit Readiness,
- unresolved incidents,
- suspicious activity,
- local mood,
- information quality,
- difficulty.

Example concept:

interface PreCountPollingState {
  civicTrust: number;
  readiness: number;
  unresolvedIncidentCount: number;
  suspiciousActivityLevel: number;
  crowdMood: string;
  difficulty: DifficultyLevel;
}

Adapt to existing architecture.

Do NOT determine ballot-box-snatching outcome yet.

Acceptance:
Act 3 can read a clean controlled snapshot of end-of-polling conditions.

Run tests/build.
```

---

# Prompt 49 — Harden Act 2 Performance, Reset, and Persistence

**Model:** Gemini 3.8 Flash High

**Review:** Claude Sonnet if cross-system issues emerge.

**Commit message:**  
`perf: harden act 2 simulation and persistence`

```text
Audit:

- incident cleanup,
- rumor cleanup,
- timers,
- social reactions,
- suspicious activity,
- readiness,
- local mood,
- scheduler,
- save/checkpoint,
- mobile FPS,
- reset/replay,
- Easy/Medium/Hard.

Test:

- several Act 2 resets,
- save/resume,
- long-running simulation,
- no duplicate timers/events,
- no stale NPC states,
- performance caps.

Fix material issues only.

Run tests/build.
```

---

# Prompt 50 — Act 2 Final Acceptance and Architecture Gate

**Primary model:** Claude Opus via Claude Code

**Secondary highest-level review:** GPT-6 Astra only if justified.

**Implementation fixes:** Gemini 3.8 Flash High → GPT-6.2 Sol → GPT-6 Astra only if necessary.

**Commit message:**  
`test: complete act 2 acceptance audit`

```text
Read all core project docs and inspect the full repository.

This is the final Act 2 gate.

## Why Opus is justified

Act 2 now contains the first deeply systemic gameplay:

- misinformation,
- concurrent incidents,
- local mood,
- readiness,
- pressure,
- suspicious activity,
- dynamic pacing.

These systems directly feed Act 3 counting and future major-crisis logic.

## Required Act 2 experience

Verify:

1. Act 2 starts cleanly after voting.
2. Polling continues autonomously.
3. Player can observe issues.
4. Civic Trust persists.
5. Polling Unit Readiness exists.
6. Local mood changes.
7. Misinformation can emerge.
8. Player can verify/correct rumors.
9. Incidents can overlap within difficulty limits.
10. Queue/access/process incidents work.
11. Accreditation delay pauses/resumes safely.
12. Suspicious activity can be noticed.
13. Prevention affects readiness.
14. Unresolved issues affect pressure.
15. Civilians react socially.
16. Some voters may leave/return.
17. Quiet periods exist.
18. Time moves toward pre-close.
19. Act 2 generates a clean Act 3 snapshot.
20. Polling-unit continuity remains intact.

## Difficulty

Easy:
guided, calmer, forgiving.

Medium:
intended baseline.

Hard:
less guidance, faster escalation, more overlap, stronger consequences.

Election procedure remains identical.

## Architecture audit

Verify:

- incidents are not hard-coded into Act state,
- readiness is not owned by UI,
- pressure is bounded,
- rumor framework is extensible,
- scheduler has not become a bloated Election Director,
- Act 3 can consume the snapshot cleanly.

## GPT-6 Astra second opinion

Use Astra only if:

- Opus identifies a serious unresolved architecture problem,
- a high-risk refactor is required,
- lower-tier fixes fail,
- or a second independent expert view materially reduces risk.

Do not duplicate review unnecessarily.

## Final report

### Acceptance Checklist
### Architecture Strengths
### Must-Fix Issues
### Difficulty Verification
### Performance / Mobile
### Act 2 → Act 3 Handoff
### Act 2 Completion Status
```

---

# Act 2 Completion Gate

Do not begin Act 3 until:

- Act 2 starts cleanly,
- polling remains autonomous,
- readiness works,
- local mood works,
- misinformation works,
- incidents work,
- suspicious activity works,
- pressure chains work,
- prioritization works,
- quiet periods exist,
- difficulty feels different,
- mobile performance is acceptable,
- save/reset work,
- pre-close snapshot is generated,
- Prompt 50 passes.

Next milestone:

> **Act 3 — Stay for the Count**
