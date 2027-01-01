# Progress

## Now

- **Phase 1: Is it fun?** Due Jan 4, 2027. Status: on schedule.
- **Playable so far:** a car that travels between three empty floors and the bottom. Each stop costs power. The run ends at the bottom or when power runs out. There is no cargo and the floors do nothing yet, so there is nothing to judge for fun.
- **Next step:** cargo. Design the first three floors on paper in this file (what each wants, what each gives, and how each changes when it gets food, people, rumors or weapons), then add limited cargo slots with load and unload commands.

## Waiting on me

- [ ] The scheduled task's setup text names the repository `No-Hero-Stays-Dead`, but the one attached is `elevator-game`, which holds this roadmap. Work is going into `elevator-game`. Correct the name in the task, or say if that's wrong.
- [ ] Do several runs count toward the 30 minutes of gameplay? Check the jam FAQ. Until answered, one descent must be 30 minutes on its own.
- [ ] Confirm your Discord account was created before December 1, 2026.
- [ ] Phase 1 fun verdict: continue, rework or drop. Not ready to ask yet.

## Assumptions to overrule if wrong

- The simulation is turn-based: nothing changes until the player acts. This makes runs exactly reproducible.
- Travel costs 1 power per stop whatever the distance, following "stops cost power". Starting power is 12. Both are placeholders.

## Problems

- None known.

## AI tools and third-party work

| What | Used for | License |
|---|---|---|
| Claude Code (Anthropic) | Code, tests and documentation | n/a |
| PixiJS | Drawing, shipped in the game | MIT |
| TypeScript, esbuild, fflate | Build only, not shipped | Apache-2.0, MIT, MIT |

No art, sound or music assets yet.

## Log

### Jan 1, 2027

- Set up TypeScript, PixiJS, tests, the ZIP build and a GitHub check that attaches a playable build to each run.
- Added the seeded simulation core, separate from drawing: a shaft from a seed, travel, power and two endings.
- Checked: typecheck, 10 tests and the build pass. The smoke test unzipped the release, opened it from disk in Chromium and played to both endings with no browser errors. Not tested in Firefox, Safari or on itch.io.
