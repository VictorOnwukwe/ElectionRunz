# Release 1 Acceptance and QA Matrix
## The Polling Unit — mandatory gate at Prompt 65

This is a checklist for agents and developer, not a record of completed tests. Mark Pass only with observed evidence; Fail/Blocked/Not tested otherwise. Prompt completion history is not proof of release readiness.

## A. Mandatory functional paths

| ID | Scenario | Pass condition |
|---|---|---|
| F01 | Fresh setup → ride → park → vote | Bike persists; existing voting flow and secrecy preserved |
| F02 | Idle before/after voting | Autonomous voters progress without player; queue and routes correct |
| F03 | All human NPC types | Greeting/small talk or appropriate temporary defer; no mission identity icon |
| F04 | Ordinary NPC with no knowledge | Natural response; no fabricated evidence or score farming |
| F05 | Clue → source → MCQ | Clue solvable; branches affect disclosure; no universal obvious answer required |
| F06 | Source unavailable or refuses | Alternative source or partial outcome; no soft lock |
| F07 | Corroboration | Independent evidence only; hearsay/duplicate not counted twice |
| F08 | Casual chat with hidden antagonist | No cover loss or scenario change from greeting/proximity |
| F09 | Sensitive investigative mistake | Guarded reaction; bounded cover consequence, controlled scenario revision |
| F10 | Revised scenario | Durable facts retained, applicable prediction outdated, reachable re-verification |
| F11 | Report verified finding | Official acknowledgement; readiness update once; no public accusations |
| F12 | Overlapping civic incidents | Prioritize; caps hold; ordinary polling continues where appropriate |
| F13 | Clock and routines | Consistent time, milestones, availability; pause/reload do not jump |
| F14 | High-performance prevention | Achievable on all modes; no forced snatch, rewarding payoff |
| F15 | Benign/no-threat variant | No attack; coherent objective/outcome |
| F16 | Containment | No loss/pursuit; appropriate count flow |
| F17 | Fictional loss | Conditional event once; unique box missing; count held; optional pursuit |
| F18 | Successful arcade pursuit | Bike controls work, nonviolent recovery and return, official assessment |
| F19 | Escape failure | Configured route lead (initial Medium 1 km) + grace or course-end/abandon; unresolved ending |
| F20 | Recovered-cleared | Count resumes once only when authorized in fiction |
| F21 | Recovered-held/lost | No fabricated accepted result; clear unresolved outcome |
| F22 | Count and result | Official-led aggregate, queue cutoff verified, tally reconciles; no private choice |
| F23 | Final report/replay | Accurate terminal state, prevention not penalized, new run clean |
| F24 | Future handoff | Aggregate record or unresolved status, no collation implemented |
| F25 | Exploration, witness and phone discovery | Reachable authored props; player-known observation/report state, voting continues |
| F26 | Confirmed securing vs benign/duplicate | Official-secured unique resource reduces capability once; notice/report/benign clear does not |
| F27 | Partial discovery and weaker crisis | Equal seed/readiness/difficulty with different secured totals: both loss-eligible, lower capability visibly reduces authored intensity and arcade challenge |
| F28 | Resource revision/save/reset | Secured IDs never restored or duplicated; pending/cleared states consistent; new run clean |
| F29 | No-resource, expired or skipped search | No penalty for nonexistent resources; primary progression and prevention attainable without exhaustive search |
| F30 | Resource final report | Actual confirmed securing and impact, no undiscovered locations/hidden truth, no bonus for intentionally causing crisis |

| F31 | Calm post-vote population | Planned Prompt 55 fresh-run weights 5/25/55/15: 80% initially stay, 55% through count; 30–60 fictional minute temporary dwell; compare realized calm retention against historical 10/25/40/25 at equal time/budget; preserve saved intentions and safe departure |
| F32 | Temporarily away and returning voter | Same stable ID, appearance, knowledge, memory and voted state; natural exit/entry and no second ballot or queue slot |
| F33 | Capacity and safety | Overall cap respected, arrivals and returns receive fair admission, no arbitrary observer eviction; safe departure allowed without penalty |
| F34 | Witness and count availability | Away-source fallback stays attainable; voted observers gather at actual count milestone without blocking officials/eligible voters |
| F35 | Retention persistence and reset | Supported checkpoint preserves intentions/deadlines/absence without reroll or duplicate NPC; reset clears per-run state; limits documented |
| F36 | Companion arrivals and individual polling (planned Prompt 55) | Seeded solos/pairs/trios/occasional fours; loose collision-safe walking; individual queue slots, private voting and deposit; no repeat ballots |
| F37 | Companion autonomy and evidence | Bounded optional waits/departures, safe splits and independent count attendance; individual dialogue/memory and attainable mission fallback; no shared allegiance/cover inference or hearsay corroboration farming |
| F38 | Companion caps, persistence and reset | Partial admission/blocked routes/absent members do not deadlock or evict observers; supported saves retain IDs and waits without reroll; legacy migration and reset clear stale state; desktop/mobile checks recorded |

## B. Difficulty and reproducibility

F39 — Expanded polling-unit space (planned Prompt 55): record pre-change and final usable compound areas demonstrating 3× area, excluding external roads/parking/scenery. Verify entrances, collision, queues, privacy, social/count areas, camera bounds, mission/discovery reachability and legacy position migration; keep actor budgets bounded and record desktop/mobile performance.


Measure calm cohort assignment and realized attendance separately, including dwell/return times and cap deferrals; values are provisional tuning, not empirical statistics. Complete one full Medium run and targeted Easy/Hard paths. Use same seed to compare guidance, timing, cooperation, overlap, cover feedback and recovery. Verify prevention achievable on all modes, same election rules, greeting safety and discovery accessibility. Compare seeded zero/partial/full securing at equal readiness and difficulty; verify monotonic abstract intensity and prevention without exhaustive search. Run fixtures for each ending. Sweep at least 100 seeds where practical; validate references, availability and deterministic reconstruction. Record seed, commit, configuration, elapsed real time and outcome. Tune initial 30–40 minute target after actual playtests, not artificial timers that sacrifice solvability.

## C. Robustness and privacy

- Automated unit/integration checks for event idempotency, graph validation, source independence, cover-safe interactions, atomic revision, resource ledger idempotency and revision continuity, clock boundaries, queue/ballot/custody invariants, threshold evaluation and terminal state.
- Save/resume at investigation, pending/secured discovery, revision, pre-count, crisis, recovery/assessment and ending. Test old/corrupt saves, migration and documented safe checkpoint boundaries. No reroll of hidden scenario/outcome, no offline-time advance.
- Reset/replay at least five times across phases; no duplicate timers/listeners, stale modal locks, queue slots, pooled NPC IDs, vehicles or ballot boxes.
- No real voter personal data, private fictional vote in report/log/analytics, real party content, runtime LLM/API calls, real reporting endpoints or operational attack guidance. No player weapon handling, real-world concealment detail or tactical threat modeling. Client-hidden truth is not an anti-cheat guarantee; production UI/logs must not reveal it.
- Verify procedural copy against applicable official source and record source/date/version; mark uncertain details simplified/fictional. Real-world safety note for optional fictional pursuit.

## D. Browser and production

Run repository lint/typecheck/tests/build (actual commands and results). Check desktop keyboard/mouse and mobile touch/viewport, camera, parking, phone/dialogue focus, subtitle/readability, audio controls and motion comfort. Test real devices if available; emulation is not real-device evidence. Record FPS/frame time and environment, long-running memory, population/incident caps and pursuit performance. Targets ~30 FPS mobile/~60 desktop where feasible; assess playability and document limitations. Verify static host/base path, asset loading, debug stripping, license/attribution, no console errors. Do not deploy or publish without explicit authorization.

## E. Release gate decision

Mandatory blockers: systematic premature post-vote crowd disappearance in calm runs, returning voters able to vote twice, lost identity/memory or broken return admission, broken voting/queue, inaccessible primary path, contradictory revision, unavoidable crisis on strong play, greeting cover penalty, broken pursuit or terminal state, resource ledger corruption, no perceptible benefit from securing resources, hidden resource truth leakage or mandatory discovery soft lock, duplicate/lost count/custody, private ballot exposure, unstable mobile controls, save/reset corruption, build failure, unreviewed factual procedure or unlicensed release assets. Fix before signoff. Optional polish/content breadth may be deferred; do not hide missing mandatory behavior. Claude Opus reviews architecture at final gate; GPT Astra only for material unresolved uncertainty or complex rescue. Report actual evidence, untested paths and remaining blockers. Release-ready only after mandatory criteria demonstrated. Next milestone after signoff is result transport/collation, not another rewrite of Act 1.
