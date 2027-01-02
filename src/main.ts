import * as THREE from 'three';
import {
  BOTTOM_COST, FLOOR_NAMES, SLOTS, canApply, createRun, powerPerFood, rumorText, step, travelCost,
  type Cargo, type Command, type RunState,
} from './sim/run.ts';
import { World } from './view/world.ts';

const byId = (id: string): HTMLElement => document.getElementById(id)!;
const hud = { prompt: byId('prompt'), cargo: byId('cargo'), power: byId('power'), log: byId('log'), where: byId('where'), start: byId('start'), end: byId('end'), cross: byId('cross') };

function seedFromUrl(): number | null {
  const raw = new URLSearchParams(location.search).get('seed');
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) >>> 0 : null;
}
// The only unseeded randomness in the game: choosing which seed to play.
const randomSeed = (): number => Math.floor(Math.random() * 0x100000000);

const world = new World(document.body);
let state: RunState = createRun(seedFromUrl() ?? randomSeed());
let history: Command[] = [];
let playing = false;

const here = () => state.stops[state.carAt]!;
const cargoName = (item: Cargo): string =>
  item.kind === 'food' ? 'Food' : item.kind === 'person' ? 'Passenger' : item.kind === 'weapon' ? 'Weapon' : `Rumor: ${rumorText(state, item.about, item.news)}`;

function say(lines: string[], className = ''): void {
  for (const line of lines) {
    const p = document.createElement('p');
    p.textContent = line;
    p.className = className;
    hud.log.append(p);
    setTimeout(() => p.remove(), 9000);
  }
  while (hud.log.childElementCount > 7) hud.log.firstElementChild!.remove();
}

/** What using a thing would do, or why it can't be used. */
function describe(command: Command): { text: string; ok: boolean } {
  const ok = canApply(state, command);
  const stop = here();
  if (command.type === 'travel') {
    const to = state.stops[command.to]!;
    if (command.to === state.carAt) return { text: `You are at ${FLOOR_NAMES[to.kind]}`, ok: false };
    if (!ok) return { text: `${FLOOR_NAMES[to.kind]} needs ${travelCost(to)} power`, ok };
    return { text: `Go to ${FLOOR_NAMES[to.kind]}  (-${travelCost(to)} power)`, ok };
  }
  if (command.type === 'give') {
    const item = state.cargo[command.slot]!;
    if (!ok) return { text: item.kind === 'rumor' && item.about === state.carAt ? 'They know this about themselves' : stop.people === 0 ? 'Nobody here to take it' : 'They have no room for it', ok };
    if (item.kind === 'food') return { text: stop.kind === 'foundry' ? `Give food  (+${powerPerFood(stop)} power)` : 'Give food', ok };
    if (item.kind === 'person') return { text: 'Let the passenger off here', ok };
    if (item.kind === 'weapon') return { text: 'Give them the weapon', ok };
    return { text: `Tell them: "${rumorText(state, item.about, item.news)}"`, ok };
  }
  if (state.cargo.length >= SLOTS) return { text: 'The car is full', ok: false };
  if (command.what === 'food') return { text: ok ? 'Take food' : 'The Foundry keeps its food', ok };
  if (command.what === 'person') return { text: 'Take this person aboard', ok };
  if (command.what === 'weapon') return { text: 'Take a weapon', ok };
  return { text: 'Listen to their rumor', ok };
}

function refresh(): void {
  hud.power.textContent = `POWER ${state.power} / ${BOTTOM_COST}`;
  hud.power.classList.toggle('low', state.power <= 3);
  hud.where.textContent = `${FLOOR_NAMES[here().kind]} · floor ${here().depth}`;
  hud.cargo.replaceChildren(...Array.from({ length: SLOTS }, (_, i) => {
    const slot = document.createElement('span');
    const item = state.cargo[i];
    slot.textContent = item ? cargoName(item) : 'empty';
    slot.className = item ? item.kind : 'none';
    return slot;
  }));
}

function finish(): void {
  const titles = { bottom: 'You reached the bottom', 'no-power': 'The power is gone', mob: 'They took the car' };
  const title = document.createElement('h1');
  title.textContent = titles[state.ending!];
  const fates = state.stops.filter((s) => s.kind !== 'bottom').map((s) => {
    const p = document.createElement('p');
    const fate = s.people === 0 ? 'Silent. Nobody is left.' : s.hungry > 0 ? `${s.people} left, starving.` : s.scars > 0 ? `${s.people} left, rebuilding after raids.` : `${s.people} alive and fed.`;
    p.textContent = `${FLOOR_NAMES[s.kind]}: ${fate}${s.dead > 0 ? ` ${s.dead} died.` : ''}`;
    return p;
  });
  const again = document.createElement('p');
  again.className = 'keys';
  again.textContent = `R: same shaft    N: new shaft    (seed ${state.seed}, ${state.turn} stops)`;
  hud.end.replaceChildren(title, ...fates, again);
  hud.end.hidden = false;
}

function send(command: Command): void {
  if (world.riding || !canApply(state, command)) return;
  if (command.type === 'travel' && !world.inCar) return;
  const before = state;
  history.push(command);
  state = step(state, command);
  if (command.type !== 'travel') {
    world.update(state);
    say(state.events);
    refresh();
    return;
  }
  const arrived = state;
  hud.log.replaceChildren();
  hud.where.textContent = state.carAt > before.carAt ? 'Going down' : 'Going up';
  hud.power.textContent = `POWER ${state.power} / ${BOTTOM_COST}`;
  world.travel(before, arrived, () => {
    refresh();
    if (here().news.length > 0) say(['While you were gone:', ...here().news], 'news');
    say(state.events);
    if (state.ending) setTimeout(() => state === arrived && finish(), 1800);
  });
}

function start(seed: number): void {
  state = createRun(seed);
  history = [];
  hud.end.hidden = true;
  hud.log.replaceChildren();
  world.reset(state);
  refresh();
}

function use(): void {
  const target = world.target();
  if (target) send(target.command);
}

function begin(): void {
  playing = true;
  hud.start.hidden = true;
  // Some browsers refuse to capture the mouse. Dragging still looks around then.
  Promise.resolve(world.renderer.domElement.requestPointerLock()).catch(() => {});
}

const locked = (): boolean => document.pointerLockElement !== null;
hud.start.addEventListener('click', begin);
world.renderer.domElement.addEventListener('click', () => {
  if (!locked()) begin();
  else use();
});
addEventListener('mousemove', (e) => {
  if (playing && (locked() || e.buttons === 1)) world.look(e.movementX, e.movementY);
});
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!playing) {
    if (e.code === 'Enter' || e.code === 'Space') begin();
    return;
  }
  world.keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyE' || e.code === 'Space') use();
  else if (e.code === 'KeyR' && state.ending) start(state.seed);
  else if (e.code === 'KeyN' && state.ending) start(randomSeed());
});
addEventListener('keyup', (e) => world.keys.delete(e.code));
addEventListener('blur', () => world.keys.clear());

start(state.seed);
let last = performance.now();
world.renderer.setAnimationLoop((now) => {
  world.frame(Math.min(0.05, (now - last) / 1000));
  last = now;
  const target = playing && !state.ending ? world.target() : null;
  const info = target && describe(target.command);
  hud.prompt.textContent = info ? (info.ok ? `[E] ${info.text}` : info.text) : '';
  hud.prompt.classList.toggle('no', info !== null && !info.ok);
  hud.cross.classList.toggle('on', info !== null && info.ok);
});

// For the smoke test, and for copying a run out of the console. aim() and lookAt() only turn the camera.
Object.assign(globalThis, {
  shaft: {
    state: () => state,
    history: () => history,
    doorsOpen: () => world.doorsOpen,
    riding: () => world.riding,
    rideSpeed: (times: number) => { world.rideSpeed = times; },
    position: () => world.camera.position.toArray(),
    facing: () => [world.camera.rotation.y, world.camera.rotation.x],
    prompt: () => hud.prompt.textContent,
    lookAt: (x: number, y: number, z: number) => world.lookAt(new THREE.Vector3(x, y, z)),
    aim: (command: Command): boolean => {
      const object = world.find(command);
      if (!object) return false;
      world.lookAt(new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3()));
      return true;
    },
  },
});
