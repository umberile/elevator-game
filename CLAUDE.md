# The Shaft

A roguelike for Asmongold's AI Game Jam. The player runs the only elevator in a megastructure, and what they carry between floors changes the small society on each one. `ROADMAP.md` holds the plan, limits and dates. `PROGRESS.md` holds the current state and the "Waiting on me" list. Read both before starting.

## Commands

- `npm ci`: install
- `npm run dev`: local server at http://localhost:5173
- `npm run check`: typecheck, tests and release build. Must pass before every push.
- `npm run smoke -- <folder>`: unzips `release/the-shaft.zip` into a clean folder, opens it from disk in Chromium, plays it, and saves screenshots to the folder. Run `npm run check` first. Needs Playwright on the machine (the cloud sessions have it). Look at the screenshots, don't only trust the pass.

## Structure

- `src/sim/`: the game rules. Pure functions over plain data: `step(state, command)` returns a new state. No Pixi, DOM, clock or `Math.random` here, and a test enforces that. Random numbers come from `rng.ts`, with the generator's state kept inside `RunState`.
- `src/view/`: PixiJS drawing. Reads the state and never changes it.
- `src/main.ts`: turns input into commands and holds the command history.
- `test/`: Node's built-in test runner, running the TypeScript directly. Imports need the `.ts` extension, and syntax that can't be stripped (enums, constructor parameter properties) isn't allowed.
- `tools/`: build and smoke test.

A run is fully described by its seed and its list of commands, so any bug can be reproduced with `replay(seed, commands)`. In the browser, `?seed=42` picks the seed, and `shaft.state()` and `shaft.history()` in the console show the run.

## Rules

- Work on `claude/daily`, with one open pull request into `main`. Never push to `main` and never force push.
- The release must work by opening `index.html` straight from an unzipped folder. Browsers block module scripts and `fetch` there, so the build is one classic script. Load assets in a way that works from disk, and keep the smoke test covering it.
- Every consequence must be visible on screen, not only described.
- The repository is public: no secrets or personal details.
- Record every AI tool and third-party asset or library in `PROGRESS.md`.
