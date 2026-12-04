# ADR 0006 — Phone: missions, evidence, messages and timeline

- **Status:** Implemented, Prompt 44 (2026-12-03). Not committed (user reviews and commits).
- **Code:**
  - `src/ui/phone/phoneModel.ts`: the pure, player-known read model.
  - `src/ui/phone/PhoneInbox.ts`: messages (bounded alert queue, dedupe, read/unread, save validation).
  - `src/ui/phone/PhonePanel.ts`: the DOM (button, notification chip, modal sheet).
  - `src/investigation/journal.ts`: new player-known fields `missionId`, `kind`, `closesAtMinutes`, `accounts` and the reserved `observations` list.
  - Difficulty field `phoneGuidance`.
  - Checkpoint field `gameplay.phone` (Act 2 only, schema still v1).
  - Wiring in `src/core/Game.ts`, styles in `src/styles/main.css`, text under `phone.*` in English and Pidgin.
  - Tests in `src/ui/phone/phone.test.ts`.

## Decisions

### There was no phone before

The repository had no phone UI, so this adds one rather than extending one. It appears in Act 2 only, once the investigation is active: Act 1 has no tasks or evidence to show.

### One source of truth: the journal projection

- **The phone reads only:**
  - `InvestigationRuntime.journal()`, projected with the difficulty's revision disclosure (ADR 0005);
  - the visible clock and the authored milestones;
  - the readiness band;
  - each source's public role (as visible as their clothes).
- **It never reads** cover, allegiance, variant, revision number or claim truth.
- **Nothing hidden reaches the screen.** Person ids, objective ids and claim ids are used only as internal dedupe keys and are never rendered. Sources are named by role and how they know ("A trader, saw or heard it themselves · 09:34"). All text is set with `textContent`.
- **New journal fields are player-known.**
  - `kind` (find out / confirm / report) is visible from the objective's own wording.
  - `closesAtMinutes` is the authored closing time.
  - `accounts` is how many accounts the player holds for that objective's claim. It counts people, never independence: the journal does not claim to know who talked to whom.

### Hard: a hidden revision changes nothing visible

Before the player has grounds (ADR 0005), a superseded objective shows as it would if the revision had not happened:

- **Not opened yet.** A revision can supersede an objective that had not opened (for example the report, while "find out what they wanted" was still open). It stays hidden until its prerequisites are met as the player sees them.
- **Already open.** It keeps the same status: open, or in progress if the player held an account (for a report, if they had already reported it as unconfirmed). It keeps the same leads (`MissionGraph.cluesFor({ includeSuperseded })`), and expires at its own closing time.

First version: a superseded objective displayed as "active" and lost its leads. Second version: one superseded before it opened appeared as a new task. Both were tells.

Tests assert, at every stage of progress before and after the report opens, that the whole phone model and the message list are identical before and after a hidden revision, then differ once the change is discovered.

**Two fixes to Prompt 43, found through the phone:**

- **Half-applied revisions were announced.** `InvestigationRuntime.commitRevision` let the evidence update fire a change event before the objectives were superseded. Listeners saw a half-applied state, such as the purpose task briefly "partly done" and the report "open". On Hard this produced false messages. The commit now holds change events and evaluates and announces once at the end; a regression test fails without it.
- **Hard could stay hidden forever.** A claim can be marked `revealsRevision` (the "plans changed" claim is). Hearing it is grounds to see the revision on Hard even when the player never heard the original purpose. Before this, such a player could never see the revised report task.

### Tabs

- **Tasks:** current objectives with closing time and a "closing soon" mark (30 fictional minutes). They show next steps and leads by difficulty, then history: done, partly done, missed, no longer current. A resolved report shows the official's acknowledgement ("What happens next is their decision"). Help lines (how to talk, where to report, nothing is sent anywhere) are the same on every difficulty.
- **Evidence:** one card per claim, with:
  - status: one account / confirmed by separate people / accounts conflict / no longer current / shown to be wrong;
  - every source, with role, access and time;
  - conflicting claims the player holds.
  - A "Things you noticed" section appears once physical observations exist (Prompts 50–51), with statuses noted / reported / acknowledged / cleared / secured. It is empty until then, and never lists undiscovered objects or hidden classifications.
- **Messages:** newest first. Unread messages are marked and count toward a badge on the Phone button. Showing the tab marks them read, but the marks stay until the tab is left.
- **Timeline:** the day's milestones, labelled "simplified, fictional game times", with open deadlines and every account heard, sorted, plus a "Now" marker.
- **Header:** the clock and a one-line readiness summary (band only, never the number).

### Difficulty changes guidance, never facts (`phoneGuidance`)

Tasks, statuses, evidence and sources are identical on every level; tests compare them.

| Level | Leads | Next step | Evidence notes |
|---|---|---|---|
| Easy `clear` | all | explicit, including "Accounts so far: N" and a time warning | what each status means |
| Medium `standard` | all | brief (confirm, report) | none |
| Hard `subtle` | first lead only | none | none |

### Messages (bounded, deduplicated)

- **Sources:**
  - journal changes: a new task; a task done, partly done, missed or no longer current; an account first noted, confirmed, disputed, no longer current or shown wrong;
  - a task closing soon (once per task);
  - three milestones: midday, final half hour and close;
  - a one-off welcome.
- **Dedupe.** Each message has a stable internal key, and a key is never used twice. Up to 400 seen keys are kept, so a message dropped from the 40-message list never returns.
- **What needs no message.** Statuses like "became active" are marked seen silently.
- **Notifications.** While the phone is closed, a new batch shows one chip for 5 s: the single message, or "N new messages". Tapping it opens Messages. There are no stacked popups.

### Controls, focus and time

- **Opening and closing:**
  - P or the Phone button toggles it; Esc, Close or a tap on the dimmed area closes it;
  - 1–4 pick a tab while it is open;
  - typing in a text field never toggles it.
- **Keys don't leak.** The phone's keyboard listener runs in the capture phase and stops propagation for the keys it handles. So while it is open, number keys and Esc never reach a conversation card behind it: the first Esc closes the phone, the second leaves the conversation.
- **Focus.** On close, focus is released so Enter or Space cannot re-trigger a phone control. Tab cycles inside the sheet.
- **The game behind it.** While open, movement, interaction, chatter and conversation starts are locked, the same as any covering card. An open help request closes, as with other covering cards. The backdrop takes pointer input, so camera drags cannot leak through.
- **Time does not stop** (Prompt 35):
  - the phone uses the clock's bounded reading allowance (25% speed, a 20 s allowance that refills), then time runs normally;
  - the settings menu remains the only explicit pause, and the phone can be open during it;
  - a hidden tab pauses as before.
- **Size and touch.** Targets are at least 44 px. On narrow screens the sheet is full-width, and on short screens it hides secondary lines. The body scrolls inside the sheet.

### Persistence and reset

- **What is saved.** `gameplay.phone` = `{ version: 1, messages, seen }`, in Act 2 saves only, saved on every meaningful inbox change: a new message, messages being marked read, or keys being marked seen silently. A journal sync accumulates its silent keys and messages before announcing one change, so the save records the resulting inbox rather than a half-applied one. It is sanitised on save and load: known kinds, `phone.*` text keys only, string or number parameters, finite times, capped lengths. No ballot choice or person id can be stored there.
- **Resume.** Messages, read state and seen keys are restored exactly, so nothing already said is said again.
- **Resume ordering.** `Game` registers the phone provider *before* `progress.restore(cp)`. That restore notifies the act/phase owner, which saves the checkpoint immediately; registering the provider afterwards would rewrite the checkpoint without `phone`, and the next reload would lose the restored messages and seen keys. `Act2ResumePhoneIntegration.test.ts` covers the save-at-resume and guards this order.
- **Older saves** (no `phone` field). Everything the journal already shows counts as said, with no flood of old news, and the phone introduces itself once.
- **Reset** closes the phone, empties the inbox and hides the button until Act 2 starts again.
- **The open tab is not saved.** A resumed phone opens on Tasks.

## Not done here

- **No in-world report conversation or official acknowledgement event** (Prompts 49/53). The acknowledgement shown is derived from a resolved report objective.
- **No area map.** The scene has no authored fictional map data suitable for a phone map, and the prompt makes it optional.
- **No observation owner yet** (Prompts 50–51). The journal reserves `observations` and the phone renders it when non-empty.
- **No real messaging, reporting endpoint, sharing or analytics.** The phone states that nothing is sent anywhere.
