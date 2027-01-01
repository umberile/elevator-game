import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { nextInt } from '../src/sim/rng.ts';
import { START_POWER, STOP_COST, createRun, replay, step, type Command } from '../src/sim/run.ts';

const travel = (to: number): Command => ({ type: 'travel', to });

test('the same seed and commands give exactly the same run', () => {
  const commands = [1, 2, 0, 1, 2].map(travel);
  for (let seed = 0; seed < 200; seed++) {
    assert.deepEqual(replay(seed, commands), replay(seed, commands));
  }
});

test('different seeds give different shafts', () => {
  const shafts = new Set(Array.from({ length: 200 }, (_, seed) => JSON.stringify(createRun(seed).stops)));
  assert.ok(shafts.size > 190, `only ${shafts.size} different shafts from 200 seeds`);
});

test('a known seed keeps producing a known shaft', () => {
  assert.deepEqual(createRun(42).stops.map((s) => s.depth), [272, 495, 848, 1142]);
});

test('stops always get deeper and end at the bottom', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { stops } = createRun(seed);
    stops.slice(1).forEach((stop, i) => assert.ok(stop.depth > stops[i]!.depth));
    assert.deepEqual(stops.map((s) => s.kind), ['floor', 'floor', 'floor', 'bottom']);
  }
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

test('a stop costs power and does not change the earlier state', () => {
  const before = createRun(1);
  const copy = structuredClone(before);
  const after = step(before, travel(2));
  assert.equal(after.power, START_POWER - STOP_COST);
  assert.equal(after.carAt, 2);
  assert.deepEqual(before, copy);
});

test('impossible commands do nothing', () => {
  const state = createRun(1);
  for (const to of [0, -1, 99, 0.5, NaN]) assert.equal(step(state, travel(to)), state);
});

test('running out of power ends the run', () => {
  let state = createRun(1);
  for (let i = 0; i < 1000 && state.ending === null; i++) state = step(state, travel(state.carAt === 0 ? 1 : 0));
  assert.equal(state.ending, 'no-power');
  assert.equal(state.power, 0);
  assert.equal(step(state, travel(2)), state);
});

test('reaching the bottom ends the run, even on the last of the power', () => {
  assert.equal(step(createRun(1), travel(3)).ending, 'bottom');
  assert.equal(step({ ...createRun(1), power: STOP_COST }, travel(3)).ending, 'bottom');
});

test('the simulation never touches drawing, the clock or unseeded randomness', () => {
  for (const file of readdirSync('src/sim', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(`src/sim/${file}`, 'utf8');
    assert.doesNotMatch(source, /pixi|view\/|Math\.random|Date\b|performance\.|window\.|document\./, file);
  }
});
