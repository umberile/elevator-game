import { nextInt } from './rng.ts';

/** Tunable numbers. All placeholders until there is something to balance. */
export const FLOOR_COUNT = 3;
export const START_POWER = 12;
export const STOP_COST = 1;

export type Ending = 'bottom' | 'no-power';

export interface Stop {
  /** Floor number, counted down from the top of the megastructure. */
  depth: number;
  kind: 'floor' | 'bottom';
}

/** Everything about a run. Plain data only, so it can be saved, compared and replayed. */
export interface RunState {
  seed: number;
  rngState: number;
  turn: number;
  power: number;
  /** Index into stops. */
  carAt: number;
  stops: Stop[];
  ending: Ending | null;
}

export type Command = { type: 'travel'; to: number };

export function createRun(seed: number): RunState {
  let rngState = seed >>> 0;
  let depth = 0;
  const stops: Stop[] = [];
  for (let i = 0; i <= FLOOR_COUNT; i++) {
    const gap = nextInt(rngState, 80, 400);
    rngState = gap.rngState;
    depth += gap.value;
    stops.push({ depth, kind: i === FLOOR_COUNT ? 'bottom' : 'floor' });
  }
  return { seed: seed >>> 0, rngState, turn: 0, power: START_POWER, carAt: 0, stops, ending: null };
}

export function canApply(state: RunState, command: Command): boolean {
  return state.ending === null && command.to !== state.carAt && state.stops[command.to] !== undefined;
}

/** Returns the next state and never changes the one passed in. Commands that aren't allowed do nothing. */
export function step(state: RunState, command: Command): RunState {
  const target = state.stops[command.to];
  if (!canApply(state, command) || target === undefined) return state;
  const power = Math.max(0, state.power - STOP_COST);
  // Reaching the bottom on the last of the power still counts as reaching it.
  const ending: Ending | null = target.kind === 'bottom' ? 'bottom' : power === 0 ? 'no-power' : null;
  return { ...state, turn: state.turn + 1, power, carAt: command.to, ending };
}

export function replay(seed: number, commands: readonly Command[]): RunState {
  return commands.reduce(step, createRun(seed));
}
