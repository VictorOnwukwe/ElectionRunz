# Election Day

A browser-based 3D Nigerian civic-action game.

> Cast your vote. Follow the result. Stay until it counts.

The player is an ordinary, politically neutral citizen who votes, stays engaged at the polling unit, records the result, follows it through collation and remains until the final declaration. The process is the game. All parties and candidates are fictional.

## Before you change anything

Read these first:

1. **`PROJECT_CONTEXT.md`**: fastest orientation
2. **`AGENTS.md`**: engineering rules, structure, input/mobile/performance requirements

Then, as needed:

- `PRD.md`: product requirements
- `ELECTION_DAY_EXTENDED_GAME_VISION.md`: full game vision (supersedes the old combat-first concept)
- `ACT_1_IMPLEMENTATION_PROMPTS_PROFESSIONAL_MULTIMODEL.md`: the ordered Act 1 implementation plan, one prompt per commit

These planning documents are the project's source of truth.

## Current milestone

**Act 1: Arrive and Vote.** In place so far: the technical shell, act/phase state, language preference, character customization, the polling-unit blockout, the opening sequence, and the tutorial progression (walk, look, approach, interact, join queue). Next is the real voter queue. Follow the prompts in `ACT_1_IMPLEMENTATION_PROMPTS_PROFESSIONAL_MULTIMODEL.md` in order.

## Prerequisites

- Node.js **20.19+** or **22.12+** (required by Vite 8)
- npm
- A WebGL-capable browser (desktop or mobile)

## Commands

```bash
npm install       # install dependencies
npm run dev       # start dev server (also exposed on your LAN for phone testing)
npm run build     # type-check, then produce a production build in dist/
npm run preview   # serve the production build locally
npm run typecheck # type-check only
npm test          # run unit tests once (Vitest)
npm run test:watch # re-run tests on change
```

## Controls

Every device produces the same semantic input, so gameplay never knows which one was used.

| | Move | Look | Interact |
| --- | --- | --- | --- |
| Keyboard / mouse | W A S D or arrow keys, Shift to sprint | click and drag | E or Enter, or click the on-screen button |
| Touch | floating stick on the left 45% of the screen | drag on the rest of the screen | tap the on-screen button |

Move and look work at the same time with two fingers.

## Act 1 tutorial

`src/election/tutorial/` holds an explicit five-step progression: movement, camera look, approach the polling unit, check the notice board, join the queue. Each step has an entry condition (an Act 1 phase, and the previous step done), a localized prompt, an optional hint, and a completion condition measured from when the step started. Nothing advances because time passed; time only reveals the hint.

- Steps 1-3 run in the `arrival` phase; reaching the arrival zone moves Act 1 to `tutorial`.
- Steps 4-5 run in `tutorial`; the queue confirming the player is a member moves Act 1 to `queue`.
- The tutorial follows the act state machine: if something else moves or resets the act, it re-syncs rather than getting stuck.
- `PlayerQueueMembership` is a placeholder for the real queue. The tutorial only depends on the `QueueMembership` interface.

## Debug flags

In development, a small overlay shows FPS, frame time, draw calls, held input actions, and the current act, phase and tutorial step. In the browser console, the running instance is available as `window.game`.

Tutorial dev controls (shown only when debug is on): a panel with the current step, **Skip step** and **Reset tutorial**. From the console: `game.tutorial.skipCurrentStep()`, `game.tutorial.restart()`.

URL flags override the defaults in either mode:

- `?debug=1` or `?debug=0`: enable or disable debug features
- `?fps=1` or `?fps=0`: show or hide the FPS overlay
- `?strict=1` or `?strict=0`: make invalid act/phase transitions throw (default in dev) or be ignored with a console warning (default in production)

In dev, the console can drive the act/phase state: `game.progress.advancePhase()`, `game.progress.transitionToPhase('queue')`, `game.progress.reset()`. The overlay shows the current `act / phase`.

## Source layout

```text
src/
├── app/          entry point (main.ts)
├── core/         Game coordinator, GameLoop, Renderer, config, i18n, settings
├── camera/       CameraRig (establishing shot + third-person follow and look)
├── world/        polling-unit blockout, data-driven markers, collision
├── player/       character appearance, PlayerController (walking)
├── input/        InputManager, semantic actions, keyboard + pointer/touch sources
├── interaction/  InteractionSystem (nearest usable point, one press fires it)
├── election/     act + phase state machine, tutorial progression, queue seam
├── ui/           HUD screens and prompts
├── assets/       AssetLoader (cached GLTF/GLB)
├── debug/        dev overlay
├── testing/      small DOM stand-in for unit-testing HUD classes
└── styles/       global CSS
```

Later systems (`npc/`, `phone/`, `results/`, `audio/`) get their own folders when they are built. See `AGENTS.md`.

Key rules:

- `Game` coordinates systems; it doesn't contain gameplay logic.
- Gameplay reads semantic actions (`input.wasPressed('interact')`), never raw keys.
- Only `GameLoop` calls `requestAnimationFrame`.
- Game state is kept separate from Three.js objects. `game.progress` (an `ActStateMachine`) holds the current act and phase; other systems read it and subscribe to `progress.events` rather than keeping their own copy.
- Every system that adds listeners or GPU resources has a `dispose()`.
