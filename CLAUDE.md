# The Shaft

A first-person roguelike for Asmongold's AI Game Jam. The player stands in and runs the only elevator in a megastructure, and what they carry between floors changes the small society on each one. `ROADMAP.md` holds the plan, limits and dates. `PROGRESS.md` holds the current state and the "Waiting on me" list. Read both before starting.

**The game is first person, drawn with Three.js.** The owner asked for this on Jan 1, 2027. It replaces the cross-section art and PixiJS, so if the scheduled task's text still mentions those, follow this file.

## Commands

- `npm ci`: install
- `npm run dev`: local server at http://localhost:5173
- `npm run check`: typecheck, tests and release build. Must pass before every push.
- `npm run smoke -- <folder>`: unzips `release/the-shaft.zip` into a clean folder, opens it from disk in Chromium, plays it, and saves screenshots to the folder. Run `npm run check` first. Needs Playwright on the machine (the cloud sessions have it). Look at the screenshots, don't only trust the pass.

## Structure

- `src/sim/`: the game rules. Pure functions over plain data: `step(state, command)` returns a new state. No Three.js, DOM, clock or `Math.random` here, and a test enforces that. Random numbers come from `rng.ts`, with the generator's state kept inside `RunState`.
- `src/view/`: Three.js drawing. Reads the state and never changes it. `world.ts` is the camera, walking, aiming and rides; `car.ts` the elevator and its button panel; `floor.ts` builds a room from a floor's state; `props.ts` has the shared low-poly pieces, so everything keeps one look.
- `src/main.ts`: turns input into commands, runs the HUD, and holds the command history.
- `test/`: Node's built-in test runner, running the TypeScript directly. Imports need the `.ts` extension, and syntax that can't be stripped (enums, constructor parameter properties) isn't allowed.
- `tools/`: build, smoke test, and two balance tools. `node tools/balance.mjs` plays 500 seeds with simple bots. `node tools/search.mjs <first seed> <count>` looks for the best possible run on each seed; add `--commands` to print it. After a rule change breaks `test/fixtures/win-seed-42.json`, regenerate it with that.

A run is fully described by its seed and its list of commands, so any bug can be reproduced with `replay(seed, commands)`. In the browser, `?seed=42` picks the seed, and `shaft.state()` and `shaft.history()` in the console show the run.

## Rules

- Work on `claude/daily`, with one open pull request into `main`. Never push to `main` and never force push.
- The release must work by opening `index.html` straight from an unzipped folder. Browsers block module scripts and `fetch` there, so the build is one classic script. Load assets in a way that works from disk, and keep the smoke test covering it.
- Every consequence must be visible on screen, not only described.
- The repository is public: no secrets or personal details.
- Record every AI tool and third-party asset or library in `PROGRESS.md`.
