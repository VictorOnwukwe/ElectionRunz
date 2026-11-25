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
- `ACT_1_IMPLEMENTATION_PROMPTS_CHATGPT_CLAUDE.md`: the ordered Act 1 implementation plan, one prompt per commit

These planning documents are the project's source of truth.

## Current milestone

**Act 1: Arrive and Vote.** The technical foundation (Three.js + TypeScript + Vite shell) is in place. Act 1 gameplay has not been built yet. Follow the prompts in `ACT_1_IMPLEMENTATION_PROMPTS_CHATGPT_CLAUDE.md` in order.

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

## Debug flags

In development, a small overlay shows FPS, frame time, draw calls and held input actions. In the browser console, the running instance is available as `window.game`.

URL flags override the defaults in either mode:

- `?debug=1` or `?debug=0`: enable or disable debug features
- `?fps=1` or `?fps=0`: show or hide the FPS overlay
- `?strict=1` or `?strict=0`: make invalid act/phase transitions throw (default in dev) or be ignored with a console warning (default in production)

In dev, the console can drive the act/phase state: `game.progress.advancePhase()`, `game.progress.transitionToPhase('queue')`, `game.progress.reset()`. The overlay shows the current `act / phase`.

## Source layout

```text
src/
├── app/          entry point (main.ts)
├── core/         Game coordinator, GameLoop, Renderer, config
├── camera/       CameraRig
├── world/        scenes (currently a dev verification scene)
├── input/        InputManager, semantic actions, keyboard source
├── election/     act + phase state machine (pure TypeScript, unit-tested)
├── assets/       AssetLoader (cached GLTF/GLB)
├── debug/        dev overlay
└── styles/       global CSS
```

Later systems (`player/`, `npc/`, `interaction/`, `phone/`, `results/`, `ui/`, `audio/`) get their own folders when they are built. See `AGENTS.md`.

Key rules:

- `Game` coordinates systems; it doesn't contain gameplay logic.
- Gameplay reads semantic actions (`input.wasPressed('interact')`), never raw keys.
- Only `GameLoop` calls `requestAnimationFrame`.
- Game state is kept separate from Three.js objects. `game.progress` (an `ActStateMachine`) holds the current act and phase; other systems read it and subscribe to `progress.events` rather than keeping their own copy.
- Every system that adds listeners or GPU resources has a `dispose()`.
