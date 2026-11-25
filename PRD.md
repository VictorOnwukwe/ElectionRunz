# Election Day — Product Requirements Document

## Product Summary

Election Day is a browser-based 3D civic-action game set in a fictional Nigerian district during an election.

The player is an ordinary patriotic citizen who participates in the election, remains engaged after voting, helps protect the process, records polling-unit results, follows the result through transport and collation, verifies that figures remain consistent, and stays until the final result is declared.

The game is not primarily a combat game. Action, confrontation, driving, and tense incidents are supporting mechanics inside a larger civic-process experience.

## Core Product Identity

> Cast your vote. Follow the result. Stay until it counts.

The game should make the player experience an election as a process:

Arrival → accreditation → voting → observation → disruption response → counting → result recording → transport → collation → verification → final declaration.

## Core Pillars

1. Participate
2. Observe
3. Protect
4. Verify
5. Follow
6. Stay

## Target Audience

Primary audience:
- Nigerian players
- West African players
- Casual-to-midcore players interested in civic-action gameplay

The setting should feel locally grounded in language, environment, election-day atmosphere, humor, and social behavior.

## Platform

MVP:
- Desktop browser
- Laptop browser
- Mobile browser

## Technology

Preferred stack:
- Three.js
- TypeScript
- Vite
- GLTF / GLB
- Web Audio API
- Lightweight collision / Rapier only where useful
- Local storage / IndexedDB for settings and checkpoints

## Player Role

The player is:
- an ordinary patriotic citizen,
- politically neutral,
- not a police officer,
- not a party operative,
- not an election official.

Where later collation access requires it inside the fictional game world, the protagonist may also be treated as a recognized civic observer.

## Political Neutrality

Use fictional:
- parties,
- candidates,
- logos,
- slogans,
- results.

Do not advocate for or against any party or candidate.

## Full Game Arc

### Act 1 — Arrive and Vote
- language selection
- basic character customization
- opening motivation
- movement/camera tutorial
- join queue
- accreditation
- receive ballot
- vote privately
- deposit ballot

### Act 2 — Remain Engaged at the Polling Unit
- observe polling
- help voters
- misinformation
- voter confidence
- non-combat disruptions
- possible physical disruptions
- preserve participation

### Act 3 — Stay for the Count
- polling closes
- observe sorting/counting
- record PU result
- preserve the result locally in the phone

### Act 4 — Follow the Result
- follow official transport
- drive behind / alongside the process
- route changes
- obstruction
- confusion
- transport interruptions
- reach collation

### Act 5 — Collation
- see multiple PU results arrive
- compare recorded PU result against collation figures
- detect mismatch
- verify before reacting
- escalate appropriately inside the fictional observer framework

### Act 6 — Higher Collation
- continue following the result chain
- additional aggregation
- more delays
- more verification
- nighttime fatigue

### Act 7 — Final Declaration
- remain until result is officially announced
- final timeline
- integrity outcome
- end of run

## Core Gameplay Loop

The old loop is no longer:
Receive alert → travel → fight → restore order.

The extended loop is:

Participate → observe → receive information → decide what matters → respond → verify → preserve participation → follow the result → compare figures → continue through collation → remain until declaration.

## Phone System

Core phone modules:
- Polling Unit
- Friend / Observer Messages
- Recorded Results
- Verification
- Incident Reporting
- Rumor Verification

Supported language preference:
- English
- Nigerian Pidgin

## Misinformation

Misinformation should be a real gameplay threat.

Examples:
- false cancellation
- fake result
- fake polling move
- fake route change
- exaggerated equipment failure

Player actions:
- ignore
- verify
- forward
- correct

Consequences:
- voters leave
- panic
- wasted travel
- reduced trust
- delay

## Civic Courage / Participation

A major metric should represent people's willingness to remain engaged.

Working names:
- Civic Courage
- Participation
- Voter Confidence

Positive influences:
- accurate information
- calm officials
- successful voting
- safe incident resolution
- respected NPCs staying
- security presence

Negative influences:
- violence
- rumors
- intimidation
- long delays
- visible disorder

## Combat

Combat is not the main loop.

It should be:
- rare,
- grounded,
- primarily non-lethal,
- consequential,
- contextual.

Physical response should not always be the best response.

## Driving

Driving is arcade-oriented:
- easy steering
- forgiving handling
- short travel times
- mobile-friendly controls

The player does not personally become official custodian of election materials.

## Results and Verification

The player records the polling-unit result.

Example:
PU-014
A: 126
B: 103
C: 41
Rejected: 7

Later, the player compares that record against the collation figure.

Possible statuses:
- Match
- Pending
- Discrepancy
- Unverified

## Time and Fatigue

Represent long election-day time through:
- changing lighting
- lower crowd density
- tired NPC animation
- generator use
- plastic chairs
- quieter ambience
- nighttime visuals

Do not add heavy survival mechanics.

## Audio

Subdued and realistic:
- crowd murmur
- traffic
- generators
- distant music
- election officials
- phone alerts
- occasional arguments

Avoid constant cinematic music.

## Tone

- grounded
- tense where appropriate
- hopeful
- locally familiar
- lightly satirical
- respectful of election integrity

## World

Fictional Nigerian district.

Original long-term concept includes:
- 10 polling units
- collation center(s)
- result transport
- final declaration location

## Performance

Targets:
- approximately 30 FPS on practical mid-range mobile hardware
- approximately 60 FPS on desktop where possible

Use:
- LOD
- instancing
- shared materials
- texture compression
- zone loading
- NPC pooling
- simple colliders
- limited dynamic shadows
- reduced distant AI updates

## MVP Non-Goals

Do not prioritize:
- multiplayer
- online accounts
- real parties
- real candidates
- full open world
- large inventory
- fuel management
- complex stealth
- advanced crowd simulation
- boss fights
- persistent skill trees

## Success Criteria

The game is successful if players report that:
- participation feels meaningful,
- they understand the election process better,
- they care about preserving participation,
- following the result feels compelling,
- verification feels meaningful,
- the Nigerian setting feels authentic,
- the final declaration feels earned,
- they want to replay for a better integrity outcome.

## Product Identity

The game should not become:
- “GTA during an election”
- “an election procedure simulator”

It should be:

> A Nigerian civic-action game where the player experiences the full journey of an election, responds to threats and misinformation, protects participation, follows the result through collation, and remains until the final declaration.
