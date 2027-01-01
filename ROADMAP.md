# The Shaft: Roadmap

A first-person roguelike for Asmongold's AI Game Jam. You run the only elevator in a megastructure thousands of floors deep. Each floor is a small society, and what you carry between them changes it.

## How to use this file

- Work on the earliest phase that isn't finished. Don't start a later one early.
- Tick a box only after the thing has been built and run.
- Items marked **(me)** belong to the owner. Never do or tick them.
- Log progress and problems in `PROGRESS.md`. This file holds the plan.
- If a phase is going to miss its date, propose cuts from the cut list and wait for a decision.

## Fixed requirements

- At least 30 minutes of gameplay with a clear beginning and ending.
- Suitable for livestreaming.
- One free standalone ZIP on itch.io (512 MiB compressed, 2 GiB unpacked at most).
- Trailer of at least 60 seconds, with at least 30 seconds of unedited gameplay.
- Disclose every AI tool and credit third-party work.

## Core rules

- A descent uses 12 floor types drawn from about 24, and takes 30-35 minutes.
- Stops cost power. Floors refill it only if they have reason to.
- Cargo: food, people, rumors, weapons. Slots are limited.
- Going back up is common, and floors have changed since the last visit.
- A run ends on no power, a mob taking the car, a cut cable, or reaching the bottom.
- Knowledge and a few elevator upgrades carry between runs.
- Every consequence is visible on screen, not only described.

## Phase 1: Is it fun? (Jan 1-4)

- [x] Project setup: TypeScript, Three.js, tests, build to a ZIP
- [x] Seeded simulation, separate from drawing
- [x] Elevator, power and cargo
- [x] First-person view: walk the car and the floors, and use things by looking at them
- [x] Three floors that affect each other, as simple low-poly rooms
- [x] Revisiting a floor shows what changed
- [ ] **(me)** Playtest and decide: continue, rework or drop

**Gate:** add no more floors until the owner says to continue.

## Phase 2: Full descent (Jan 5-10)

- [ ] 12 floor types with connections between them
- [ ] All four ways a run ends
- [ ] A beginning and an ending at the bottom
- [ ] Playable start to finish
- [ ] **(me)** Play a full descent and time it

## Phase 3: Content (Jan 11-18)

- [ ] Floor types up to about 24
- [ ] Carry-over between runs
- [ ] Final art style and floor art
- [ ] Sound and music
- [ ] Controls and a short in-game introduction

**Jan 18: content lock.** No new floors or systems after this.

## Phase 4: Feel and balance (Jan 19-23)

- [ ] Descent length holds at 30-35 minutes
- [ ] Power and cargo balance
- [ ] Elevator movement, arrivals and floor changes feel good
- [ ] Bug fixing
- [ ] **(me)** Playtest daily

## Phase 5: Ship (Jan 24-27)

- [ ] Release ZIP tested from a clean unzip
- [ ] AI tool and asset disclosures written
- [ ] Draft page description, controls and setup instructions
- [ ] Capture gameplay footage
- [ ] **(me)** Edit and upload the trailer (YouTube or Vimeo), with no download links or directions
- [ ] **(me)** Cover image
- [ ] **(me)** itch.io page with the ZIP as its only upload

## Submit (Jan 28)

Deadline: **11:59 PM Central** (12:59 AM Eastern on Jan 29). Aim to submit on Jan 27.

- [ ] **(me)** Submit the entry on the jam site
- [ ] **(me)** Put the proof code in the itch.io description
- [ ] **(me)** Keep the ZIP unchanged unless you intend to resubmit it for review

## Cut list (cut from the top)

1. Carry-over upgrades (keep carried knowledge)
2. Floor types above 16
3. One of the four cargo kinds
4. Music variety

Never cut: the 30-minute length, the ending, visible consequences.

## Open questions

- [ ] **(me)** Do several runs count toward the 30 minutes? Check the jam FAQ. Until answered, assume one descent must be 30 minutes on its own.
- [ ] **(me)** Confirm your Discord account was created before December 1, 2026.
