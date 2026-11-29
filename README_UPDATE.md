# Documentation update — after Prompt 34

**Next task: Prompt 35 — Introduce the authoritative election clock and release progression.**

Copy the files in this bundle into the corresponding locations in your repository. Replace the old Act 2 prompt file with `ACT_2_IMPLEMENTATION_PROMPTS.md`; its Prompts 31–34 are unchanged, and the old unfinished 35–50 sequence is superseded by 35–62. Keep your existing Act 1 prompt history unchanged. Update references if your repository stores docs under `docs/`; the filenames here are canonical, not a required directory layout.

## Files

- `ACT_2_IMPLEMENTATION_PROMPTS.md` — complete Act 2 sequence, 28 new tasks from 35 to 62.
- `PROJECT_CONTEXT.md` — checkpoint and current scope for coding agents.
- `AGENTS.md` — architecture, model routing and engineering workflow.
- `PRD.md` — first-release requirements.
- `ELECTION_DAY_EXTENDED_GAME_VISION.md` — narrative and later release boundaries.
- `INVESTIGATION_SYSTEM_SPEC.md` — new design contract for NPC conversation, clues, missions, evidence, cover and scenario revisions.
- `RELEASE_1_ACCEPTANCE.md` — new release test matrix and gate.

## Key decisions and assumptions

The first release now includes the polling-unit counting/conclusion previously planned for Act 3. Motorcycle arrival is added later as a targeted Act 1 extension. All human NPCs are conversational; busy states may defer. Casual greetings remain safe. Sensitive questioning of a hidden antagonist may trigger one controlled authored fictional scenario revision, with alternate leads and preserved historical facts. No runtime LLM. Initial 30–40 minute target, 2–3 scenario variants, 1 km Medium pursuit escape threshold (provisional Easy 1.2 km/Hard 0.8 km) and one major scenario revision per run are proposed starting values, to be tested. Full collation is deferred. The fictional pursuit and threat system do not model real-world tactics. DeepSeek V4.1 Flash is a bounded trial option; Opus/Astra reserved for high-risk tasks.

This revision is based on the developer's reported completion through Prompt 34 and prior documentation, not a live source-code audit. Agents must verify actual implementation and official procedure references. The bundle contains documentation only, not game code or proof of build/test results.
