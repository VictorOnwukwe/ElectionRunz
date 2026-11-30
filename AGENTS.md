# AGENTS.md

## Required reading and checkpoint

Read `PROJECT_CONTEXT.md`, `PRD.md`, `ELECTION_DAY_EXTENDED_GAME_VISION.md`, `INVESTIGATION_SYSTEM_SPEC.md`, `RELEASE_1_ACCEPTANCE.md` and the relevant section of `ACT_2_IMPLEMENTATION_PROMPTS.md` before substantial edits.

Prompts 1–39 are completed according to the developer. Prompt 35 (clock) and Prompt 36 (investigation contracts, see `docs/adr/0001-investigation-scenario-contracts.md`) are implemented; Prompt 37 (NPC identity/routines, see `docs/adr/0002-npc-identity-and-routines.md`) is implemented; Prompt 38 (conditional MCQ dialogue) and Prompt 39 (universal conversations and social memory, see `docs/adr/0003-universal-conversations-and-social-memory.md`) are implemented; next is **Prompt 40**. Do not rerun completed work. Earlier unfinished Act 2 sequences after 39 are superseded; current release gate is Prompt 64. Actual repository state must be inspected, not inferred from documents. Use the current task's scope, and update docs when implementation decisions change.

## Product invariants

- Browser-based 3D civic-action game; prevention, investigation and civic participation are primary. First release includes polling-unit resolution and optional fictional pursuit; collation is deferred.
- All human NPCs have a casual interaction path or temporary busy acknowledgement where appropriate. No mission-only interaction icons; knowledge, personality, allegiance and role are separate. A neutral greeting or proximity cannot compromise cover.
- All essential missions have valid clues and alternative sources or graceful partial/expired outcomes. Evidence is provenance-aware; independent corroboration cannot be farmed. Scenario revision preserves observed facts and supports re-verification.
- No runtime LLM, AI API, real-world attack planning, real election feeds or personalized political persuasion. All parties/candidates/results are fictional. Never expose or log private vote choice for later gameplay.
- Election officials retain procedural decisions; user role is civilian. Verify applicable official INEC sources before factual procedure copy, record publication/version and date consulted. Unverified details must stay explicitly simplified/fictional.
- Physical discovery is planned for Prompts 49–50. Use generic fictional props, benign objects and an official-led secure/clear state. Only unique confirmed secured resources reduce Threat Capability; never player weapon pickup/use, real concealment guidance or operational modeling. Maintain one ledger, distinct from Readiness; preserve secured IDs on revision and restore, and consume frozen capability at crisis evaluation. Partial securing must visibly reduce authored intensity even on a loss branch; prevention remains achievable without exhaustive discovery.
- Fictional crisis and optional arcade pursuit are not real-world civic safety guidance. Do not simulate real attack tactics, actual security weaknesses or pursuit/evasion techniques. Respect safe civilian departure; no victim-blaming scores.

## Architecture

Use existing TypeScript/Three.js/Vite stack and existing owners rather than duplicating systems. Authoritative state independent of meshes, animation and UI. One clock, one phase owner, one director/cadence owner, one incident lifecycle, one unique ballot box, one player bike. Use typed domain events with IDs and deduplication. Mission/evidence/scenario changes are transactional where needed. Deterministic run seed and isolated RNG streams; no per-frame random story changes. Hidden state is projected into a player-known read model; client-side secrecy is best-effort, not anti-cheat.

Prefer finite state machines, small data-driven authored graphs, explicit conditions/effects and validators. Avoid premature ECS, generic workflow engine, heavyweight navmesh or physics, city simulation, large dependencies and duplicated dialogue systems. Keep NPC IDs stable across rendering pools; routines must not override voter lifecycle or queue reservations. Respect walls and entrances; use existing collision/route helpers. Interaction cancellation must release reservations and input locks. Use development-only diagnostics; strip hidden info from production UI and logs.

## Difficulty and time

Use one typed shared profile. Easy stronger hints and recovery; Medium baseline; Hard subtler clues, more overlap and stronger consequences. Preserve factual rules, accessibility and attainable prevention paths on all modes. One simulation clock drives deadlines and schedules; explicit pause/settings and hidden-tab suspension stop time, bounded dialogue reading policy prevents unfairness. No retroactive offline-time advance. Persist selected difficulty; do not secretly change it.

## Performance, mobile, persistence

Desktop/mobile browser from day one. Use semantic actions, touch/keyboard equivalence, camera/modal focus, clear text, subtitles and reduced-motion controls. Bounded NPC populations, low-frequency directors, local checks, shared materials, culling, disposal. Targets ~30 FPS mobile/~60 desktop where feasible; report measured environments, not invented benchmarks.

Version and migrate saves. Restore seed, clock, scenario revision and dependent state without reroll. Explicitly document checkpoint boundaries. Never store real voter details, secrets or unnecessary private choices. Clean reset of timers/listeners, NPC slots, reservations, UI locks, vehicle, event logs and resources. Test reset at multiple phases and terminal paths.

## Model routing

| Task | Preferred model | Escalation |
|---|---|---|
| Routine feature wiring | Gemini 3.8 Flash Medium | High if multi-system |
| Complex gameplay and integration | Gemini 3.8 Flash High | GPT-6.2 Sol |
| Structured content, tests, bounded implementation | DeepSeek V4.1 Flash (trial) | Gemini if quality/integration fails |
| Architecture, diagnosis, review | Claude Sonnet | Claude Opus for material risk |
| Exceptional architecture gate | Claude Opus | GPT Astra second opinion only if justified |
| Exceptionally difficult implementation/refactor | GPT-6.2 Sol | GPT Astra if high-risk unresolved |
| Spatial layout and 3D reasoning | Gemini 4 Hydrogen | Appropriate implementation model |
| Mechanical edits | GPT-6 Luna | Stronger model if scope grows |

These model labels reflect developer preferences; do not assume availability, pricing or benchmark performance. DeepSeek starts as a bounded trial with measurable acceptance. Premium models are not mandatory for every task; use them when uncertainty or downstream risk justifies cost. Do not loop through repeated weak attempts; escalate after a serious failed repair or earlier if evidence warrants. Development models never run inside the shipped game.

## Execution and reporting

1. Inspect actual repository, current branch/commit, dependencies and tests. Identify owners and scope.
2. Implement smallest coherent change, preserving accepted behavior. Adapt recoverable file/import mismatch; do not stop needlessly.
3. Add targeted tests and fixtures; run available lint/typecheck/test/build commands and browser verification. If unavailable, explain exactly what remains unverified.
4. Check localization, mobile, reset and persistence when affected. Keep debug fixtures out of production UI. Do not commit secrets or unlicensed assets.
5. Commit a scoped stable change if workflow authorizes it, using prompt's commit message. Otherwise report proposed message. Never claim a commit or test not performed.

Completion report: Changed / Behavior / Tests and evidence / Remaining blockers / Commit status.

End every implementation response with **Manual Playtest — Prompt N** as defined in the prompt file: actual startup commands and conditions, numbered player actions paired with observable expected results, deterministic dev fixtures for rare events, negative/regression/reset checks, pass/fail and evidence to capture. Never invent controls or claim a test not run. Review-only tasks supply an executable verification plan; implementing agent delivers actual instructions.
