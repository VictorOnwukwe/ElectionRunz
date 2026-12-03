# PROJECT_CONTEXT.md

## Read first

Election Day (Election Runz project) is a browser-based 3D Nigerian civic-action game. The process is the game. The player is an ordinary, politically neutral citizen, not an election official, security officer or party agent.

> CAST YOUR VOTE. FOLLOW THE RESULT. STAY UNTIL IT COUNTS.

## Current implementation checkpoint

**User-reported completed through Prompt 40.** Act 1 completed through Prompt 30. Act 2 Prompts 31–34 established its phase architecture, Polling Unit Readiness, observation/situational awareness and local crowd mood. The repository itself was not inspected for this documentation revision; agents must verify actual code and preserve working behavior.

**Prompt 35 (election clock) is committed** (`src/election/clock/ElectionClock.ts`, config `clock`). **Prompt 36 (investigation, evidence and scenario contracts) is implemented as contracts only:** `src/investigation/` (types, content validator, pure revision/corroboration/fallback rules, player-known journal projection, seeded RNG streams, test fixture) and `docs/adr/0001-investigation-scenario-contracts.md` (ownership map, revision/invalidation rules, availability fallback, terminal invariants, save versioning). **Prompt 37 is implemented:** `NpcRoster` and population routines now use the identity/availability contracts, with seeded personalities, bounded social history and clock-driven departure/return. See `docs/adr/0002-npc-identity-and-routines.md` for ownership and the within-run persistence boundary. **Prompt 38 is committed:** the validated, conditional MCQ dialogue engine (`src/dialogue/`) with one active conversation lock, trust/topic memory, defer/withheld routing, English/Pidgin and a dev `F8` talk key. **Prompt 39 is implemented:** every human NPC now has one neutral, yielding Talk affordance (voters, officials, observers, vendors, residents, scammers, witnesses and dev-assigned hidden antagonists), a 50-line bilingual casual library whose role/personality/mood/clock/queue/prior-meeting variants never change the choices, and bounded per-run social memory (`src/dialogue/SocialMemory.ts`); see `docs/adr/0003-universal-conversations-and-social-memory.md`. **Prompt 40 (mission graph, clues and evidence journal) and Prompt 41 (post-vote retention) are in the repository history.** **Prompt 42 is implemented in the working tree (not committed):** seeded investigation scenarios. One run seed now keys the population and the scenario; three authored variants (two credible, one no-threat) are cast onto the opening population with schedules applied through the Prompt 41 intention API, validated for solvability/timing, saved as `gameplay.investigation` (schema still v1) and restored without reroll. A DEV-only scenario panel offers a seed/variant selector and seed export. See `docs/adr/0004-seeded-investigation-scenarios.md`, including two corrected Prompt 36/40 evidence rules. Also uncommitted: the three fixed stand-alone Act 1 helpers (lost, first-time and elderly voter, with permanent diamond markers and no roster identity) were removed; voter help now comes only from procedural cases on roster voters. Dev builds add a collapsible debug overlay and floating NPC id tags. **Prompt 43 is implemented in the working tree (not committed):** hidden Cover Integrity (undetected / suspicion raised / exposed) that only a sensitive or investigative question to the hidden antagonist can move; a visible guarded reaction or abrupt exit; one authored, prevalidated scenario revision per credible run, applied atomically, with a recovery lead and report; Hard reveals the revision only after a discovered contradiction; cover and revision saved and restored without reroll. Investigative choices exist only in a DEV fixture until Prompt 53. See `docs/adr/0005-cover-integrity-and-scenario-revision.md`. **Next task: Prompt 44 — phone missions, evidence and verification.** Use the current `ACT_2_IMPLEMENTATION_PROMPTS.md`; Prompts 31–40 remain completed history. Preserve Act 1 history and existing ADRs. Motorcycle arrival retrofit is Prompt 55, not an instruction to restart Act 1.

**Remaining release roadmap:** 41 population retention; 42–49 investigation/evidence/coordination; 50–51 discovery/resource ledger and missions; 52–53 director and authored chains; 54–55 bike and neighborhood retrofit; 56–60 close/count, crisis, pursuit and assessment; 61–65 report, persistence, balance, polish and final release gate. New work is planned, not verified implementation. Each prompt requires exact developer-facing manual playtest steps.

## Sources of truth

- `PRD.md`: current scope, requirements and acceptance principles.
- `ELECTION_DAY_EXTENDED_GAME_VISION.md`: design intent and future releases.
- `INVESTIGATION_SYSTEM_SPEC.md`: mission, dialogue, evidence, cover, scenario and director contracts.
- `RELEASE_1_ACCEPTANCE.md`: release test matrix and gates.
- `AGENTS.md`: engineering workflow and model selection.
- `ACT_2_IMPLEMENTATION_PROMPTS.md`: ordered work, Prompt 41 onward (release gate 65).
- `docs/adr/`: architecture decisions; ADR 0001 fixes the investigation/evidence/scenario contracts. Note: "scenario" in `src/election/scenarios/` means procedural polling-unit *cases*; the investigation *scenario* (variant/revision) lives in `src/investigation/`.

If archived plans conflict with this revision, use this revision for future work. Inspect the code before adopting suggested type or module names.

## Release 1: The Polling Unit

The first public release ends with the polling-unit outcome, not a pre-count cliffhanger. The prior plan separated counting into Act 3; this revision brings polling closure, counting and the fictional crisis resolution into the first release. Result transport, collation, higher collation and final election declaration remain later work. Do not build them yet.

Flow: setup → motorcycle ride and parking → existing accreditation/voting → investigation and civic coordination → pre-count evaluation → prevention/containment or optional fictional pursuit/recovery → official assessment/count or unresolved outcome → report/replay.

Act 2's definitive objective is to **gather credible information and prevent negative outcomes**. Investigation is the primary mission chain; civic assistance and procedural incidents create meaningful competing priorities. A high-performing player must have a satisfying path with no snatching, including on Hard. The optional pursuit is a second chance in fictional gameplay, not a better reward or real-world instruction.

## Core systems

- Autonomous voters arrive, queue, accredit, receive ballot, vote privately, deposit and leave or remain. Polling does not wait for the player. Preserve collision, entrances, slot reservations and queue order.
- All human NPCs are conversational: greeting, small talk, role/context-specific responses; busy officials may acknowledge and defer, and private voting is not interrupted. Only some know useful facts. Neutral interaction affordance; no hidden mission/allegiance labels.
- NPC identity, role, personality, knowledge, mood, schedule, familiarity and allegiance are independent. No inference based on ethnicity, appearance or clothing.
- Authored branching MCQ conversations change trust/willingness and reveal information only from actual NPC knowledge. No universal correct answer; choices depend on personality/context. Ordinary greetings are always safe.
- Clue-based missions, independent corroboration, alternative sources and time windows. No mandatory riddle that depends on unavailable NPC or unreadable visual detail.
- Cover Integrity is hidden. Sensitive investigative disclosure to a hidden antagonist can trigger a visible guarded reaction and controlled fictional scenario revision. Mere proximity or greetings never expose cover. Preserve historical facts, revalidate only affected predictions, provide recovery leads.
- One game clock, versioned seeded scenarios, data-driven dialogue, evidence journal, bounded Election Director, no runtime LLM/API.
- Civic Trust = public confidence; Readiness = simulated resilience; local mood = short-term reaction; evidence quality = verified information; cover = investigation exposure; pressure = unresolved civic conditions. Avoid double-scoring or score farming.
- New planned physical discovery path (Prompts 50–51): find generic fictional suspicious props through exploration, NPC leads or phone reports; officials confirm and secure them. Benign objects and mere reports do not reduce Threat Capability. Secured IDs persist across scenario revision/reload. Capability is distinct from Readiness and controls abstract intensity of a later crisis (56–58), even if the fictional box-loss branch still occurs. No player weapon handling or tactical simulation. Optional civilian utility props are separate. Final report credits actual confirmed securing; all modes retain a prevention path without exhaustive search.
- Easy guided/forgiving; Medium intended baseline; Hard reduced clues, greater overlap and consequences. Election procedure and basic accessibility do not change.
- A unique persistent motorcycle, small fictional neighborhood, optional arcade pursuit. Medium failure threshold initially 1 km lead, configurable with grace period and course scale. Official-led custody assessment determines whether counting can resume.

- Post-vote retention (Prompt 41): seed provisional 10% immediate departure, 25% stay 30–60 fictional minutes, 40% stay through counting, 25% leave and intend to return. Clock-relative deadlines, autonomous social activities, distinct logical absence/presence, safe departure, same-ID return with memory and voted flag, fair bounded admission and mission fallback. The reported excessive departures are the reason for this targeted extension; actual implementation must be inspected.

## Technical constraints

TypeScript, Three.js, Vite, GLB/glTF, existing browser persistence, semantic input, desktop/mobile browser. Use bounded simulations, low-frequency updates, state separate from rendering. Do not add live LLM, backend/account system, real political data, or heavyweight simulation without approval. Preserve private ballot choice and political neutrality. Real election procedure needs current official-source review before factual claims; this fictional game is not official election advice. Do not model real-world attack tactics or security weaknesses.

## Development workflow

Quality and reliability first, cost second. Gemini 3.8 Flash Medium/High primary implementation; DeepSeek V4.1 Flash trial for bounded coding, authored content and tests; Sonnet architecture/diagnosis; GPT-6.2 Sol difficult implementation rescue; Opus exceptional architecture gates; GPT Astra exceptional integration/debugging/independent review. Gemini 4 Hydrogen spatial specialist; Luna mechanical edits only. Use actual available model labels; these are task-routing preferences, not verified benchmarks. Read, inspect, implement, test, fix and report. Never stage, commit, amend, push or publish changes; leave edits in the working tree for the user. Suggested commit messages are reference only. End every implementation response with the mandatory case-by-case Manual Playtest Markdown guide in `ACT_2_IMPLEMENTATION_PROMPTS.md`. Never invent test results.
