import { nextInt } from './rng.ts';

/** Tunable numbers. Checked by the bots in test/run.test.ts. */
export const START_POWER = 10;
export const MAX_POWER = 20;
export const STOP_COST = 1;
export const BOTTOM_COST = MAX_POWER;
/** Crew the Foundry needs before it pays double for food. */
export const FULL_CREW = 7;
export const SLOTS = 4;
export const MAX_FOOD = 12;
export const MAX_WEAPONS = 6;
export const CROWDED = 6;

export type FloorKind = 'orchard' | 'foundry' | 'warrens' | 'bottom';
export type News = 'plenty' | 'arming' | 'starving';
export type Ending = 'bottom' | 'no-power' | 'mob';

export type Cargo =
  | { kind: 'food' }
  | { kind: 'person'; from: number }
  | { kind: 'weapon' }
  | { kind: 'rumor'; about: number; news: News };

export interface Stop {
  kind: FloorKind;
  /** Floor number, counted down from the top of the megastructure. */
  depth: number;
  people: number;
  food: number;
  weapons: number;
  /** 0 calm to 10. */
  anger: number;
  /** Turns in a row without enough food. */
  hungry: number;
  dead: number;
  /** Times this floor has been raided. Damage stays visible. */
  scars: number;
  /** Crates they will give up without resentment, after hearing of a starving floor. */
  pity: number;
  /** A floor they have heard is rich. An armed, angry crowd goes there first. */
  envies: number | null;
  /** Their rumor has already been told this visit. */
  told: boolean;
  /** What happened here while the car was away. */
  news: string[];
}

/** Everything about a run. Plain data only, so it can be saved, compared and replayed. */
export interface RunState {
  seed: number;
  rngState: number;
  turn: number;
  power: number;
  /** Index into stops. */
  carAt: number;
  cargo: Cargo[];
  stops: Stop[];
  /** What the player notices as a result of the last command. */
  events: string[];
  ending: Ending | null;
}

export type Takeable = Cargo['kind'];
export type Command =
  | { type: 'travel'; to: number }
  | { type: 'take'; what: Takeable }
  | { type: 'give'; slot: number };

export const FLOOR_NAMES: Record<FloorKind, string> = {
  orchard: 'The Orchard',
  foundry: 'The Foundry',
  warrens: 'The Warrens',
  bottom: 'The Bottom',
};

const STARTS: Record<Exclude<FloorKind, 'bottom'>, { people: number; food: number; weapons: number }> = {
  orchard: { people: 4, food: 7, weapons: 0 },
  foundry: { people: 5, food: 3, weapons: 1 },
  warrens: { people: 9, food: 5, weapons: 0 },
};

const clamp = (value: number, max: number): number => Math.max(0, Math.min(max, value));
const nameOf = (state: RunState, index: number): string => FLOOR_NAMES[state.stops[index]!.kind];
const addAnger = (stop: Stop, by: number): void => {
  stop.anger = clamp(stop.anger + by, 10);
};

export function createRun(seed: number): RunState {
  let rngState = seed >>> 0;
  const roll = (min: number, max: number): number => {
    const r = nextInt(rngState, min, max);
    rngState = r.rngState;
    return r.value;
  };
  const kinds: Exclude<FloorKind, 'bottom'>[] = ['orchard', 'foundry', 'warrens'];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = roll(0, i);
    [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
  }
  // Starting at the Foundry with an empty car wastes the first trip and can make a seed unwinnable.
  if (kinds[0] === 'foundry') [kinds[0], kinds[1]] = [kinds[1]!, kinds[0]];
  let depth = 0;
  const stops: Stop[] = [...kinds, 'bottom' as const].map((kind) => {
    depth += roll(80, 400);
    const start = kind === 'bottom' ? { people: 0, food: 0, weapons: 0 } : STARTS[kind];
    return {
      kind, depth, ...start,
      food: kind === 'bottom' ? 0 : start.food + roll(-1, 1),
      anger: 0, hungry: 0, dead: 0, scars: 0, pity: 0, envies: null, told: false, news: [],
    };
  });
  return { seed: seed >>> 0, rngState, turn: 0, power: START_POWER, carAt: 0, cargo: [], stops, events: [], ending: null };
}

export const travelCost = (stop: Stop): number => (stop.kind === 'bottom' ? BOTTOM_COST : STOP_COST);

/** Will this floor storm the car? */
export const isMob = (stop: Stop): boolean =>
  stop.people >= 2 && (stop.anger >= 8 || (stop.anger >= 5 && stop.weapons >= 2));

export const foodNeeded = (stop: Stop): number =>
  stop.kind === 'orchard' || stop.kind === 'bottom' ? 0 : Math.ceil(stop.people / 5);

export const powerPerFood = (foundry: Stop): number => (foundry.people >= FULL_CREW ? 2 : 1);

/** Would it be a mob by the time the car got there? Only a raid during the trip can prove this wrong. The panel warns with it. */
export function isMobOnArrival(state: RunState, index: number): boolean {
  const stop = structuredClone(state.stops[index]!);
  live({ ...state, turn: state.turn + 1 }, stop);
  return isMob(stop);
}

export const rumorAbout = (stop: Stop): News =>
  stop.hungry > 0 ? 'starving' : stop.weapons >= 2 ? 'arming' : stop.food >= 4 ? 'plenty' : 'starving';

export function canApply(state: RunState, command: Command): boolean {
  if (state.ending !== null) return false;
  const here = state.stops[state.carAt]!;
  if (command.type === 'travel') {
    const target = state.stops[command.to];
    return target !== undefined && command.to !== state.carAt && state.power >= travelCost(target);
  }
  if (command.type === 'give') {
    const item = state.cargo[command.slot];
    if (item === undefined || here.people === 0 && item.kind !== 'person') return false;
    if (item.kind === 'food') return here.food < MAX_FOOD;
    if (item.kind === 'weapon') return here.weapons < MAX_WEAPONS;
    return item.kind === 'person' || item.about !== state.carAt;
  }
  if (state.cargo.length >= SLOTS) return false;
  switch (command.what) {
    // The Foundry pays power for food, so it doesn't hand any back.
    case 'food': return here.food > 0 && !(here.kind === 'foundry' && here.people > 0);
    case 'person': return here.people > 0;
    case 'weapon': return here.weapons > 0;
    case 'rumor': return here.people > 0 && !here.told;
  }
}

/** Returns the next state and never changes the one passed in. Commands that aren't allowed do nothing. */
export function step(state: RunState, command: Command): RunState {
  if (!canApply(state, command)) return state;
  const next = structuredClone(state);
  next.events = [];
  if (command.type === 'travel') travel(next, command.to);
  else if (command.type === 'take') take(next, command.what);
  else give(next, command.slot);
  return next;
}

export function replay(seed: number, commands: readonly Command[]): RunState {
  return commands.reduce(step, createRun(seed));
}

function take(state: RunState, what: Takeable): void {
  const here = state.stops[state.carAt]!;
  const inhabited = here.people > 0;
  if (what === 'food') {
    here.food -= 1;
    state.cargo.push({ kind: 'food' });
    if (here.pity > 0) here.pity -= 1;
    else if (inhabited) addAnger(here, 1);
  } else if (what === 'person') {
    addAnger(here, here.people > CROWDED ? -1 : 1);
    here.people -= 1;
    state.cargo.push({ kind: 'person', from: state.carAt });
  } else if (what === 'weapon') {
    here.weapons -= 1;
    state.cargo.push({ kind: 'weapon' });
    if (inhabited && here.kind !== 'foundry') addAnger(here, 1);
  } else {
    here.told = true;
    const news = rumorAbout(here);
    state.cargo.push({ kind: 'rumor', about: state.carAt, news });
    state.events.push(`"${rumorText(state, state.carAt, news)}"`);
  }
}

export function rumorText(state: RunState, about: number, news: News): string {
  const name = nameOf(state, about);
  if (news === 'plenty') return `${name} has food to spare.`;
  if (news === 'arming') return `${name} is arming itself.`;
  return `${name} is starving.`;
}

function give(state: RunState, slot: number): void {
  const here = state.stops[state.carAt]!;
  const item = state.cargo.splice(slot, 1)[0]!;
  if (item.kind === 'food') {
    here.food += 1;
    addAnger(here, -1);
    if (here.kind === 'foundry') {
      const paid = powerPerFood(here);
      state.power = Math.min(MAX_POWER, state.power + paid);
      state.events.push(`They charge the car. +${paid} power.`);
    }
  } else if (item.kind === 'person') {
    if (here.people >= CROWDED || item.from === state.carAt) addAnger(here, 1);
    here.people += 1;
    if (here.kind === 'foundry' && here.people === FULL_CREW) state.events.push('A full crew. The Foundry pays double for food now.');
    if (here.kind === 'orchard') state.events.push('More hands. The Orchard will grow more.');
  } else if (item.kind === 'weapon') {
    here.weapons += 1;
    state.events.push('They can defend themselves now. Or go and take what they want.');
  } else if (item.news === 'plenty') {
    addAnger(here, -3);
    here.envies = item.about;
    state.events.push(`Hope spreads. So does the way to ${nameOf(state, item.about)}.`);
  } else if (item.news === 'arming') {
    addAnger(here, 1);
    here.weapons = Math.min(MAX_WEAPONS, here.weapons + 1);
    state.events.push('They start sharpening whatever they have.');
  } else {
    here.pity += 3;
    addAnger(here, -1);
    state.events.push('They are moved. They will spare 3 crates without a grudge.');
  }
}

function travel(state: RunState, to: number): void {
  const left = state.stops[state.carAt]!;
  left.news = [];
  left.told = false;
  state.turn += 1;
  state.power -= travelCost(state.stops[to]!);
  state.stops.forEach((stop) => live(state, stop));
  state.stops.forEach((_, index) => index !== to && raid(state, index));
  state.carAt = to;
  arrive(state);
}

/** One stop's worth of time passing on a floor. */
function live(state: RunState, stop: Stop): void {
  if (stop.kind === 'bottom' || stop.people === 0) return;
  if (stop.kind === 'orchard') stop.food = Math.min(MAX_FOOD, stop.food + Math.ceil(stop.people / 2));
  const need = foodNeeded(stop);
  if (stop.kind === 'orchard' || stop.food >= need) {
    stop.food -= need;
    stop.hungry = 0;
    addAnger(stop, -1);
  } else {
    stop.food = 0;
    stop.hungry += 1;
    addAnger(stop, 2);
    if (stop.hungry === 1) stop.news.push('The food ran out.');
    if (stop.hungry >= 2) {
      stop.people -= 1;
      stop.dead += 1;
      stop.news.push(stop.people === 0 ? 'The last of them starved.' : 'Someone starved.');
    }
  }
  if (stop.kind === 'foundry' && stop.people >= 3 && stop.hungry === 0 && state.turn % 2 === 0 && stop.weapons < MAX_WEAPONS) {
    stop.weapons += 1;
    stop.news.push('They forged a weapon.');
  }
}

const strength = (stop: Stop): number => stop.people + 2 * stop.weapons;

/** A mob that the car isn't visiting climbs the shaft and takes food from another floor. */
function raid(state: RunState, from: number): void {
  const raiders = state.stops[from]!;
  if (!isMob(raiders)) return;
  const choices = state.stops
    .map((stop, index) => ({ stop, index }))
    .filter(({ stop, index }) => index !== from && stop.food > 0)
    .sort((a, b) => b.stop.food - a.stop.food);
  const target = (choices.find(({ index }) => index === raiders.envies) ?? choices[0])?.stop;
  if (target === undefined) return;
  const raiderName = FLOOR_NAMES[raiders.kind];
  const targetName = FLOOR_NAMES[target.kind];
  const heldOff = target.people > 0 && strength(target) >= strength(raiders);
  raiders.weapons = Math.max(0, raiders.weapons - 1);
  if (heldOff) {
    raiders.people -= 1;
    raiders.dead += 1;
    addAnger(raiders, -2);
    target.weapons = Math.max(0, target.weapons - 1);
    raiders.news.push(`They attacked ${targetName} and were beaten back.`);
    target.news.push(`${raiderName} attacked. They held the door.`);
  } else {
    const loot = Math.min(4, target.food);
    target.food -= loot;
    raiders.food = Math.min(MAX_FOOD, raiders.food + loot);
    if (target.people > 0) {
      target.people -= 1;
      target.dead += 1;
      addAnger(target, 2);
    }
    target.scars += 1;
    addAnger(raiders, -3);
    raiders.news.push(`They raided ${targetName} and ate well.`);
    target.news.push(`${raiderName} raided them and took ${loot} food.`);
  }
  state.events.push('You hear fighting somewhere in the shaft.');
}

function arrive(state: RunState): void {
  const here = state.stops[state.carAt]!;
  if (here.kind === 'bottom') {
    state.ending = 'bottom';
    return;
  }
  if (isMob(here)) {
    const seized = state.cargo.filter((item) => item.kind === 'food').length;
    state.cargo = state.cargo.filter((item) => item.kind !== 'food');
    here.food = Math.min(MAX_FOOD, here.food + seized);
    addAnger(here, -2 * seized);
    if (isMob(here)) {
      state.ending = 'mob';
      return;
    }
    state.events.push(`The crowd storms the car and takes your food (${seized}). It is enough, this time.`);
  }
  const canBuyPower = here.kind === 'foundry' && here.people > 0 && here.food < MAX_FOOD && state.cargo.some((item) => item.kind === 'food');
  if (state.power < STOP_COST && !canBuyPower) state.ending = 'no-power';
}
