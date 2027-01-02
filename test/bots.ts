import { BOTTOM_COST, canApply, createRun, step, type Command, type FloorKind, type RunState } from '../src/sim/run.ts';
import { nextInt } from '../src/sim/rng.ts';

export type Bot = (state: RunState, pick: (max: number) => number) => Command;

export function allCommands(state: RunState): Command[] {
  const commands: Command[] = [
    ...state.stops.map((_, to): Command => ({ type: 'travel', to })),
    ...state.cargo.map((_, slot): Command => ({ type: 'give', slot })),
    ...(['food', 'person', 'weapon', 'rumor'] as const).map((what): Command => ({ type: 'take', what })),
  ];
  return commands.filter((c) => canApply(state, c));
}

export const randomBot: Bot = (state, pick) => {
  const options = allCommands(state);
  return options[pick(options.length - 1)]!;
};

const find = (s: RunState, kind: FloorKind): number => s.stops.findIndex((stop) => stop.kind === kind);

/** Ferries food from the Orchard to the Foundry and ignores everyone else. */
export const greedyBot: Bot = (s) => {
  const here = s.stops[s.carAt]!;
  const food = s.cargo.findIndex((c) => c.kind === 'food');
  if (s.power >= BOTTOM_COST) return { type: 'travel', to: 3 };
  if (here.kind === 'foundry' && food >= 0 && canApply(s, { type: 'give', slot: food })) return { type: 'give', slot: food };
  if (here.kind === 'orchard') {
    if (canApply(s, { type: 'take', what: 'food' })) return { type: 'take', what: 'food' };
    return { type: 'travel', to: find(s, 'foundry') };
  }
  return { type: 'travel', to: find(s, 'orchard') };
};

export function play(bot: Bot, seed: number, limit = 400): { state: RunState; commands: Command[] } {
  let state = createRun(seed);
  let rngState = seed ^ 0x5bd1e995;
  const commands: Command[] = [];
  const pick = (max: number): number => {
    const r = nextInt(rngState, 0, max);
    rngState = r.rngState;
    return r.value;
  };
  while (state.ending === null && commands.length < limit) {
    const command = bot(state, pick);
    commands.push(command);
    state = step(state, command);
  }
  return { state, commands };
}
