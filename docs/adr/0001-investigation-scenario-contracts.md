# ADR 0001 — Investigation, evidence and scenario contracts

- **Status:** Accepted (Prompt 36). Contracts only; runtime owners arrive in Prompts 37–42.
- **Date:** 2026-11-30
- **Code:** `src/investigation/` — `contracts.ts` (types), `validateInvestigation.ts` (static content validator), `investigationRules.ts` (revision, corroboration, source fallback, event dedupe), `journal.ts` (player-known projection), `rng.ts` (seeded streams), `fixtures/exampleInvestigation.ts` (test fixture, not imported by the game).

## Context

Act 2 needs authored missions, NPC knowledge, provenance-aware evidence, hidden cover and one controlled scenario revision, with no runtime LLM. Before this prompt the repository had working owners for the clock, acts/phases, population, queue, observation, readiness, mood, voter assistance and procedural cases, but no NPC identity layer, dialogue graph, mission/evidence model, phone, seeded RNG or investigation persistence.

## Existing interfaces and how investigation plugs in

| Owner (file) | Authoritative state | Integration point for investigation |
|---|---|---|
| `ElectionClock` (`src/election/clock/ElectionClock.ts`) | Fictional elapsed seconds, pause reasons, reading allowance, fired milestones | Only time source. Objective windows use the same unit as milestones (fictional minutes since midnight); evidence `acquiredAtSeconds` uses `elapsedSeconds`. Dialogue calls `setReading(true)` (bounded slow-down, never a freeze). |
| `ActStateMachine` + `acts.ts` | Act and Act 2 phase | Phase is a *dominant mood*, not a script. Missions read phase; they never drive it directly (the future director requests transitions). |
| `PollingPopulationDirector` / `Civilian` (`src/npc/`) | Spawned bodies (`civ_XX` pool ids), voter lifecycle, groups | Prompt 37 adds the logical `NpcId` → body mapping and emits `NpcAvailability`. Lifecycle and queue reservations stay authoritative; investigation never moves NPCs. |
| `QueueSystem` / `AccreditationService` / `OfficialService` (`src/election/`) | Queue order, service, official activity | Read-only for investigation. Officials remain decision owners; reports are information, not commands. |
| `InteractionSystem` (`src/interaction/`) | Nearest enabled point, interact edge | Dialogue (Prompt 38) registers ordinary points with `onInteract`; no second interaction framework. One neutral affordance for every human NPC. |
| `VoterAssistance` (`src/election/assistance/`) | One-step help conversations | Kept as is. Prompt 38 may route its cards through the dialogue engine later; until then they coexist with one active-conversation lock. |
| `ProceduralScenarioDirector` (`src/election/scenarios/`) | Procedural polling-unit *cases* (wrong PU, spoiled ballot…) | Unrelated to the investigation *scenario*. Separate names, IDs and state. Becomes an incident source under the incident owner (Prompt 45). |
| `ObservationSystem` (`src/election/observation/`) | Situations, noticed flags, clue lines | A noticed situation may later open an objective via an event; observation itself records no evidence. |
| `PollingUnitReadiness` (`src/election/readiness/`) | Five readiness dimensions | Changed only by coordination outcomes (e.g. a verified report acknowledged), via `improve(..., { once })`, never by collecting evidence. |
| `CrowdMood` (`src/election/mood/`) | Short-term intensity (not saved) | Rumours (Prompt 44) feed `eventApplied`; investigation does not read mood for truth. |
| `CivicMetric` (`src/election/civic/`) | Civic Trust | Unchanged; no trust from greetings. |
| `CheckpointStore` (`src/core/checkpoint/`) | Versioned save (`version: 1`), optional fields per act | Gains an optional `investigation` field (see persistence). |
| Phone | — (does not exist yet) | Prompt 43 renders `JournalView` only. |

## Decisions

### 1. Ownership (one owner per state)

| State | Owner (planned) | Others |
|---|---|---|
| Fictional time | `ElectionClock` (exists) | read only |
| Logical NPC identity, availability, routine | NPC identity layer over population (Prompt 37) | emits `npc_availability_changed` |
| Variant, revision, hidden truth, assignments | Investigation scenario owner (Prompt 41) | nobody else reads truth |
| Active conversation, per-NPC trust/social memory | Dialogue engine (Prompt 38/39) | emits `knowledge_disclosed`, `cover_signal` |
| Objectives | Mission owner (Prompt 40) | listens to evidence/disclosure events |
| Evidence records and status | Evidence owner (Prompt 40) | `independentSourceCount` decides corroboration |
| Cover integrity | Cover owner (Prompt 42) | requests a revision; never applies it |
| Cadence/selection | One director (Prompt 49) | selects; never mutates other owners' state |
| Player-known view | `projectJournal` | UI consumes only this |

There is no global event bus. Each owner exposes a `TypedEmitter` (as every existing system does) carrying `InvestigationDomainEvent`s. Event IDs are deterministic (`domainEventId(type, ...parts)`), and each consumer keeps an `EventDeduper`, so a replayed or re-emitted event applies once.

### 2. Identity and hidden state

`NpcProfile` (role, personality, schedule) is not secret and independent of appearance. Allegiance and knowledge are **per variant** in `ScenarioVariantDef.assignments`, so they can change only through an authored revision, and nothing that renders an NPC can see them. `NpcId` is logical and run-scoped; pool ids (`civ_04`) are rendering detail.

### 3. Evidence provenance and corroboration

Each `EvidenceRecord` stores claim, knowledge, source NPC, independence group, access (firsthand/hearsay/belief), acquisition time, applicable revision (`null` = durable observation) and status. Corroboration = at least two distinct independence groups among **firsthand** records. Hearsay carries the group of whoever it came from, so an echo never corroborates its origin; re-talking to the same NPC produces no new record (one record per source+knowledge). Trust in a speaker changes willingness to talk, never the claim's truth.

### 4. Atomic scenario revision and invalidation (`applyScenarioRevision`)

Pure function; the caller commits everything it returns, together, then saves. Rules:

1. Target must be an authored revision whose `revisionOf` is the running variant; revisions cannot chain or change threat level (validator). Cap 1 per run, cooldown 600 fictional seconds (policy object, tunable).
2. Observations are never changed. Predictions recorded under an earlier revision become `outdated` internally. Whether the player sees "outdated" is a projection choice (`showOutdated`; Hard waits for a discovered contradiction).
3. Listed objectives become `superseded` unless already terminal; listed recovery objectives open.
4. If an essential objective would be superseded and no recovery objective can open, the revision is refused (`no_recovery`) and nothing changes. The validator also rejects such content statically.
5. Exactly one `scenario_revised` event, followed by the derived evidence/objective events.

Variants are a small, authored, finite set of broad fictional conditions. There is no planner and no generated attack content.

### 5. NPC availability and fallback

`NpcAvailability`: `available`, `busy`/`private` (brief acknowledgement, defer), `away` (returns), `gone` (not this run). `resolveSources` lists who can still give an objective's claim (ignoring `gone`, marking non-independent options). With nobody left, the objective's authored `onSourceUnavailable` applies: `partial`, `expire` or `fallback` to another objective. The validator rejects an essential discover/corroborate objective that would simply `expire` while its claim has fewer than two independent source groups in any variant where it is true. Groups are counted as the runtime counts them: any access for a discover objective (a hearsay lead satisfies it), firsthand only for a corroborate objective (hearsay and belief never corroborate).

### 6. Dialogue

Declarative nodes/choices with semantic `TopicIntent`, a closed set of conditions and effects (no eval), max 4 choices, at least one unconditional choice per node, every reachable node can reach an exit. `greeting`, `small_talk` and `general_inquiry` can never carry `cover_signal` (validator). `disclose` only takes effect if the NPC actually holds that knowledge in the running variant.

#### Update (Prompt 38): dialogue engine

Implemented in `src/dialogue/` (`DialogueEngine`, `DialogueController`, `dialogueContent`) and `src/ui/DialoguePanel.ts`. Contract additions: conditions `personality_is`, `mood_at_most`, `choice_taken`; choice field `withheldNext`.

- The engine owns the single active conversation, per-NPC trust (clamped, capped per step) and conversation memory (taken choices, resume node). Knowledge, cover and objectives stay with their owners: the engine only emits `domain` (`knowledge_disclosed`, `cover_signal`) and `objectiveRequested` events with deterministic ids, deduplicated, so a replayed or repeated choice never applies twice.
- Content rule: do **not** gate a visible choice on `npc_knows` (the menu would reveal who knows). Use `disclose` + `withheldNext` so an ignorant NPC shows the same menu and answers in character. The example fixture's `npc_knows` gate is contract test data only.
- Runtime guard: a `cover_signal` on a cover-safe intent is ignored even if content has one. Used investigative/sensitive choices close (are not offered again) unless nothing else would remain.
- Busy/private/away/gone NPCs get a brief acknowledgement (`deferred`), never a lock. A conversation closes on walk-away, NPC `away`/`gone`/`private`, act change, reset; `busy` does not interrupt. Interrupted talks resume at their node (not after completion or reset).
- Game wiring: world answers for knowledge/evidence/objectives are empty stubs until Prompts 40-41. The player-facing "talk" affordance for every NPC is Prompt 39; until then F8 (dev only) opens a conversation with the nearest person. The engine's `snapshot()/restore()` exist but are not yet in the checkpoint (Prompt 59).

#### Update (Prompt 40): mission graph and evidence journal

Implemented in `src/investigation/`: `EvidenceJournal`, `MissionGraph`, `InvestigationRuntime` (composes both and is the one entry point for dialogue results). Contract additions: `ClueDef` / `content.clues`, `MissionStatus`, `reportedUnverified` on the snapshot.

- **Evidence:** one record per (source, knowledge); repeats and replayed events add nothing. Status is derived: corroborated needs two independent FIRSTHAND groups (hearsay and same-group echoes never count); a contradicting live claim makes both `disputed`; `outdated` (revision) and `disproven` (authoritative state) are sticky on the record. Historical records stay in the journal, but the claim-level status used by objectives/reporting is derived from current (non-outdated) records while any exist; a claim reads `outdated` only when no current record remains, so a fresh account can supersede a stale one. Speaker trust is not an input. Evidence ids are opaque hashes because the journal shows them; provenance is rebuilt from content on restore, so a forged save cannot upgrade independence.
- **Objectives** only move forward (`locked -> available -> active -> resolved | partial | expired | superseded`). A discover objective is met by any live record (a hearsay lead counts); corroboration needs two groups; reports resolve only on a corroborated claim and an unverified report ends `partial` when the window closes. A lost source applies the authored outcome (`partial`/`expire`/`fallback`). A prerequisite that ends unmet ends its dependents, so a mission always reaches a terminal standing. Recovery objectives that were never opened do not hold a mission open. Mission standing is derived from essential objectives; optional missions never affect primary ones.
- **Clues** are environmental text keyed to an objective and shown only while it is available/active. They name a visible role, never a person; the validator rejects a clue nobody can satisfy (`clue_unsatisfiable`), a claim mismatch and an orphan locked objective.
- **Dialogue** may point at an objective (`available -> active`) but never resolve one. Revisions commit through `InvestigationRuntime.commitRevision` (scenario, evidence and objectives together; a result that does not follow from the current scenario is refused).
- **Limits:** the game runs the runtime with empty content until the generator (41) and authored chains (50) exist; content NPC ids are bound to roster people in 41 (until then an id the roster has never seen counts as available). Not yet in the checkpoint (59); no phone UI (43).

### 7. Terminal state invariants

`TERMINAL_OUTCOMES`: `secure`, `prevented`, `contained`, `recovered_cleared`, `recovered_held`, `lost_unresolved`. One outcome per run, decided once at the count milestone from a frozen snapshot, immutable except the explicit recovery transitions from a loss; benign variants end `secure`; prevention never grades below comparable recovery. Objective terminal statuses (`partial`, `resolved`, `expired`, `superseded`) are never left, except active/available → superseded by a revision.

### 8. Deterministic randomness

`RunRng(seed)` gives one independent mulberry32 stream per named purpose (`RNG_STREAMS`), keyed by `hash(seed::name)`, with numeric state that round-trips through saves. Story decisions draw from these streams; existing ambient `Math.random` uses (chatter, audio, arrival jitter, procedural cases) stay as they are and are not story-relevant. No per-frame random story changes.

### 9. Persistence and save versioning

Investigation will persist as `InvestigationSnapshotV1` (scenario state, RNG stream states, objective statuses, evidence, processed event ids; cover added in Prompt 42) under an optional `gameplay.investigation` field. Plan:

- While the field is optional and additive, `SaveDataV1` stays `version: 1` (the same pattern as `readiness` and `clockSeconds`); a save without it starts the investigation fresh from the stored seed.
- The first incompatible change bumps `CURRENT_SAVE_SCHEMA_VERSION` to 2 with an explicit v1 → v2 migration in `CheckpointStore.load`; unknown versions are dropped as today.
- The inner snapshot carries its own `version`; an unreadable inner snapshot drops only the investigation, not the Act 1/2 progress.
- Saves never contain ballot choice or real personal data. Restoring never rerolls: seed, variant, revision and RNG states are restored, not regenerated, and offline time is never added.

**Amended by ADR 0004 (Prompt 42):** in `resolveSources`, only firsthand held evidence uses up an independence group. In `EvidenceJournal`, a corroborated claim outweighs rivals with fewer independent firsthand sources: the rival stays disputed.

## What happens when…

- **A witness disappears:** population marks the NPC `gone` → `npc_availability_changed` → mission owner calls `resolveSources`; another independent source is offered, or the objective's authored outcome (partial/expire/fallback) applies. Evidence already obtained from that witness stays.
- **The scenario changes:** cover owner requests revision → scenario owner calls `applyScenarioRevision` → on success commits scenario + evidence + objectives together and saves; observations stay, predictions become outdated internally, affected objectives are superseded and a recovery objective opens. On refusal nothing changes.

## Assumptions and limits

- A client-only game cannot hide state from developer tools. The guarantee is only that production UI, logs and the journal projection never read hidden fields; debug views are development-only.
- The example fixture is contract test data with placeholder text keys, not release content.
- The validator proves structural soundness, not timing solvability under every seed; the seed sweep (Prompt 41) covers that. The solvability guard rejects an objective whose effective window (after investigation start and close clamping) has no positive playable span, and counts a source only when it reliably overlaps that window by a positive lead.

## Migration path

Nothing existing was refactored. Prompt 37 maps logical NPCs to bodies and emits availability; 38 builds the dialogue engine on these node/choice types and `InteractionSystem`; 40 owns missions/evidence using `independentSourceCount` and `projectJournal`; 41 selects variants with `RunRng` and persists the snapshot; 42 adds cover and calls `applyScenarioRevision`. Each later prompt updates this ADR if it changes a decision.
