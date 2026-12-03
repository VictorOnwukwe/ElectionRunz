# ADR 0005 — Cover integrity and controlled scenario revision

- **Status:** Implemented, Prompt 43 (2026-12-01). Not committed (user reviews and commits).
- **Code:**
  - `src/investigation/CoverIntegrity.ts`: the cover owner.
  - `ScenarioSession.requestRevision`: the revision gate.
  - `scenarioPools.ts` and `ScenarioGenerator.ts`: the authored revision and its prevalidation.
  - `InvestigationRuntime`: `allegianceOf`, `revisionVisible`, the stale-report refusal, and the guard against stale disclosures.
  - `journal.ts`: the Hard projection rule.
  - `DialogueEngine`: `react`, the `declines` hook and the `withdrew` end reason.
  - `QueueView.react`: the visual turn-away.
  - Difficulty fields: `coverSignalScale`, `coverCueClarity`, `revisionDisclosure`.
  - `src/dialogue/devInvestigationFixture.ts`: DEV only.
  - Wiring in `src/core/Game.ts`.
  - Tests in `src/investigation/cover.test.ts`.

## Decisions

### Cover (hidden, bounded, explicit states)

- **One number, three states.** Exposure runs from 0 to 100, with three states:
  - `undetected` until exposure reaches 35;
  - `suspicion_raised` from 35, falling back to undetected only below 15 (hysteresis);
  - `exposed` from 70, which is sticky for the run.
  - Exposure fades by 1 per fictional minute while not exposed.
  - Values are in `DEFAULT_COVER_POLICY`.
- **Only one input:** the dialogue engine's `cover_signal` domain event.
  - Content can attach it only to `investigation` or `sensitive_disclosure` choices. The validator rejects it elsewhere, and the engine and the cover owner both ignore it again on a cover-safe intent.
  - It counts only when the person asked is the hidden `fictional_antagonist` in the running variant.
  - Each (person, choice) counts once. The event id is deduplicated and persisted, so replaying, repeating or reloading never adds weight.
- **Safe actions are never inputs.** Approaching, walking past, greeting, small talk, ordinary polling questions and an innocent person's personality never reach cover at all.
- **Weights.** Points = authored weight × 25 × `coverSignalScale` (Easy 0.8, Medium 1, Hard 1.2).
  - An investigative question (weight 1) never raises suspicion on its own.
  - A sensitive disclosure (weight 3) exposes the investigation on Medium and Hard.
  - Easy needs both mistakes.
  - Difficulty never changes whether a greeting is safe.

### Reaction (what the player sees)

- **The line.** Each counted signal produces a reaction line that replaces the person's next line, keyed `dialogue.cover.<guarded|withdraw>.<clear|standard|subtle>`. Difficulty only sets how plainly it reads.
- **Withdrawing.** Crossing into `exposed` makes the person withdraw:
  - they cut the conversation short, and only "(Let them go.)" is offered, ending with reason `withdrew` (not resumable);
  - they turn their shoulder away while the card is open (visual only);
  - once the conversation releases them they walk out of the polling area (`PollingPopulationDirector.withdrawFromPlayer`) and return about 45 fictional minutes later, as the same person through the existing leave-and-return rules. That means no second vote; someone who had not voted yet comes back to vote. Someone in the line, at a station, holding a ballot, reserved or held by another owner leaves only once that owner is done (for a voter, right after depositing). A reload re-applies this after the clock is restored, because the population itself is not saved yet (Prompt 62);
  - for the rest of the run they decline further talk with a short acknowledgement, through `DialogueWorld.declines`. That is never a lock and never an effect.
- **Innocent people never react this way.** Their answers come from the normal graph: a person who knows nothing gives the withheld line.

### Revision (one authored, prevalidated change)

- **Who owns it.** Cover only *requests* a revision, through the `exposed` event. `ScenarioSession.requestRevision` decides, and `InvestigationRuntime.commitRevision` applies it atomically through the existing pure `applyScenarioRevision`: scenario, evidence and objectives change together, then the run saves.
- **When it is refused.** Each refusal changes nothing:
  - the variant has no revision (benign);
  - the cap of one per run is reached;
  - it is past the variant's latest revision minute: 13:25 for near-close and 12:00 for midday, leaving at least an hour to recover;
  - the original report already resolved;
  - the pure rule refuses.
- **The authored content.** Each credible template has one revision `<template>_revised`, generated with the run and validated by `checkRevisionSolvability`. Its contents:
  - Every observation stays true, and everyone keeps what they held, except the insider and the confirmer.
  - The insider and the confirmer (both `stays_all_day`, separate groups) now hold `claim_plans_changed`, firsthand. It is a broad fictional statement: plans changed and may now happen at a different time. It names no method, route or real detail.
  - It supersedes `obj_learn_purpose` and `obj_report_findings` unless they are already terminal, and opens `obj_recheck_plans`.
  - `obj_recheck_plans` leads to `obj_report_revised`, a report with its own deadline: 14:25 for near-close and 13:00 for midday.
  - New clues point at the same people by visible role.
  - The 100-seed sweep revises at the latest minute and completes the recovery for every credible seed.
- **What a revision does to progress.**
  - Seen facts and corroborations are untouched.
  - Predictions learned before become `outdated`.
  - A resolved objective is never taken back.
  - A superseded objective no longer counts against the mission. `MissionGraph` judges the mission by its recovery path, so recovering still earns `complete`.
  - Recovery objectives that were never opened stay dormant, even past their window, so a run without a revision is unaffected.
- **Stale information.** After a revision, stale disclosures (a replayed event, or what someone held before) are not recorded as fresh evidence. Reporting a stale claim is refused with `outdated`, as the official saying it no longer matches what they are hearing.

### Disclosure by difficulty (no omniscient UI)

`InvestigationRuntime.revisionVisible(profile.revisionDisclosure)` feeds `projectJournal({ showOutdated })`:

- **Easy and Medium (`immediate`):** the player sees the revision as soon as it happens.
- **Hard (`on_contradiction`):** the player sees it only after either:
  - holding a live account that contradicts a stale one, or a claim marked `revealsRevision` (`claim_plans_changed`, Prompt 44), even with no stale account held; or
  - an official refusing a stale report.

  Until then, the journal shows stale evidence as unverified and superseded objectives as they would be without the revision (hidden until their prerequisites are met, then open with their leads; Prompt 44), and recovery objectives and their clues stay hidden. Nothing hidden is ever added. The revision commits as one transaction: no change event fires until scenario, evidence and objectives all agree (Prompt 44 fix).

### Persistence (save schema stays v1)

- **What is saved.** `gameplay.investigation` stores:
  - `variantId` = the **starting template**, even after a revision. Before this, a revised save would have rerolled on resume.
  - the runtime snapshot, which carries the revised `ScenarioState` and `outdatedReported`;
  - `cover` (`CoverSnapshot` v1: exposure, state, exposure time, withdrawn people, processed signal ids, last decay time), in Act 2 only.
- **On resume:** the same seed and template are regenerated, the revision is restored from the snapshot, and the cover is restored. There is no second penalty and no second revision: the cap is kept and processed signals are remembered.
- **Bad data.** A malformed cover field drops the whole investigation field, as with any malformed investigation data (existing ADR 0004 behaviour).
- **Reset** clears cover, the withdrawn list and the revision.

### Development tooling (DEV builds only)

- **Investigative fixture.** `dlg_dev_investigation` is opened by **Investigate nearest** in the scenario panel. It has:
  - a greeting;
  - "Can I ask you something?", leading to three questions: unusual (investigation, weight 1), plans (sensitive, weight 3) and changed (investigation, weight 1). "Changed" is always on offer and answers "nothing" before a revision, so the menu never reveals one.
- **Its text** lives in the fixture module and is merged into the translation tables only in DEV.
- **Report findings** reports held claims to an official, standing in for the in-world report of Prompts 49 and 53.
- **The panel** shows the revision id and latest start, the scenario revision, the cover state and value with a log tail, and the player-known projection under the current difficulty.
- **Console.** `console.info('[cover] …')` runs in DEV only.
- **Production check.** Grepping `dist` confirms no fixture graph, fixture text, dev buttons or `[cover]` log.

## Extension seam: resource-state revision (Prompts 50–51, not implemented)

- **A secured resource is a durable fact.** It joins the same class as observations: a revision never restores, respawns or re-opens it.
- **What a revision may supersede.** Only unconfirmed, revision-dependent *leads* (a clue or objective that points at where something might be).
- **Mechanism.** The future resource ledger keeps its own state, and `requestRevision` must not touch it. If a revision variant lists resource leads to supersede, it does so through `supersedes` / `opens` on objectives, exactly as here.
- **Save and restore.** Secured ids are saved beside, not inside, the scenario state, so restoring a revision cannot rewrite them.

## Not done here

- **No authored investigative conversations.** Prompt 53 adds them. In normal play nothing can yet send a sensitive question to anyone, so cover cannot move outside the DEV fixture.
- **No phone or journal UI.** Prompt 44 added it (ADR 0006). It also refined the Hard projection: a masked superseded objective keeps its earlier status and leads, rather than reading as active.
- **No in-world report conversation.** Prompts 49 and 53 add it.
- **The cover log is not saved** (dev only).
- **Revision timing uses fixed authored minutes.** A very late Act 2 start in `concern_midday` (after 12:00) simply never revises.
