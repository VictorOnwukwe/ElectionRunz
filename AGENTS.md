# AGENTS.md

## Required reading and checkpoint

Read `PROJECT_CONTEXT.md`, `PRD.md`, `ELECTION_DAY_EXTENDED_GAME_VISION.md`, `INVESTIGATION_SYSTEM_SPEC.md`, `RELEASE_1_ACCEPTANCE.md` and the relevant section of `ACT_2_IMPLEMENTATION_PROMPTS.md` before substantial edits.

Prompts 1–40 are completed according to the developer. Prompt 35 (clock) and Prompt 36 (investigation contracts, see `docs/adr/0001-investigation-scenario-contracts.md`) are implemented; Prompt 37 (NPC identity/routines, see `docs/adr/0002-npc-identity-and-routines.md`) is implemented; Prompt 38 (conditional MCQ dialogue) and Prompt 39 (universal conversations and social memory, see `docs/adr/0003-universal-conversations-and-social-memory.md`) are implemented; Prompt 40 (mission graph, clues and evidence journal) is completed per developer report; Prompts 41–42 are in history; Prompt 43 (cover and scenario revision, see `docs/adr/0005-cover-integrity-and-scenario-revision.md`) and Prompt 44 (phone missions, evidence, messages and timeline, see `docs/adr/0006-phone-missions-evidence-and-messages.md`) are implemented in the working tree; next is **Prompt 45**. Do not rerun completed work. Earlier unfinished Act 2 sequences after 40 are superseded; current release gate is Prompt 65. Actual repository state must be inspected, not inferred from documents. Use the current task's scope, and update docs when implementation decisions change.

## Product invariants

- Browser-based 3D civic-action game; prevention, investigation and civic participation are primary. First release includes polling-unit resolution and optional fictional pursuit; collation is deferred.
- All human NPCs have a casual interaction path or temporary busy acknowledgement where appropriate. No mission-only interaction icons; knowledge, personality, allegiance and role are separate. A neutral greeting or proximity cannot compromise cover.
- All essential missions have valid clues and alternative sources or graceful partial/expired outcomes. Evidence is provenance-aware; independent corroboration cannot be farmed. Scenario revision preserves observed facts and supports re-verification.
- No runtime LLM, AI API, real-world attack planning, real election feeds or personalized political persuasion. All parties/candidates/results are fictional. Never expose or log private vote choice for later gameplay.
- Election officials retain procedural decisions; user role is civilian. Verify applicable official INEC sources before factual procedure copy, record publication/version and date consulted. Unverified details must stay explicitly simplified/fictional.
- Physical discovery is planned for Prompts 50–51. Use generic fictional props, benign objects and an official-led secure/clear state. Only unique confirmed secured resources reduce Threat Capability; never player weapon pickup/use, real concealment guidance or operational modeling. Maintain one ledger, distinct from Readiness; preserve secured IDs on revision and restore, and consume frozen capability at crisis evaluation. Partial securing must visibly reduce authored intensity even on a loss branch; prevention remains achievable without exhaustive discovery.
- Fictional crisis and optional arcade pursuit are not real-world civic safety guidance. Do not simulate real attack tactics, actual security weaknesses or pursuit/evasion techniques. Respect safe civilian departure; no victim-blaming scores.

- Post-vote population: reuse the existing lifecycle and identity owners. Prompt 41 used 10/25/40/25 immediate/temporary/long-stay/return intentions; the planned Prompt 55 fresh-run defaults are 5/25/55/15 (80% initially stay); temporary dwell is 30–60 fictional minutes after deposit. Keep autonomous activities, safe voluntary departure, stable returning IDs/memory and no second vote. Separate budget accounting within total cap; never evict observers to admit new voters. Mission availability/fallback remains authoritative. Prompt 41 implements this; later incidents/count extend it.
- Small NPC companion groups (planned, Prompt 55): retain plenty of solo arrivals; pairs are fairly common, trios less common and fours occasional. Use seeded, tunable game-design weights, not claimed real-world statistics. Arrive and walk loosely together, queue and vote individually, optionally wait nearby and leave together, or split up safely. Reuse existing population/roster, routines, routes and caps; preserve per-person identity, knowledge, memory, attendance intentions and mission availability. Group membership never implies allegiance or independent corroboration. Rich multi-person dialogue is deferred.

## Architecture

- Planned Prompt 55 space target: expand the current polling-unit compound to three times its current usable ground area (3× area, not 3× each dimension), measured against the pre-change layout. Record baseline and resulting area in implementation evidence; neighborhood roads, parking outside the compound and decorative scenery do not count toward this target. Allocate usable space to queue circulation, voting privacy, social/waiting areas and count observation. Reposition entrances, collision boundaries, routes, interaction/discovery anchors and camera bounds coherently; preserve stable IDs and migrate affected checkpoint positions safely. Keep one polling unit and the existing actor cap unless measured performance supports a separately justified adjustment.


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
4. Check localization, mobile, reset and persistence when affected. Keep debug fixtures out of production UI. Do not introduce secrets or unlicensed assets.
5. **Never stage, commit, amend, push or publish changes**, including through scripts or subagents. Leave edits in the working tree for the user; preserve the existing index and unrelated changes. Read-only Git inspection is allowed. Suggested commit messages are for the user only. Report actual working-tree status; never claim a test not performed.

Completion report: Changed / Behavior / Tests and evidence / Remaining blockers / Working tree status.

End every implementation response with the full **Manual Playtest — Prompt N** guide in the exact Markdown template in `ACT_2_IMPLEMENTATION_PROMPTS.md`. The guide must be inline in the final response: `# Manual Playtest — Prompt N`, `### How to start`, and `### Case X — [specific behavior] (pass: [criterion])` headings with numbered actions, immediate Expected results, final Pass criteria, then `### Verification status`. Use exact verified commands, controls, labels, coordinates where useful, dialogue choices, debug fixtures and observable values. Include success, relevant edge/negative and reset/regression cases. No generic checklist, table substitute, invented instructions or unverified pass claims. The no-commit rule and this format apply to all models, including review and implementation handoffs.
