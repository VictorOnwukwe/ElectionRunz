# ADR 0003 — Universal casual conversations and bounded social memory

- Status: Implemented, Prompt 39 (2026-11-30)

## Context

Prompts 37–38 produced stable NPC identity/availability and a validated branching dialogue engine, but
only the three fixed voter-assistance people had a player-facing Talk affordance. The dev key `F8` was the
only way to talk to anybody else. Prompt 39 requires every human NPC to be approachable, ordinary talk to
stay harmless and low-stakes, and repeat conversations to be remembered without becoming a score.

## Decision

### One neutral, yielding affordance

`InteractionSystem` now supports a `yields` point. A yielding point is offered only when no ordinary point
is in range; ordinary points are still ranked by distance. `Game` registers exactly one yielding
`talk_person` point whose getters follow the nearest candidate supplied by `DialogueController.talkTarget`:

- nearest human body within `TALK_RADIUS` (2.2 m);
- not `private`, `away` or `gone` (so a voter in the booth is never prompted);
- the game's visible filter rejects moving people and people in the private/leaving parts of the voter
  lifecycle;
- officials at their desk are included through their existing marker positions, with no-op holds. They are
  always `busy` during duty, so greeting them produces the shared defer acknowledgement rather than a
  conversation, and their service is never interrupted;
- because the point yields, the board, line, accreditation, ballot, booth, deposit and help prompts always
  win when they are applicable.

The prompt is the same text and style for everyone ("Talk" / "Talk to am"). No role, allegiance or knowledge
is shown in its label, colour, order or availability rules.

### Casual content is shared and effect-free

`BASIC_DIALOGUE` (one graph, reused for every NPC) has five nodes: greeting, "how are you", the line, the
day/context and farewell. Each node has an authored fallback line plus ordered `lineVariants`; the first
matching variant is shown. Variants can depend on visible context only: role, seeded personality, crowd
mood, clock, queue state, prior topics and capped familiarity. They never change the choices on offer.

The reviewed starting library is 50 bilingual lines (each with an English and a Nigerian Pidgin phrasing)
plus five reply labels. Every choice is `greeting`, `small_talk` or `general_inquiry`, so the validator's
cover-safe rule applies, and no choice carries an effect. Nobody discloses evidence, no objective is
opened, no civic/readiness change is emitted and no rare branch exists. People who know nothing simply have
nothing to reveal in a casual conversation.

### Social memory

`src/dialogue/SocialMemory.ts` is owned by `DialogueEngine`, which already owns the active conversation and
needs prior encounters to pick a line. It stores, per logical NPC, bounded:

- new-conversation count (cap 999), last conversation time;
- capped familiarity (0–4; flavour only, captured *before* the current meeting so a first greeting never
  reads as a return visit);
- helped flag (set idempotently by an owning system, e.g. the assistance card);
- discussed topic/choice IDs (cap 64).

It remembers at most 256 people. Resuming an interrupted conversation updates the time but does not count
another meeting. The snapshot/restore path used by `DialogueEngine` includes this memory; the legacy
`taken` shape is still accepted on restore. Repeated greetings therefore top out at a familiar-sounding
line and can never raise trust, readiness, civic standing, evidence confidence or conversation rewards.

This narrows ADR 0002's "dialogue supplies, roster stores" wording for conversation memory: the roster
keeps its existing bounded event history for future mission/social hooks, while conversation memory lives
with the dialogue engine that selects the lines. There is one owner for each piece, and neither stores
hidden knowledge or allegiance.

### Development fixture

`src/dialogue/devSocialFixture.ts` labels up to three already-spawned people as ordinary, key witness and
hidden fictional antagonist. It is constructed only under `import.meta.env.DEV`; labels appear only in the
dev overlay (`social fixture ...`) and the `F9` dev flow. Only the fixture witness gains fixture knowledge,
and no shipped casual content asks for it. The fixture deliberately does not change dialogue, scores,
availability, cover or the voter lifecycle, so it demonstrates rather than manufactures role parity.
`F8` remains "talk to nearest person"; `F9` cycles the fixture, stands the player next to the person and
opens the same conversation. Real hidden assignments remain Prompt 41's scenario owner.

## Consequences

- Every spawned role (voter, vendor, local resident, observer, official) is covered by role-specific
  content; officials and other busy people have a reachable defer acknowledgement.
- Ordinary, witness and hidden-antagonist NPCs see identical menus and casual outcomes; the dev fixture can
  prove it before real assignments exist.
- No new player-facing state, save field or persistence claim. Social memory is within-run and is cleared by
  the same reset that clears the dialogue engine. Full resume of remembered conversations remains part of
  the later save gate, together with the investigation snapshot.
- The talk point costs one extra nearest-candidate scan per frame over the bounded population (~23 people,
  never per-NPC meshes or timers). Line selection runs only while a conversation is open and only re-renders
  when the chosen line or menu actually changes.
- No runtime LLM, network call, real political content or role marker is introduced.

## Verification

Automated: interaction yielding priority, social-memory caps/restore, engine line selection by role,
personality, mood, clock, queue and familiarity, repeated-greeting non-farming, witness/antagonist parity,
validator coverage for line variants, controller private/busy filtering, dev-fixture determinism and reset.
Full `npm test` and `npm run build` are recorded in the Prompt 39 report. Browser and mobile interaction
checks remain manual (see `Manual Playtest — Prompt 39`).

## Amendment (after Prompt 42, 2026-12-01)

The three fixed voter-assistance people mentioned in Context were removed. They had their own bodies outside
`NpcRoster`, no casual conversation path and a permanent help marker. That conflicted with this ADR's
"every human NPC" rule and with the "no mission-only interaction icons" invariant. Voter help now comes only
from procedural cases attached to ordinary roster voters. `VoterAssistance` keeps an optional `fixed` list,
which only tests use (`assistanceTestFixtures.ts`).
