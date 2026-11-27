# Election Day — Product Requirements Document

## Status

Current implementation milestone:

> **Act 1 — Arrive and Vote**

Prompts 1–24 of the current Act 1 implementation plan have been completed and committed.

The next major Act 1 system is the shared difficulty framework.

---

# 1. Product Summary

Election Day is a browser-based 3D civic-action game set in a fictional Nigerian district during an election.

The player is an ordinary patriotic citizen who:

- arrives at a polling unit,
- votes,
- remains engaged,
- helps preserve participation and order,
- responds to procedural confusion and misinformation,
- observes counting,
- records the polling-unit result,
- follows the result through transport and collation,
- verifies result continuity,
- remains until the final result is declared.

The game is **not primarily a combat game**.

Action, confrontation, driving, pursuit, and crisis events exist inside a broader civic-process game.

Core identity:

> **CAST YOUR VOTE. FOLLOW THE RESULT. STAY UNTIL IT COUNTS.**

---

# 2. Product Pillars

## Participate
Experience the voting process directly.

## Observe
Pay attention to people, procedures, changing conditions, and warning signs.

## Protect
Help preserve safe participation and process continuity.

## Verify
Record and compare results.

## Follow
Stay with the result journey beyond the polling unit.

## Stay
Remain engaged until official declaration.

---

# 3. Core Player Fantasy

The desired fantasy is not:

> “I can beat everyone threatening the election.”

It is:

> “I understand the process, I notice problems early, I coordinate people effectively, I make good decisions under pressure, and I help preserve the integrity of the election.”

Physical action is one possible tool, not the core identity.

---

# 4. Platform and Technology

## Platforms
- Desktop browser
- Laptop browser
- Mobile browser

## Preferred technology
- TypeScript
- Three.js
- Vite
- GLTF / GLB
- Web Audio API
- Local browser persistence
- Lightweight collision / physics only where justified

## Performance targets
- practical ~30 FPS on mid-range mobile hardware
- ~60 FPS on desktop where feasible

---

# 5. Player Role

The player is:

- an ordinary patriotic citizen,
- politically neutral,
- not a party operative,
- not a police officer,
- not an election official.

Later acts may give the fictional protagonist recognized observer access where required for gameplay plausibility.

---

# 6. Political Neutrality

Use only fictional:

- parties,
- candidates,
- logos,
- slogans,
- results.

Never:
- advocate for a real political party,
- personalize political persuasion,
- expose or use the player's fictional ballot choice for later messaging.

---

# 7. Full Game Arc

## Act 1 — Arrive and Vote

Current implementation scope:

- language selection,
- difficulty selection,
- character customization,
- opening motivation,
- movement/camera tutorial,
- autonomous polling-unit population,
- natural NPC arrivals/departures,
- ordered queue behavior,
- civilian voter lifecycle,
- election officials,
- accreditation,
- ballot receipt,
- private fictional vote,
- ballot deposit,
- civic interactions,
- INEC-inspired procedural edge cases,
- civic trust/courage hooks,
- checkpoint/resume,
- mobile UX,
- performance/reset/polish,
- Act 2 handoff.

## Act 2 — Remain Engaged at the Polling Unit

Planned themes:

- observation,
- misinformation,
- voter confidence,
- social pressure,
- intimidation,
- suspicious activity,
- minor/medium disruption,
- coordination,
- preparedness/readiness.

## Act 3 — Stay for the Count

Planned:

- polling closes,
- queue cutoff rules,
- ballot sorting/counting,
- rejected-ballot tension,
- live tally,
- observation coverage,
- polling-unit readiness evaluation,
- possible conditional major disruption,
- result announcement,
- player records PU result.

## Act 4 — Follow the Result

Planned:

- follow official movement,
- driving,
- route changes,
- obstruction,
- convoy continuity,
- transport pressure.

## Act 5 — Collation

Planned:

- several PU results arrive,
- compare recorded figures,
- detect discrepancies,
- verify before reacting,
- observer/reporting interaction.

## Act 6 — Higher Collation

Planned:

- larger aggregation,
- fatigue,
- delays,
- additional verification,
- nighttime pressure.

## Act 7 — Final Declaration

Planned:

- remain until official declaration,
- final integrity outcome,
- run timeline,
- closing message.

---

# 8. Autonomous Polling Unit

The polling unit must operate independently of the player.

NPCs should:

- arrive before the player joins,
- join behind the player when appropriate,
- queue,
- accredit,
- collect ballots,
- vote,
- deposit ballots,
- leave,
- observe,
- stand alone,
- form small social groups.

The player is one participant in an already-running process.

The tutorial must never control whether NPC voting activity exists.

---

# 9. Civilian Voter Lifecycle

Conceptual lifecycle:

```text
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
   → LEAVING
   OR
   → OBSERVING / SOCIALIZING / WAITING
```

NPCs must not visibly disappear at accreditation or the ballot box.

---

# 10. Interactions

Interactions are an expandable system.

Long-term categories include:

- voter assistance,
- procedural confusion,
- accessibility,
- queue issues,
- equipment/process delays,
- misinformation,
- observation,
- counting,
- incident reporting,
- result verification,
- collation.

Act 1 begins with lightweight civic interactions.

---

# 11. INEC-Inspired Procedural Edge Cases

The game may adapt current official guidance into simplified gameplay.

Examples include:

- wrong polling unit,
- fingerprint verification failure / facial fallback,
- priority/accessibility assistance,
- spoiled ballot handling,
- phone/photographic-device issue in voting cubicle,
- queue closing / voters already queued,
- occasional BVAS malfunction,
- confusion about correct polling location/voting point.

These should be situations the player experiences, not textbook quizzes.

The game is not a substitute for official election guidance.

---

# 12. Civic Metrics

## Civic Trust / Civic Courage

Represents public willingness to cooperate with and remain engaged in the process.

Influenced by:

- successful assistance,
- misinformation,
- confusion,
- disorder,
- delays,
- intimidation,
- incident resolution.

## Polling Unit Readiness

Planned for Act 2/3.

Represents how resilient and coordinated the polling unit is.

Potential inputs:

- crowd stability,
- observation coverage,
- access awareness,
- incident resolution,
- voter confidence,
- suspicious-activity response,
- security coordination.

This later affects the severity/probability of major disruption.

Do not call this a “credit score.”

---

# 13. Difficulty

The game supports:

- Easy
- Medium
- Hard

Difficulty changes **pressure and assistance**, not election rules.

## Easy — Guided

- clearer objectives,
- stronger hints,
- slower escalation,
- fewer overlapping issues,
- more cooperative NPCs,
- smaller trust penalties,
- faster recovery,
- more generous timing.

## Medium — Standard

The intended baseline:

- ordinary guidance,
- believable pressure,
- moderate incident overlap,
- normal cooperation,
- normal consequences.

## Hard — High Pressure

- fewer explicit hints,
- faster escalation,
- more overlapping issues,
- lower NPC cooperation,
- stronger persistent consequences,
- slower recovery,
- less generous timing,
- more ambiguous warning information.

Election procedure remains identical across all difficulties.

Difficulty must be configuration-driven and reusable by later systems.

---

# 14. Stimulation / Pacing Model

The game should avoid both boredom and constant action.

Use layers:

## Constant low-level life
- arrivals,
- departures,
- queue movement,
- chatter,
- social groups,
- observers,
- environmental activity.

## Periodic micro-events
- confusion,
- accessibility needs,
- small disputes,
- procedural exceptions,
- rumors.

## Occasional medium incidents
- misinformation surge,
- intimidation,
- equipment/process disruption,
- suspicious behavior.

## Rare high-stakes crises
- coordinated disruption,
- ballot-box snatching,
- convoy threat.

## Quiet atmospheric stretches
- waiting,
- counting,
- heat,
- dusk/night,
- fatigue.

## Intellectual tension
- tally observation,
- result recording,
- collation comparison,
- discrepancy detection.

---

# 15. Ballot-Box Snatching — Future Major Incident

Ballot-box snatching is part of the intended game.

It should NOT be a guaranteed random action sequence.

It should be a conditional crisis whose probability/severity depends on:

- Polling Unit Readiness,
- player coordination,
- unresolved pressure,
- suspicious-activity response,
- difficulty.

Possible outcomes:

## Strong readiness
Threat detected early; infiltration prevented.

## Good readiness
Attempt occurs but is interrupted close to the polling area.

## Weak readiness
Thugs infiltrate and seize the ballot box.

## Very weak readiness
Coordinated snatch with distraction/blockers/getaway attempt.

If the box is snatched, gameplay may involve:

- immediate pursuit,
- obstacles,
- interception,
- possible handoff,
- recovery,
- return to polling unit.

Recovery does not automatically restore integrity.

Potential box state:

- seal intact/broken,
- box intact/damaged,
- ballots present,
- chain of custody interrupted.

Officials/observers handle procedural consequences.

The game must reward prevention as much as intervention so players are not encouraged to deliberately perform badly just to access action content.

---

# 16. Threat Buildup

Major incidents should often have warning signs.

Examples:

- unfamiliar people lingering near gate,
- motorcycles repeatedly passing,
- people watching officials rather than voting,
- unusual coordinated phone calls,
- deliberate distraction.

High-performing players should be able to identify and prevent some crises.

Difficulty controls how obvious these warning signs are.

---

# 17. Incident Chains

Events may cascade.

Example:

```text
BVAS delay
→ queue grows
→ frustration rises
→ security attention shifts
→ access coverage weakens
→ suspicious actors infiltrate
→ later major disruption risk increases
```

This causal structure should make the game feel systemic.

---

# 18. Election Director — Planned

A future `ElectionDirector` should monitor:

- difficulty,
- current Act,
- time,
- trust,
- readiness,
- crowd state,
- recent incidents,
- unresolved pressure,
- fatigue.

It may select:

- quiet period,
- micro-event,
- procedural event,
- social event,
- misinformation,
- threat buildup,
- major incident.

Do not build this too early.

First build individual systems and incident types.

---

# 19. Misinformation

Misinformation is a core later-game threat.

Examples:

- false cancellation,
- fake result,
- false polling move,
- wrong route information,
- exaggerated equipment failure.

Player may:

- ignore,
- verify,
- forward,
- correct.

Difficulty affects:

- spread speed,
- clarity,
- warning strength,
- consequence persistence.

---

# 20. Phone System

Long-term phone modules:

- polling status,
- observer/friend messages,
- recorded results,
- verification,
- incident reporting,
- rumor verification.

Supported language preference:

- English,
- Nigerian Pidgin.

---

# 21. Counting

Counting should be interactive, not merely a cutscene.

Potential elements:

- ballot unfolding,
- vote call-outs,
- tally progression,
- rejected-ballot discussion,
- crowd reactions,
- access/observation management,
- suspicious distractions.

The player should begin caring emotionally about the accumulated result before transport/collation.

---

# 22. Result Verification

The player records the PU result.

Example:

```text
PU-014
Party A: 126
Party B: 103
Party C: 41
Rejected: 7
```

Later:

```text
PU-014
Recorded: A126 B103 C41
Collation: A116 B113 C41
STATUS: DISCREPANCY
```

The player must verify before accusing anyone.

---

# 23. Time and Atmosphere

Time progresses visibly:

## Morning
- bright,
- active,
- hopeful.

## Afternoon
- heat,
- delays,
- fatigue,
- social pressure.

## Evening
- fewer voters,
- transition toward counting.

## Night
- generators,
- artificial light,
- chairs,
- tired observers,
- heightened focus on results.

No hunger/survival meters are required.

---

# 24. Audio

Subdued and realistic:

- crowd murmur,
- traffic,
- generators,
- footsteps,
- official activity,
- phone alerts,
- occasional arguments,
- distant music.

Avoid constant cinematic scoring.

---

# 25. MVP / Vertical Slice Priority

Near-term priority is a polished single-polling-unit vertical slice.

Do not rush into ten polling units.

A high-quality PU should prove:

- autonomous simulation,
- player voting,
- civic interactions,
- difficulty,
- procedural realism,
- trust/readiness foundation,
- tension,
- eventual count/crisis potential.

Scale only after the core experience is fun and stable.

---

# 26. Success Criteria

Players should report that:

- the polling unit feels alive without them,
- participation feels meaningful,
- they understand the process better,
- interactions feel believable,
- difficulty levels feel genuinely different,
- managing people is as important as action,
- major incidents feel caused by earlier decisions,
- following the result feels compelling,
- the Nigerian setting feels authentic,
- the final declaration feels earned.

---

# 27. Most Important Design Principle

When evaluating a feature, ask:

> Does this help the player understand, experience, protect, coordinate, verify, or follow the election process?

If not, postpone it.

The process is the game.
