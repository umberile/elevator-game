import { Application } from 'pixi.js';
import { canApply, createRun, step, type Command, type RunState } from './sim/run.ts';
import { View } from './view/view.ts';

function seedFromUrl(): number | null {
  const raw = new URLSearchParams(location.search).get('seed');
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) >>> 0 : null;
}

// The only unseeded randomness in the game: choosing which seed to play.
const randomSeed = (): number => Math.floor(Math.random() * 0x100000000);

async function main(): Promise<void> {
  const app = new Application();
  await app.init({ background: 0x0b0d10, resizeTo: window, antialias: true, preference: 'webgl' });
  document.body.appendChild(app.canvas);

  let state: RunState = createRun(seedFromUrl() ?? randomSeed());
  let history: Command[] = [];

  const send = (command: Command): void => {
    if (!canApply(state, command)) return;
    history.push(command);
    state = step(state, command);
    view.update(state);
  };
  const start = (seed: number): void => {
    state = createRun(seed);
    history = [];
    view.reset(state);
  };
  const view = new View(app, (to) => send({ type: 'travel', to }));
  view.reset(state);

  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') send({ type: 'travel', to: state.carAt + 1 });
    else if (event.key === 'ArrowUp') send({ type: 'travel', to: state.carAt - 1 });
    else if (event.key === 'r') start(state.seed);
    else if (event.key === 'n') start(randomSeed());
    else return;
    event.preventDefault();
  });

  // Read-only window for the smoke test and for copying a run out of the console.
  Object.assign(globalThis, { shaft: { state: () => state, history: () => history } });
}

void main();
