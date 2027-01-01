import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { nextInt } from '../src/sim/rng.ts';
import {
  FULL_CREW, MAX_FOOD, MAX_POWER, MAX_WEAPONS, SLOTS, START_POWER, STOP_COST, canApply, createRun, isMob, isMobOnArrival, replay, step,
  type Command, type FloorKind, type RunState, type Stop,
} from '../src/sim/run.ts';
import { allCommands, greedyBot, play, randomBot } from './bots.ts';

const travel = (to: number): Command => ({ type: 'travel', to });
const take = (what: 'food' | 'person' | 'weapon' | 'rumor'): Command => ({ type: 'take', what });
const give = (slot = 0): Command => ({ type: 'give', slot });
const index = (s: RunState, kind: FloorKind): number => s.stops.findIndex((stop) => stop.kind === kind);

/** A run with the car already at a floor and some of the numbers changed. */
function at(kind: FloorKind, changes: Partial<Record<FloorKind, Partial<Stop>>> = {}, run: Partial<RunState> = {}): RunState {
  const s = { ...createRun(1), ...run };
  s.carAt = index(s, kind);
  for (const [k, change] of Object.entries(changes)) Object.assign(s.stops[index(s, k as FloorKind)]!, change);
  return s;
}
const floor = (s: RunState, kind: FloorKind): Stop => s.stops[index(s, kind)]!;

test('the same seed and commands give exactly the same run', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { state, commands } = play(randomBot, seed);
    assert.deepEqual(replay(seed, commands), state);
  }
});

test('different seeds give different shafts, and the Foundry is never first', () => {
  const shafts = new Set<string>();
  for (let seed = 0; seed < 200; seed++) {
    const { stops } = createRun(seed);
    shafts.add(JSON.stringify(stops));
    assert.notEqual(stops[0]!.kind, 'foundry');
    assert.deepEqual(stops.map((s) => s.kind).sort(), ['bottom', 'foundry', 'orchard', 'warrens']);
    assert.equal(stops[3]!.kind, 'bottom');
    stops.slice(1).forEach((stop, i) => assert.ok(stop.depth > stops[i]!.depth));
  }
  assert.ok(shafts.size > 190, `only ${shafts.size} different shafts`);
});

test('random play stays within limits, never gets stuck, and never changes an earlier state', () => {
  for (let seed = 0; seed < 300; seed++) {
    let state = createRun(seed);
    for (const command of play(randomBot, seed).commands) {
      const copy = structuredClone(state);
      const next = step(state, command);
      assert.deepEqual(state, copy);
      state = next;
      assert.ok(state.power >= 0 && state.power <= MAX_POWER && state.cargo.length <= SLOTS);
      for (const s of state.stops) {
        assert.ok(s.people >= 0 && s.food >= 0 && s.food <= MAX_FOOD && s.weapons >= 0 && s.weapons <= MAX_WEAPONS && s.anger >= 0 && s.anger <= 10, JSON.stringify(s));
      }
      if (state.ending === null) assert.ok(allCommands(state).length > 0, `seed ${seed} is stuck`);
    }
    assert.notEqual(state.ending, null, `seed ${seed} never ended`);
  }
});

test('travel costs power, and impossible commands do nothing', () => {
  const s = createRun(1);
  assert.equal(step(s, travel(1)).power, START_POWER - STOP_COST);
  for (const c of [travel(0), travel(-1), travel(99), travel(3), give(0), give(-1)]) assert.equal(step(s, c), s);
});

test('food buys power at the Foundry, double with a full crew, and is not handed back', () => {
  const cargo = [{ kind: 'food' as const }];
  assert.equal(step(at('foundry', {}, { cargo }), give()).power, START_POWER + 1);
  const full = step(at('foundry', { foundry: { people: FULL_CREW } }, { cargo }), give());
  assert.equal(full.power, START_POWER + 2);
  assert.equal(canApply(full, take('food')), false);
});

test('people moved to the Orchard make it grow more', () => {
  const grown = (people: number): number => floor(step(at('warrens', { orchard: { people, food: 0 } }), travel(index(createRun(1), 'foundry'))), 'orchard').food;
  assert.ok(grown(8) > grown(4));
});

test('a floor without food gets angry and then starves', () => {
  let s = at('orchard', { warrens: { food: 0, anger: 0 } });
  for (const kind of ['foundry', 'orchard'] as const) s = step(s, travel(index(s, kind)));
  const w = floor(s, 'warrens');
  assert.ok(w.anger >= 4 && w.dead === 1 && w.news.includes('Someone starved.'));
});

test('a mob raids another floor, and weapons can hold it off', () => {
  const mob = { people: 9, food: 0, weapons: 2, anger: 7 };
  const go = (weapons: number): Stop => {
    const s = at('orchard', { warrens: mob, orchard: { food: 9, people: 4, weapons } });
    return floor(step(s, travel(index(s, 'foundry'))), 'orchard');
  };
  assert.deepEqual([go(0).scars, go(0).people], [1, 3]);
  assert.deepEqual([go(6).scars, go(6).people], [0, 4]);
});

test('a rumor of plenty decides who gets raided', () => {
  const s = at('orchard', { warrens: { people: 9, food: 0, weapons: 3, anger: 9 }, orchard: { food: 9 }, foundry: { food: 5, weapons: 0, people: 3 } });
  const raided = (envies: number | null): FloorKind | undefined => {
    const copy = structuredClone(s);
    floor(copy, 'warrens').envies = envies;
    return step(copy, travel(index(s, 'foundry'))).stops.find((stop) => stop.scars > 0)?.kind;
  };
  assert.equal(raided(null), 'orchard');
  assert.equal(raided(index(s, 'foundry')), 'foundry');
});

test('stopping at a mob loses the food aboard, or the car', () => {
  const arrive = (cargo: RunState['cargo']): RunState => {
    const s = at('orchard', { warrens: { people: 6, food: 0, weapons: 2, anger: 5, hungry: 1 } }, { cargo });
    return step(s, travel(index(s, 'warrens')));
  };
  assert.equal(arrive([]).ending, 'mob');
  const fed = arrive([{ kind: 'food' }, { kind: 'food' }]);
  assert.equal(fed.ending, null);
  assert.equal(fed.cargo.length, 0);
  assert.equal(isMob(floor(fed, 'warrens')), false);
});

test('the panel warns about every mob before the car leaves for it', () => {
  let mobs = 0;
  for (let seed = 0; seed < 500; seed++) {
    let state = createRun(seed);
    for (const command of play(randomBot, seed).commands) {
      const warned = command.type === 'travel' && isMobOnArrival(state, command.to);
      const next = step(state, command);
      // A raid that happens during the trip can't be foreseen.
      if (next.ending === 'mob' && !next.events.some((e) => e.includes('fighting'))) {
        mobs += 1;
        assert.ok(warned, `seed ${seed}: no warning`);
      }
      state = next;
    }
  }
  assert.ok(mobs > 50, `only ${mobs} mobs seen`);
});

test('running out of power ends the run, unless there is food to sell at the Foundry', () => {
  const s = at('orchard', {}, { power: 1 });
  assert.equal(step(s, travel(index(s, 'foundry'))).ending, 'no-power');
  const withFood = at('orchard', {}, { power: 1, cargo: [{ kind: 'food' }] });
  assert.equal(step(withFood, travel(index(s, 'foundry'))).ending, null);
});

test('the recorded win for seed 42 still wins', () => {
  const commands = JSON.parse(readFileSync('test/fixtures/win-seed-42.json', 'utf8')) as Command[];
  assert.equal(replay(42, commands).ending, 'bottom');
});

test('no single obvious habit wins most runs', () => {
  const wins = (bot: typeof randomBot): number => Array.from({ length: 200 }, (_, seed) => play(bot, seed).state.ending).filter((e) => e === 'bottom').length;
  assert.ok(wins(greedyBot) < 60, `greedy won ${wins(greedyBot)} of 200`);
  assert.ok(wins(randomBot) < 10, `random won ${wins(randomBot)} of 200`);
});

test('nextInt covers its whole range and never leaves it', () => {
  const seen = new Set<number>();
  let rngState = 1;
  for (let i = 0; i < 1000; i++) {
    const r = nextInt(rngState, 3, 6);
    rngState = r.rngState;
    seen.add(r.value);
  }
  assert.deepEqual([...seen].sort(), [3, 4, 5, 6]);
});

test('the simulation never touches drawing, the clock or unseeded randomness', () => {
  for (const file of readdirSync('src/sim', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(`src/sim/${file}`, 'utf8');
    assert.doesNotMatch(source, /three|view\/|Math\.random|Date\b|performance\.|window\.|document\./, file);
  }
});
