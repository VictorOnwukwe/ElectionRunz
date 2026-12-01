# Election Day

A browser-based 3D Nigerian civic-action game.

> Cast your vote. Follow the result. Stay until it counts.

The player is an ordinary, politically neutral citizen who votes, investigates, coordinates and stays until the polling-unit outcome. The first release includes counting/integrity assessment and optional fictional motorcycle recovery; following the result through collation and final declaration is the later-release vision. The process is the game. All parties and candidates are fictional.

## Before you change anything

Read these first:

1. **`PROJECT_CONTEXT.md`**: fastest orientation
2. **`AGENTS.md`**: engineering rules, structure, input/mobile/performance requirements

Then, as needed:

- `PRD.md`: product requirements
- `ELECTION_DAY_EXTENDED_GAME_VISION.md`: full game vision (supersedes the old combat-first concept)
- `ACT_2_IMPLEMENTATION_PROMPTS.md`: current implementation plan, resume at Prompt 41; final release gate Prompt 65
- `INVESTIGATION_SYSTEM_SPEC.md`: investigation, evidence and physical discovery contracts
- `RELEASE_1_ACCEPTANCE.md`: mandatory release checks
- Existing Act 1 prompt file: completed historical reference

These planning documents are the project's source of truth.

## Current milestone

**Act 2: Investigation and prevention — completed through Prompt 40 (developer-reported).** Act 1 is complete. Clock, investigation contracts, NPC identity/routines, conditional MCQ dialogue and universal conversation/social memory are documented in `PROJECT_CONTEXT.md` and the existing ADRs. Mission graph/clues/evidence journal (Prompt 40) is complete per developer report. Next: Prompt 41 — post-voting population retention, social activities, departure and return behavior.

Planned extension: optional fictional object discovery and official securing (50–51), independent Threat Capability and visible reduced crisis intensity (57–59), then final report and release gate (65). These are planned features, not implemented controls. Motorcycle arrival retrofit is Prompt 55. No runtime LLM, real weapon handling or actual threat tactics. Post-vote profiles and count crowd are planned, not implemented yet. Each prompt must end with the exact DeepSeek-style manual playtest format in the prompt file. Agents never stage, commit or push changes.

The technical sections below retain useful historical implementation notes from the uploaded README. Some predate the autonomous polling and Act 2 changes. Current code and ADRs override historical values, controls and debug flags; confirm exact commands and availability in the repository before relying on them. In particular, polling must run independently of the player, private voting and deposit are complete, and old deferred-feature lists are not the current roadmap.

## Prerequisites

- Node.js **20.19+** or **22.12+** (required by Vite 8)
- npm
- A WebGL-capable browser (desktop or mobile)

## Commands

```bash
npm install       # install dependencies
npm run dev       # start dev server (also exposed on your LAN for phone testing)
npm run build     # type-check, then produce a production build in dist/
npm run preview   # serve the production build locally
npm run typecheck # type-check only
npm test          # run unit tests once (Vitest)
npm run test:watch # re-run tests on change
```

## Controls

Every device produces the same semantic input, so gameplay never knows which one was used.

| | Move | Look | Interact |
| --- | --- | --- | --- |
| Keyboard / mouse | W A S D or arrow keys, Shift to sprint | click and drag | E or Enter, or click the on-screen button |
| Touch | floating stick on the left 45% of the screen | drag on the rest of the screen | tap the on-screen button |

Move and look work at the same time with two fingers.

## Act 1 tutorial

`src/election/tutorial/` holds an explicit five-step progression: movement, camera look, approach the polling unit, check the notice board, join the queue. Each step has an entry condition (an Act 1 phase, and the previous step done), a localized prompt, an optional hint, and a completion condition measured from when the step started. Nothing advances because time passed; time only reveals the hint.

- Steps 1-3 run in the `arrival` phase; reaching the arrival zone moves Act 1 to `tutorial`.
- Steps 4-5 run in `tutorial`; the queue confirming the player is a member moves Act 1 to `queue`.
- The tutorial follows the act state machine: if something else moves or resets the act, it re-syncs rather than getting stuck.
- The tutorial only asks the queue one question (`isPlayerQueued`), through the `QueueMembership` interface.

## Voter queue

`src/election/queue/` holds the queue as pure, deterministic TypeScript (`VoterQueue` is the ordered slots; `QueueSystem` adds time, rules and events). `src/npc/` holds the civilians (`Civilian` is simulation state, `QueueView` draws them). Slot positions come from the `queue_slot_N` markers, never from scene hierarchy. Slot 1 is the front.

- Historical queue timing note (superseded by autonomous polling): the line formerly advanced after player entry. The current design requires autonomous progression independent of the player; inspect current code for actual timing.
- The player joins at the back and gets the next slot. Their place is that assignment, not where they stand, so they can walk around but never get ahead of anyone. A green ring on the ground marks their slot.
- **Walk-away rule:** more than 8 m from your slot for 5 s in a row and you lose your place (a warning shows first). Rejoin at the back; nothing else is lost. Tunable in `config.queue`.
- Reaching the front needs all of: first in order, standing within 1 m of the front slot, the line settled and no served civilian still in the way. It raises `playerReachedFront` and sets `queue.canAccredit`; it does **not** change the act phase or auto-serve the player. `queue.releaseFront()` is how the accreditation step will hand the player on.
- `queue.reset()` (called on an Act 1 reset) restores civilians to their original slots and order, even mid-walk, and removes the player.
- Historical implementation note (superseded by pedestrian collision work): queue order is logical, but current pedestrian movement must also respect collision/spacing.

## Accreditation

`src/election/accreditation/AccreditationService.ts` is a short, fictional verification that must happen before a ballot can be received. It imitates no real device and holds no voter data. `src/ui/AccreditationPanel.ts` is the card.

- **State:** `not_started` → `in_progress` → `success`. `failed` exists only for the debug controls; the normal flow always succeeds.
- **Preconditions** (all from `OfficialService.isAccreditationEligible()`): the player is in the queue, has reached the front, is not already accredited, and the act is at `queue` or `accreditation`. They must keep holding for the whole run; if one is lost (the player leaves the line, the act is reset) the run is abandoned and nothing is stored.
- **Flow:** at the front, "Proceed for accreditation" appears. Activating it starts a ~2.6 s verification with a card (three checklist steps and a progress bar). On success the card shows the result for ~1 s, then closes and control returns. Walking and other interactions are paused while the card is up (looking around still works). Values are in `config.accreditation`.
- **Stored once:** at the moment of success the service calls `OfficialService.accreditPlayer()`, which records it, moves the act to `accreditation` and releases the player from the line. The ballot official becomes eligible only after that, and its prompt appears once control is back.
- Repeated presses while running, or after success, do nothing. Resetting during a run (`officials.reset()` or an Act 1 reset) cancels it and closes the card.

## Fictional ballot

At the voting booth (after collecting a ballot) the player marks one fictional party on a private ballot card.

- **Flow:** open at the booth only → pick one option → selected state shows → Confirm → the choice locks for this run and the card closes. Cancel (button or Escape) before confirming closes the card and erases the mark. Nothing is pre-selected and Confirm stays disabled until an option is marked.
- **Input:** mouse, touch, or keyboard (Tab, Enter/Space to mark, arrow keys to move the mark, Escape to cancel). Options are 56px tall, have a visible focus ring, and show "Selected" as text plus a thick outline, so the state is not colour-only.
- **Neutrality:** parties live in `config.ballot.parties`. They are invented (no real Nigerian name, acronym or logo), listed alphabetically, have identical fields, no slogans, and similar-brightness colours. `ballotNeutrality.test.ts` enforces this. Do not reorder, add slogans, or add per-party rewards or messaging.
- **Privacy:** `BallotSelection` keeps the mark in memory only. Its events carry no party data, the HUD/debug overlay show status only (`ballot idle|open|confirmed`), NPCs never see it, nothing is stored or logged, and it is cleared on reset. Having a ballot, having marked it, and having deposited it are separate facts (`OfficialService.hasBallot`/`hasVoted`, `BallotSelection.isLocked`).
- **Historical note:** this paragraph originally predated ballot deposit. Act 1 is now complete per developer report.

## End of Act 1

`src/election/completion/Act1Completion.ts` sequences the finish: the deposit confirmation stays up for `config.completion.confirmationSeconds`, then the phase moves `ballot_cast` → `complete`, the `completed` event fires (once per run), and a short card (`Act1CompletionPanel`) appears: "Your vote is cast. Election Day continues. Stay informed. Observe the process." It closes on OK or after `messageSeconds`.

- The player is never locked; walking and looking continue throughout.
- Later systems can detect completion through `progress.is('act1_vote', 'complete')`, the `phaseChanged` event, `completion.events 'completed'`, or `completion.handoffReady` (the Act 2 handoff point). Nothing here starts Act 2, incidents, or counting.
- Act 2 begins on its own once the completion card closes (`game.act2`, which calls `progress.advanceAct()`), in `observe_polling`; the world carries on untouched. Act 2 phases and saves are described in `PROJECT_CONTEXT.md`. A run reloaded at `complete` is handoff-ready straight away (no card); one reloaded just after the deposit finishes its confirmation. The full contract is in `PROJECT_CONTEXT.md`. `game.restart()` replays from any act.
- Copy rule: no confrontation, no obligation to stay, no suggestion that voting needs follow-up. `act1CompletionUi.test.ts` checks both languages against a forbidden-wording list.
- A reset cancels a pending completion and clears the card and handoff flag. Repeated deposits are refused by `OfficialService`, and a stray second `voteCast` event is ignored.

## Polling-unit edge cases (Act 1)

Small, fictionalised cases inspired by how Nigerian polling units run, so the unit does not feel scripted. They are **simplified on purpose**: the game builds process literacy and is not official guidance (INEC's own guidelines and notices are the authority). Nothing here names a party, a candidate or a real polling unit, and the player is only ever a fellow voter helping another person, never an official.

| Case | What happens | The one helpful response |
| --- | --- | --- |
| Wrong polling unit | A new arrival is unsure their card matches this unit | Point them to the officials and the board |
| Signage confusion | A new arrival cannot tell where the line starts | Show the board and the back of the line |
| Priority assistance | A voter with a cane is struggling to stand | Guide them to the desk official, who sees them as soon as the desk is free |
| Fingerprint fallback | The device cannot read a voter's fingerprint | Reassure them. The official verifies another way; a small chance it still fails and they leave, with no penalty to you |
| Spoiled ballot | A voter thinks they marked their paper wrongly | Tell them to speak to the official at the ballot desk, who replaces it |
| Phone in the cubicle | A voter heads to the booth holding a phone | Remind them the cubicle is for private voting |
| BVAS malfunction | The device stops; accreditation and the line pause, then resume | None. The player does not repair anything; voters grumble a little |
| Line cutoff | The line closes: those already in it finish, a couple of late arrivals are turned away | State only (debug-started for now) |

- **Frequency** (all in `config.scenarios`, none in NPC code): a quiet opening, then a roll every 18-32 s that starts a case about 40% of the time; one case at a time; a gap between cases, a longer gap per category, a cooldown and a run limit per case; and a voter is never used twice. Cases wait for a suitable voter (it can take a minute) and give up if none appears.
- **Never stuck:** if the player does nothing every case finishes by itself. Every held voter has a self-expiring failsafe, and reset hands everyone, the line and the device back.
- **Framework:** `ProceduralScenarioDirector` (`src/election/scenarios`) registers dynamic requests with `VoterAssistance` (the same card, `Talk` prompt and once-per-case rules as above) and borrows one voter at a time through `Civilian.exception`, `hold` and `sendHome`. The queue gained `closeQueue`/`reopenQueue` and `setProgressHeld`.
- **Civic metric:** `CivicMetric` (Civic Courage, 0-100, starts at 50) is raised a little per helped case, once per case, capped per run. Ignoring a case costs nothing: there is no penalty path.
- **Dev triggers:** a panel at top left (debug only) has one button per case plus **Reopen line**. From the console: `game.scenarios.triggerWrongPollingUnit()`, `.triggerSignageConfusion()`, `.triggerPriorityAssistance()`, `.triggerFingerprintFallback()`, `.triggerSpoiledBallot()`, `.triggerPhoneInCubicle()`, `.triggerBvasMalfunction()`, `.triggerQueueCutoff()`, `.clearQueueCutoff()`, `.snapshot()`. A case that needs a particular voter (for example one at the desk) waits for one and nudges the unit to produce one.
- **Uncertain or simplified:** the real spoiled-ballot procedure, how a voter is handled after a failed fingerprint read (and any 2026 change to the BVAS rules) and the exact order of events differ in detail across sources, so the game shows a generic, gentle outcome and gives only general guidance.
- **Deferred:** the cutoff is not yet scheduled by the clock (debug only); no results counting, no agents or observers, no disputes, no accessible-ballot tools. The player cannot be turned away by a case (the fingerprint outcome only affects the other voter).

## Difficulty (Easy / Medium / Hard)

Chosen during setup (language, then appearance, then **difficulty**, then the opening), saved with the other settings, and fixed for the run once Act 1 begins. **Difficulty changes pressure and assistance, never election procedure**: eligibility, accreditation, ballot secrecy, queue eligibility, how the ballot is cast and the outcome of each INEC-inspired case are the same at every level.

- **Guided (Easy):** the tutorial hint comes after 3 s; help cards explain the situation and highlight the helpful response; markers are larger. Cases come about half as often and never overlap. Voters act on help straight away. Mistakes cost half as much, help earns 1.5x, and time windows are 1.5x longer. The road has more lulls.
- **Standard (Medium, default, recommended):** Act 1's existing balancing. Hints come after 10 s and help cards explain the situation. Two cases occasionally overlap, and an ignored case occasionally brings the next one forward.
- **High Pressure (Hard):** hints come after about 22 s; help cards give only the voter's own words, with no situation line or highlight. Markers show only within 8 m. Cases come about 1.35x as often and overlap more (still at most two). Voters grumble faster and helped voters take longer to act. An ignored case more often brings the next one forward. Mistakes cost 1.5x and help earns 0.75x. Time windows are 0.7x, and arrivals bunch up more (the population caps are unchanged).

Measured with a fixed seed over 15 simulated minutes (average of 8 runs): Easy started about 3.4 cases with no overlap, Medium 5 cases (overlap in 2 of 8 runs), and Hard 7.5 cases (overlap in 4 of 8 runs).

**Architecture:** `src/core/difficulty/difficultyProfiles.ts` holds one typed `DifficultyProfile` per level, the only place the numbers live. `DifficultyService` holds the current level, persists it through `SettingsStore`, and locks once the phase leaves setup. Systems never see the level name. Game hands each one a getter for the numbers it needs:

- `ProceduralScenarioDirector` (`pressure`): rate, gaps, overlap cap and chance, wait time, grumble pace, knock-on chance and cooperation;
- `PollingPopulationDirector` (`arrivalPressure`);
- `CivicMetric` (`recoveryMultiplier` / `lossMultiplier`);
- `VoterAssistance` (`timeoutScale`);
- `AssistancePanel` (`guidance`);
- `AssistanceView` (`setMarkerGuidance`);
- the tutorial hint delay and the queue walk-away grace, which are read live from the profile.

Without a profile, each system behaves as it did before.

**Saving:** the level lives in the settings record (`election_day_settings_v1`), so a resumed checkpoint gets it back. An Act reset keeps it (the setup screen reopens on the saved choice); a missing or unknown saved value falls back to Medium.

**Observation (Act 2):** after voting, people nearby speak up about trouble at every level. Easy also shows a ring marker whenever you are near it and a short "you notice" line (14 m reach, 0.4 s look). Medium shows the marker briefly once noticed (10 m, 1 s). Hard has no markers or lines (7 m, 1.8 s): read the queue and the people.

**Crowd mood (Act 2):** the crowd's short-term feeling (calm to panicked) rises when things go wrong in front of people (a stalled line, a closed line, a long wait, ignored cases) and falls as people are helped or officials restore order; it always drifts back to calm. Easy degrades slowly and recovers fast; Hard degrades fast, recovers slowly and spreads between people more. Mood changes how people talk, fidget, gather, linger and leave; it never changes who can vote or the order of the line.

**Readiness (Act 2):** `readinessRecoveryMultiplier` and `readinessDegradationMultiplier` scale how far each Polling Unit Readiness change moves it (Easy 1.25 / 0.75, Medium 1 / 1, Hard 0.85 / 1.25). Readiness starts at the same values at every level, so choosing Hard costs nothing up front.

**Later Acts:** `threatDetectionAssistance` and `futureReadinessPressure` are in the profile for misinformation, suspicious-person and readiness systems. Nothing reads them yet.

**Dev:** the scenario debug panel has E / M / H buttons that switch level mid-run (dev only); the debug overlay shows the level.

## Mobile audit (Act 1)

A dedicated pass over every Act 1 step on touch devices (no new gameplay). It was run headless with real touch input in Chrome (`is_mobile`, `has_touch`, CDP touch events) and measured every visible control for size, overlap, off-screen position, clipping and page scroll at each step: language, customization, opening, movement, tutorial, queue join and wait, accreditation, ballot receipt, ballot UI, private voting, deposit and completion.

**Viewports simulated:** 320x568, 360x640, 390x844, 430x932, 768x1024, and landscape 568x320 and 844x390. Also tested: rotating while a setup card or the ballot is open, a browser-chrome-sized height change (844 to 754), and 320x568 after a rotation.

**Found and fixed (CSS, plus one listener):**

- Setup cards (language, customization, opening) used flex centring, so a card taller than the screen was clipped at the top and could not be scrolled to. In landscape the Confirm button was unreachable. They now centre with `margin: auto` (a tall card scrolls from its top), respect safe-area insets, contain overscroll, and tighten up on short screens.
- The ballot card's Confirm / Step away row scrolled out of view at 320x568. Only the option list scrolls now; the buttons stay on screen. Heights use `dvh` (with a `vh` fallback) for the ballot and accreditation cards so browser chrome cannot hide them.
- The ballot backdrop let touches through to the game, so a finger could start the stick or camera behind the modal. It is now a real modal.
- The civic chip and ballot chip both sat top-right and overlapped each other and the tutorial card. The civic chip is now top-left, the ballot chip top-right (ellipsised so it can never run under the civic chip, and no longer swallows touches), the civic label hides below 380px, and the tutorial, help and chatter cards sit below the row.
- Ambient chatter no longer draws over the tutorial, help or completion cards.
- Short screens (`max-height: 520px`): smaller tutorial, help, message and completion cards so the Act 1 OK button and the prompts stay on screen.
- Page gestures: `touch-action: manipulation` on the page (no double-tap zoom) and a `gesturestart` guard for iOS pinch-zoom, which ignores `user-scalable=no`.

**Checked and fine (no change):** touch targets are 44px or larger everywhere in Act 1; double taps on Join queue and on accreditation act once; no page scroll or overscroll from drags on the canvas; stick and look drags do not conflict; no camera jump or input lock-up after the ballot closes; resize and rotation keep the canvas matched to the viewport.

**By design:** during accreditation the backdrop still reaches the game, so the camera stays free to look around while the player stands still (documented in `accreditation.css`).

**Remaining limitations:** this was Chrome with emulated touch, not real iOS Safari or a physical device, so safe-area insets, the real URL-bar animation and iOS gesture quirks are unverified. On very short screens the ballot list scrolls (two of four options visible in 568x320) without a scroll hint. The dev-only debug overlay and panels are not mobile-optimised. The layout guards in `src/ui/mobileLayout.test.ts` read the CSS as text; the full audit is a manual headless run, not part of `npm test`.

## Debug flags (historical reference; confirm against current code)

In development, a small overlay shows FPS, frame time, draw calls, held input actions, and the current act, phase and tutorial step. In the browser console, the running instance is available as `window.game`.

In dev, floating labels over each queue slot show its number and occupant id (`civ_01`, `player`, or `-` when empty), and the overlay shows the queue state, your slot and the time to the next release. From the console: `game.queue.snapshot()`, `game.queue.joinPlayer()`, `game.queue.releaseFront()`, `game.queue.reset()`.

Accreditation dev controls (debug only, under the tutorial panel): the current state plus **Force success**, **Force failure** (fails the run in progress, or arms the next one) and **Reset accreditation** (clears accreditation and the ballot so it can be run again; only while the act is at `queue` or `accreditation`, after which you queue up again). From the console: `game.accreditation.debugForceSuccess()`, `.debugForceFailure()`, `.begin()`.

Tutorial dev controls (shown only when debug is on): a panel with the current step, **Skip step** and **Reset tutorial**. From the console: `game.tutorial.skipCurrentStep()`, `game.tutorial.restart()`.

URL flags override the defaults in either mode:

- `?debug=1` or `?debug=0`: enable or disable debug features
- `?fps=1` or `?fps=0`: show or hide the FPS overlay
- `?markers=1`: draw world markers. Off by default.
- `?queue=1`: draw queue and civilian labels in dev with debug enabled. Off by default.
- `?strict=1` or `?strict=0`: make invalid act/phase transitions throw (default in dev) or be ignored with a console warning (default in production)

In dev, the console can drive the act/phase state: `game.progress.advancePhase()`, `game.progress.transitionToPhase('queue')`, `game.progress.reset()`. The overlay shows the current `act / phase`.

## Source layout

```text
src/
├── app/          entry point (main.ts)
├── core/         Game coordinator, GameLoop, Renderer, config, i18n, settings
├── camera/       CameraRig (establishing shot + third-person follow and look)
├── world/        polling-unit blockout, data-driven markers, collision
├── player/       character appearance, PlayerController (walking)
├── input/        InputManager, semantic actions, keyboard + pointer/touch sources
├── interaction/  InteractionSystem (nearest usable point, one press fires it)
├── election/     act + phase state machine, tutorial, voter queue, officials, accreditation
├── npc/          Civilian simulation state and the queue's 3D view
├── ui/           HUD screens and prompts
├── assets/       AssetLoader (cached GLTF/GLB)
├── debug/        dev overlay
├── testing/      small DOM stand-in for unit-testing HUD classes
└── styles/       global CSS
```

Later systems (`phone/`, `results/`, `audio/`) get their own folders when they are built. See `AGENTS.md`.

Key rules:

- `Game` coordinates systems; it doesn't contain gameplay logic.
- Gameplay reads semantic actions (`input.wasPressed('interact')`), never raw keys.
- Only `GameLoop` calls `requestAnimationFrame`.
- Game state is kept separate from Three.js objects. `game.progress` (an `ActStateMachine`) holds the current act and phase; other systems read it and subscribe to `progress.events` rather than keeping their own copy.
- Every system that adds listeners or GPU resources has a `dispose()`.

## Polling-unit pedestrians

- **Collision:** NPCs and the player collide with the same wall boxes (`CollisionWorld`). Each person has a body radius; a step that would come inside someone else's radius *and* close the distance is held back. Queue members simply wait; free walkers sidestep, or after 3 s blocked. No pushing.
- **Routing:** arrivals walk `arrivalOutside → gateEntry → pollingAreaEntry → queueApproach → queueBack`, defined as `route_point` markers in `src/world/markers.ts` and validated against the real colliders in `routes.test.ts`.
- **Queue:** `VoterQueue` order is authoritative; each slot is free / reserved / occupied. The player is a normal occupant, newcomers join behind the current tail, and a release shifts everyone forward. `reset()` clears reservations.
- **Arrival pacing:** 12–28 s base interval, occasional 25–45 s pauses, irregular, slowing or pausing when the line is long (`config.ts`).
- **Debug (dev or `?debug=1`):** F6 / `?colliders=1` shows collider boxes and body radii (red = blocked), F7 / `?routes=1` shows remaining waypoints. The debug overlay lists queue slot states, arrival timer and pending arrivals.

## Voter assistance (Act 1)

Optional, non-combat help moments come from the procedural cases (`src/election/scenarios/`): a voter at the wrong polling unit, signage confusion, a voter with a cane who needs priority, a fingerprint fallback, and so on. Each case attaches to an ordinary roster voter, who gets a floating marker while waiting for help. (Act 1 originally also had three fixed, stand-alone helpers: a lost voter, a first-time voter and an elderly voter. They were removed after Prompt 42 because they sat outside the NPC roster, had no casual conversation path and always showed a help marker.)

- **Flow:** *Talk* → a small card (not a modal; movement is never locked) → one helpful button, or **Not now** (Enter helps, Escape skips) → a short thank-you. The card closes by itself after 20 s, if you walk away, or if another card (accreditation, ballot) opens.
- **Once per run:** helping completes a request for good; skipping lets you ask again. `VoterAssistance` (`src/election/assistance`) is pure logic with a `helped` event. Helping now earns a little standing in `CivicMetric` (see below).
- **Reset:** the Act 1 reset clears all open and completed help requests.
- **Copy:** English and Nigerian Pidgin in `translations.ts` (`assist.*`). The player speaks as a fellow voter, never as an official, and gives only general directions.
