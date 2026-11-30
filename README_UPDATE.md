# Documentation update — after Prompt 40

**Next task: Prompt 41 — Enhance post-voting population retention, social activities, departure and return behavior.**

Replace matching documentation files using canonical names; preserve source code, ADRs and Act 1 prompt history. Prompts 31–40 are preserved verbatim (apart from moving the section boundary to place Prompt 40 in completed history). Old Prompts 41–64 become 42–65. The new Prompt 41 precedes seeded investigation scenario generation. There are 25 remaining prompts (41–65).

## Files

- `ACT_2_IMPLEMENTATION_PROMPTS.md` — new task, renumbered later tasks and integration checks; exact DeepSeek-style manual playtest and no-commit contract retained.
- `PROJECT_CONTEXT.md`, `AGENTS.md`, `PRD.md`, `ELECTION_DAY_EXTENDED_GAME_VISION.md` — checkpoint, architecture and product/narrative requirements.
- `INVESTIGATION_SYSTEM_SPEC.md` — stable NPC availability and witness fallback contract, retained discovery and evidence requirements.
- `RELEASE_1_ACCEPTANCE.md` — additional F31–F35 checks for population behavior, cap, counting and persistence.
- `README.md`, `README_DOC_UPDATE.md`, `README_UPDATE.md` — current milestone and replacement notes; historical technical notes preserved.

## Decisions and assumptions

Provisional calm-baseline post-vote intentions: 10% leave soon, 25% linger 30–60 fictional minutes after deposit, 40% stay until count/outcome, 25% temporarily leave and intend to return. These are tuning proposals, not measured statistics. Mood, obligations, safety and capacity may affect actual attendance. Stable ID and memory persist across absence; no repeat vote. No forced attendance/eviction. Counting is later (Prompt 56); Prompt 41 tests the milestone seam without building count. The existing checkpoint boundary must be inspected; full persistence hardening is Prompt 62. Physical discovery remains Prompts 50–51; motorcycle retrofit Prompt 55; final gate Prompt 65. Existing 30–40 minute release target, fictional crisis capability rules, difficulty, no runtime LLM and model routing are unchanged.

The basis is the last revised documentation bundle plus its newer no-commit/playtest overlay, and the user-reported completion of Prompt 40. No fresh repository/source-code audit, build or browser playtest was performed. Agents must inspect actual code and ADRs and provide exact manual verification. Never stage, commit, amend, push or publish; leave edits in the working tree for the developer.
