# ADR 0002 — NPC identity and clock routines

- Status: Implemented, Prompt 37 (2026-11-30)

`NpcRoster` owns run-scoped logical IDs, seeded authored personality, role, schedule,
availability and bounded social history. Population owns body registration and movement;
QueueSystem and Civilian retain voting, stations and reservations. `rebind` permits render
adapters to change body IDs without losing logical history. The current renderer continues
to reuse the same body's appearance on return. No knowledge or allegiance is inferred or
stored here: those belong to scenario assignments in Prompt 41. Dialogue will supply
idempotent social event IDs; history caps at 64, familiarity at 8, with no score effects.
This updates ADR 0001's planned dialogue ownership of social memory: dialogue supplies
changes, roster stores them. Current mood is passed separately through `socialContext`.

Population receives `nowSeconds` from ElectionClock; it does not accumulate schedule time.
Every ten fictional seconds it requests departures at safe, stationary, post-vote ambient
boundaries. Exceptions, holds, ballots and queue slots block departure. Existing route and
collision helpers own the walk. Social membership is removed before a scheduled exit.
The observer, resident and vendor have authored protected windows; the resident/vendor
remain ordinary voters until their existing voting journey finishes. Officials keep their
posts and return a busy acknowledgement contract during duty. No dialogue UI is added.

A departed body is removed from simulation/rendering but retained offstage with its
logical record and voter flags. Re-entry occurs only at an unoccupied road spawn, follows
the gate route, respects the live population cap and never votes again after voting.
Missed return windows advance to a later window or become `gone`. `away` versus `gone`
feeds the existing `resolveSources` fallback interface. Authored source-specific windows
can be configured before departure; actual clues and alternate objective content remain
Prompts 40–41. No essential source is assigned in this prompt.

Configuration: `NPC_ROUTINES` contains half-open fictional elapsed-second windows for
voter/vendor/resident/observer/official. `setRoutine` validates authored overrides.
`PollingPopulationDirectorOptions.runSeed` controls configuration. Since Prompt 42 the game supplies
a per-run seed (saved and restored), and `reset(seed)` re-keys a new run; see ADR 0004. Personality uses
an isolated seed-and-logical-ID stream; ambient arrival jitter cannot consume it. Ambient
arrival choices remain existing nondeterministic behavior. The roster caps at 256 logical
people including officials; once exhausted, new ambient arrivals stop, returns continue.

## Checkpoint boundary

“Persistent” here means across movement, voting, render removal and return **within the
loaded run**. Existing milestone saves still reconstruct the population; this change does
not claim full world resume. No NPC history/knowledge/ballot choice is written to storage.
Atomic roster/history/seed persistence with scenario state remains Prompt 41's integration
and the later save gate. Reset clears offstage bodies, social history, event sequences and
IDs, then rebuilds the original population. No save schema change or migration is needed.

## Evidence

Automated tests cover 100 configuration seeds, duplicate events, history caps, render
rebinding, private/busy/away/gone states, authored-window validation, source fallback,
queue and booth reservation preservation, routed departure/return and five repeated resets.
Existing queue, collision, localization, mobile layout and checkpoint suites remain passing.
Browser smoke check: local in-app browser, setup through arrival, autonomous population and
identity diagnostics visible, no captured console errors. This is not a full-day playtest,
real-device mobile validation, or measured performance benchmark. No lint script exists.
Development diagnostics use the existing debug overlay; no player-facing copy was added.
