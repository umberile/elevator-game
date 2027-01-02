# Progress

## ABANDONED

The owner said on Jan 2, 2027 to consider this project abandoned. Scheduled runs: build nothing, commit nothing, push nothing, and end the run. Only a new message from the owner restarts the work.

## Now

- **Phase 1: Is it fun?** Due Jan 4, 2027. Everything except the owner's verdict is built.
- **Playable:** a first-person run with three floors, four kinds of cargo and three endings.
- **Next step:** wait for the verdict. Add no floors until then. Unblocked meanwhile: sound (doors, motor, crowd), which Phase 3 needs anyway, and fixing anything the playtest turns up.

## Waiting on me

- [ ] **Playtest and decide: continue, rework or drop.**
- [ ] Update the scheduled task's text: the repository is `elevator-game`, not `No-Hero-Stays-Dead`, and the game is first person in Three.js, not cross-section art in PixiJS.
- [ ] Do several runs count toward the 30 minutes of gameplay? Check the jam FAQ. Until answered, one descent must be 30 minutes on its own.
- [ ] Confirm your Discord account was created before December 1, 2026.

## How the three floors work

| Floor | Wants | Gives | Goes wrong when |
|---|---|---|---|
| The Orchard | Hands: more people grow more food | Food | It's raided, or you take so much they resent it |
| The Foundry | Food, and a crew of 7 | 1 power per food, 2 with a full crew. Forges weapons | It goes hungry with its weapons |
| The Warrens | Food: the biggest eaters | People, gladly while it's crowded | It starves, then climbs the shaft to raid |

- Every stop costs 1 power, and every floor lives through one step of time. The bottom needs a full battery (20).
- Hungry floors get angry, then people die. Angry enough, or angry and armed, they become a mob. A mob you don't visit raids another floor. A mob you do visit takes the food aboard, and takes the car if that isn't enough.
- Weapons let a floor beat off a raid, or start one.
- Rumors take a slot. "Plenty" calms a floor but tells it whom to raid. "Arming" makes it arm too. "Starving" makes it give 3 crates without resentment.

## Assumptions to overrule if wrong

- You can walk out of the car onto each floor.
- Time only passes when the car travels. This keeps runs exactly reproducible.

## Problems

- The shortest winning run is only about 6 stops, so a perfect player finishes quickly. Fine for three floors, but Phase 2 has to stretch a descent to 30 minutes.
- The best wins found still lose 4 of 18 people. No way to save everyone has been found.
- No sound yet.
- Not tested on a real graphics card, or in Firefox, Safari or on itch.io.

## AI tools and third-party work

| What | Used for | License |
|---|---|---|
| Claude Code (Anthropic) | Design, code, 3D shapes, text, tests and documentation | n/a |
| Three.js | 3D drawing, shipped in the game | MIT |
| TypeScript, esbuild, fflate | Build only, not shipped | Apache-2.0, MIT, MIT |

All shapes are made in code. No outside art, sound or music yet.

## Log

### Jan 1, 2027 (second session, with the owner)

- The owner found the first build too simple and asked for a first-person game. Replaced PixiJS and the cross-section with Three.js and a first-person view.
- Added cargo, three floors that affect each other, raids, mobs, rumors and an ending screen that says what became of each floor.
- Bots showed that running food between two floors and ignoring the third always won. Lowered the Foundry's pay, added the crew bonus and made starving floors raid. That habit now wins about 1 run in 8, and a search found a win on all 24 seeds it tried.
- Checked: 16 tests pass. In Chromium, the unzipped release was played with real keys and mouse look to a win and to a mob ending with no browser errors.

### Jan 1, 2027 (first session)

- Set up TypeScript, tests, the ZIP build and a GitHub check that attaches a playable build to each run.
- Added the seeded simulation core, separate from drawing.
