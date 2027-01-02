// Looks ahead over many possible runs to find the best a strong player could do on a seed.
// Usage: node tools/search.mjs <first seed> <count> [--commands]
import { canApply, createRun, powerPerFood, step } from '../src/sim/run.ts';
import { allCommands } from '../test/bots.ts';

const WIDTH = 120, DEPTH = 110;
const alive = (s) => s.stops.reduce((n, f) => n + f.people, 0) + s.cargo.filter((c) => c.kind === 'person').length;
const score = (s, care) => {
  const foundry = s.stops.find((f) => f.kind === 'foundry');
  const food = s.cargo.filter((c) => c.kind === 'food').length;
  return s.power * 2 + food * powerPerFood(foundry) * 1.5 + care * alive(s) * 2
    + Math.min(foundry.people, 7) * 0.8 + s.stops.reduce((n, f) => n + Math.min(f.food, 4) * 0.4 - f.anger * 0.3, 0);
};
const parents = new WeakMap();
const pathOf = (s, last) => {
  const path = [last];
  for (let p = parents.get(s); p; p = parents.get(p[0])) path.unshift(p[1]);
  return path;
};
function search(seed, care) {
  let beam = [createRun(seed)], best = null;
  for (let d = 0; d < DEPTH; d++) {
    const next = new Map();
    for (const s of beam) for (const c of allCommands(s)) {
      const n = step(s, c);
      if (n.ending === 'bottom') {
        const a = alive(n);
        if (!best || a > best.alive || (a === best.alive && n.turn < best.turn)) best = { alive: a, turn: n.turn, path: pathOf(s, c) };
      } else if (n.ending === null) {
        parents.set(n, [s, c]);
        next.set(JSON.stringify([n.power, n.carAt, n.turn, n.cargo.map((x) => x.kind).sort(), n.stops.map((f) => [f.people, f.food, f.weapons, f.anger, f.hungry])]), n);
      }
    }
    beam = [...next.values()].map((s) => [score(s, care), s]).sort((a, b) => b[0] - a[0]).slice(0, WIDTH).map((x) => x[1]);
  }
  return best;
}
const [first, count] = process.argv.slice(2).map(Number);
for (let seed = first; seed < first + count; seed++) {
  const show = (b) => (b ? `${b.alive} alive after ${b.turn} stops` : 'no win found');
  const s = createRun(seed);
  console.log(`seed ${seed} ${s.stops.map((f) => f.kind[0]).join('')} start ${alive(s)} | caring: ${show(search(seed, 1))} | selfish: ${show(search(seed, 0))}`);
  if (process.argv.includes('--commands')) console.log(JSON.stringify(search(seed, 0).path));
}
