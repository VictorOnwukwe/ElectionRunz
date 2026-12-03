# ADR 0004 — Seeded investigation scenarios

- **Status:** Implemented, Prompt 42 (2026-11-30). Not committed (user reviews and commits).
- **Code:** `src/investigation/scenarioPools.ts` (authored pools), `ScenarioGenerator.ts` (pure generator + solvability/timing checks), `ScenarioSession.ts` (run owner), `src/ui/InvestigationDebugPanel.ts` (dev only), wiring in `src/core/Game.ts`, checkpoint field in `src/core/checkpoint/CheckpointStore.ts`.

## Decisions

**One run seed.** Each new run gets a seed (`newRunSeed`, 8 base-36 chars; the only unseeded draw). It keys both the population (`PollingPopulationDirector.reset(seed)`, so roster ids `npc:<seed>:<n>`, personalities and post-vote intentions) and the scenario. This supplies the run seed that ADR 0002 left at the fixed `polling-unit-1`. Saves carry the seed back, so a resumed run rebuilds the same people and the same scenario.

**Authored, finite variants.** Three variants: `concern_near_close` and `concern_midday` (credible, weights 4 and 3) and `benign_meeting` (no threat, weight 3). They differ in hidden truth and one broad fictional report window (14:00 or 12:15). They never model methods, routes, entry points, equipment or real security weaknesses. Claims, objectives, the mission title and their wording are identical in every variant, so the journal never reveals which one is running.

**Cast slots, bound to the opening population.** Only the opening population is deterministic per seed (`civ_01`–`civ_08` and three officials, registered in fixed order), so the generator casts from it. Ambient arrivals stay ordinary. Slots:
- `witness_a`: firsthand; vendor, resident or observer only.
- `witness_b`: firsthand.
- `witness_c`: firsthand; cast only when `witness_b` steps out.
- `insider` and `confirmer`: each firsthand on the true purpose, in separate groups.
- `echo`: hearsay in `witness_a`'s group, so it is never a corroboration.
- `decoy`: an unreliable belief that contradicts the truth.
- `antagonist`: an abstract allegiance with no knowledge; credible variants only.

The optional echo and decoy never take the last uncast person, so someone ordinary always remains. Eligibility uses only visible roles, never appearance, personality or anything hidden. Officials are report recipients and are never cast.

**Isolated streams.** The generator draws on four streams:
- `scenario_variant`: which variant runs.
- `npc_assignment`: who fills each slot.
- `source_schedule`: each cast member's schedule.
- `clue_text`: clue wording, per visible role; two clues about different people never share wording.

`prop_assignment` is reserved for Prompts 50–51, and nothing draws from it yet. Ambient `Math.random` cannot shift any of these streams.

**Schedules go through Prompt 41's API.** Each slot gets a preset:
- `stays_all_day`: long_stay.
- `steps_out_midmorning` / `steps_out_late_morning`: leave_and_return, with a dwell after deposit and an absolute return time.
- `natural`: the person's own seeded intention.

The session applies presets with `population.forceIntention(bodyId, …)` before anyone votes. There is no parallel scheduler. Decoys and the antagonist also get presets, so "stays all day" is not a witness tell.

**Validation of every generated scenario.** Each scenario passes `validateInvestigationContent` (with the en/pcm text lookup) and `checkScenarioSolvability`:
- Essential discover objectives need a source who is reliably present for at least 30 minutes inside the window.
- Corroborate objectives, and every reported claim, need two reliable firsthand sources in different groups. A report only resolves on a corroborated claim, so this is the attainable prevention route.
- "Reliable" excludes any presence that depends on returning, and `natural` schedules.
- Required claims must be true, and only beliefs may be false.
- Every true claim that a rumour contradicts needs a reliable firsthand source.
- Credible variants have exactly one knowledge-free antagonist; the benign variant has none. Nobody is cast twice.

A failed attempt redraws from the same streams (still deterministic), up to 8 times. If every attempt fails, the run stays inert rather than running a broken scenario. Across the 200-seed sweep, every seed passes on its first attempt.

**Lifecycle.** `ScenarioSession.begin(seed, variant?)` runs at construction and at every reset: it generates, casts and applies schedules. `activate()` loads the runtime when Act 2 starts or a saved Act 2 run resumes. Mission, evidence and objective state stay with `InvestigationRuntime` (Prompt 40). Learned-state changes autosave in Act 2.

**Persistence (save schema stays v1).** The optional `gameplay.investigation = { seed, variantId, revision, snapshot? }`:
- Every act saves seed, variant and revision; only Act 2 saves include the learned-state snapshot.
- On load, a malformed field is dropped; the rest of the save survives and the run gets a fresh seed.
- Resume regenerates from the saved seed with the saved variant forced, so a weights change in a later build cannot reroll it, then restores the snapshot. A snapshot for a different seed is refused.
- Legacy saves without the field start a fresh scenario.
- Limit: changing the pools or cast order in a future build can change the cast for an old seed. Record that as a migration if it ever matters.

## Rule changes to earlier owners (demonstrated by this prompt's tests)

1. **`resolveSources` (ADR 0001):** only *firsthand* held evidence uses up an independence group. Before this fix, hearing an echo first marked its firsthand origin as "not independent", and corroboration dropped to `partial`: a soft lock. A regression test is in `investigation.test.ts`.
2. **`EvidenceJournal.derive` (Prompt 40):** a contradicting account still makes a claim `disputed`, unless the claim is corroborated and every rival has fewer independent firsthand sources. In that case the rival stays `disputed` and the claim stays `corroborated`. Equal-weight conflicts dispute each other exactly as before. Without this rule, hearing one rumour made the true claim permanently unreportable.

## Development tooling (DEV builds only, never in production)

The **scenario ▸** panel sits at the top right, under the clock. It shows seed, variant, threat and attempt; each cast member's slot, body, role, schedule windows (`*` = depends on return), live availability and knowledge; the clues; objectives and evidence. It offers:
- **Restart with seed** (seed plus `auto` or a variant), which is the fixture selector.
- **Copy seed**, which copies to the clipboard and logs to the console.
- **Tell nearest**, which records whatever the person within 4 m holds, through the same deduplicated domain event the dialogue engine emits. It stands in for authored investigative dialogue (Prompt 53).

`window.game.scenarioSession` is exposed only in DEV. The production build contains no panel code (verified by grepping `dist`).

## Seed sweep

Run `npx vitest run src/investigation/scenarioGenerator.test.ts`. It covers 200 seeds and checks:
- every seed is valid, solvable and localized on its first attempt, and reproducible;
- every variant, witness role, schedule and rumour pairing appears;
- there are more than 40 distinct clue sets;
- no contradictions, no hidden labels in clues, and no primary path that needs a return.

It also runs each variant through the real mission graph to `complete`, the benign variant with no antagonist, and a witness-away/gone fallback.

## Not done here

- ~~No scenario revision (Prompt 43).~~ Implemented by ADR 0005: credible variants now generate one prevalidated revision variant, and saves store the starting template as `variantId` even after a revision (the revision lives in the snapshot).
- No authored investigative dialogue or phone UI (Prompts 44 and 53). In normal play the player cannot yet obtain evidence; only the dev **Tell nearest** shortcut does.
- Mood-driven safe departures can still remove even `stays_all_day` sources; the objectives' authored partial outcomes cover that.
- Timing checks assume the player is investigating from 30 fictional minutes in. A very late Act 2 start in `concern_midday` can still miss the 12:15 report window.
