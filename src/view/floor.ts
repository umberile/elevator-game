import * as THREE from 'three';
import { FLOOR_NAMES, foodNeeded, isMob, type RunState, type Stop, type Takeable } from '../sim/run.ts';
import { COLORS, box, cone, crate, grave, person, sign, spear } from './props.ts';

export const ROOM = { halfWidth: 7, front: -1.8, back: -13, height: 4.2 };

const STYLE = {
  orchard: { floor: 0x4a3d2b, wall: 0x55624a, clothes: 0x6f8f4e, light: 0xe6ffd0 },
  foundry: { floor: 0x2c2a2b, wall: 0x4a3d3a, clothes: 0x8a5a3a, light: 0xffc08a },
  warrens: { floor: 0x39363f, wall: 0x56505f, clothes: 0x7d6a92, light: 0xd8d0ff },
  bottom: { floor: 0xb9c4c9, wall: 0xdfe8ea, clothes: 0xffffff, light: 0xffffff },
} as const;

/** Spread-out places to stand, filled in order so the same people stay put between redraws. */
const PLACES: readonly (readonly [number, number])[] = [
  [-0.2, -5.6], [1.6, -6.2], [-2.2, -6.6], [3.4, -7.4], [0.6, -7.6], [-3.9, -7.8], [-1.2, -8.4], [2.3, -8.8],
  [4.8, -9], [-5, -9.4], [0.2, -9.8], [-2.8, -10], [3.6, -10.4], [1.5, -11], [-4.2, -11.2], [-0.9, -11.4],
  [5.4, -11.2], [2.8, -11.8], [-2.2, -12], [0.5, -12.2],
];
/** A mob packs around the doorway instead. */
const MOB_PLACES: readonly (readonly [number, number])[] = [
  [-0.5, -2.9], [0.4, -3.2], [-1.4, -3.2], [-0.1, -4], [-1, -4.1], [1.2, -4], [-2.1, -4.1], [0.7, -4.9],
  [-0.5, -5], [-1.6, -5.1], [1.8, -5], [0.1, -5.8], [-1, -5.9], [1.3, -5.9], [-2.3, -5.9], [2.4, -5.9],
  [0.6, -6.7], [-0.5, -6.8], [-1.6, -6.8], [1.7, -6.8],
];

export const takeTag = (object: THREE.Object3D, what: Takeable): void => {
  object.userData.command = { type: 'take', what };
};

export function wallWords(stop: Stop): { text: string; color: string } | null {
  if (stop.people === 0) return { text: stop.dead > 0 ? 'NOBODY LEFT' : 'ABANDONED', color: '#8a8f98' };
  if (isMob(stop)) return { text: 'TAKE THE CAR', color: '#ff5a45' };
  if (stop.hungry > 0) return { text: 'FEED US', color: '#ff8a5a' };
  if (stop.scars > 0) return { text: 'NEVER AGAIN', color: '#d8a05a' };
  if (stop.anger >= 3) return { text: 'WE REMEMBER', color: '#d8a05a' };
  return null;
}

/** Builds the room behind the doors from a floor's current state. Every number in the state has something to look at. */
export function buildFloor(state: RunState): THREE.Group {
  const stop = state.stops[state.carAt]!;
  const style = STYLE[stop.kind];
  const room = new THREE.Group();
  const depth = ROOM.front - ROOM.back;
  const midZ = (ROOM.front + ROOM.back) / 2;
  const w = ROOM.halfWidth * 2;
  const glow = stop.kind === 'bottom' ? 0.35 : 0;
  room.add(
    box(w, 0.2, depth, style.floor, 0, -0.1, midZ, glow), box(w, 0.2, depth, 0x1b1e23, 0, ROOM.height + 0.1, midZ, glow),
    box(0.2, ROOM.height, depth, style.wall, -ROOM.halfWidth, ROOM.height / 2, midZ, glow),
    box(0.2, ROOM.height, depth, style.wall, ROOM.halfWidth, ROOM.height / 2, midZ, glow),
    box(w, ROOM.height, 0.2, style.wall, 0, ROOM.height / 2, ROOM.back, glow),
  );

  const mob = isMob(stop);
  const empty = stop.people === 0 && stop.kind !== 'bottom';
  const lightColor = mob ? 0xff5a3c : style.light;
  const strength = empty ? 0.15 : stop.hungry > 0 ? 0.45 : 1;
  for (const z of [-4.5, -9.5]) {
    const lamp = new THREE.PointLight(lightColor, 38 * strength, 16, 1.6);
    lamp.position.set(0, 3.6, z);
    room.add(lamp, box(3, 0.08, 0.3, lightColor, 0, ROOM.height - 0.06, z, strength));
  }

  const name = sign([{ text: FLOOR_NAMES[stop.kind].toUpperCase(), size: 120 }, { text: `FLOOR ${stop.depth}`, size: 60, color: '#b9b4a4' }], 6, 1.3, null);
  name.position.set(0, 3.2, ROOM.back + 0.12);
  room.add(name);
  const words = wallWords(stop);
  if (words && stop.kind !== 'bottom') {
    for (const [x, z, turn] of [[0, ROOM.back + 0.14, 0], [-ROOM.halfWidth + 0.12, -6.5, Math.PI / 2], [ROOM.halfWidth - 0.12, -6.5, -Math.PI / 2]] as const) {
      const paint = sign([{ text: words.text, color: words.color, size: 130 }], 5, 0.9, null);
      paint.position.set(x, 1.9, z);
      paint.rotation.set(0, turn, 0.04);
      room.add(paint);
    }
  }
  if (stop.kind === 'bottom') return room;

  dress(room, stop);

  for (let i = 0; i < stop.food; i++) {
    const c = crate();
    c.position.set(3.1 + (i % 3) * 0.62, Math.floor(i / 6) * 0.42, -3.6 - (Math.floor(i / 3) % 2) * 0.62);
    c.rotation.y = ((i * 37) % 10) * 0.02 - 0.1;
    takeTag(c, 'food');
    room.add(c);
  }
  const foodSign = sign([{ text: stop.food === 0 ? 'NO FOOD' : `FOOD ${stop.food}`, size: 62, color: stop.food === 0 ? '#ff5a45' : COLORS.ink },
    { text: foodNeeded(stop) > 0 ? `eats ${foodNeeded(stop)} per stop` : `grows ${Math.ceil(stop.people / 2)} per stop`, size: 34, color: '#b9b4a4' }], 1.7, 0.7, '#1b1e23');
  foodSign.position.set(3.7, 2.05, -4.9);
  room.add(foodSign, box(0.06, 1.8, 0.06, COLORS.steel, 3.7, 0.9, -4.95));

  room.add(box(1.9, 0.1, 0.4, COLORS.steel, -4.2, 0.5, -4.2), box(1.9, 0.1, 0.1, COLORS.steel, -4.2, 1.2, -4.4));
  for (let i = 0; i < stop.weapons; i++) {
    const s = spear();
    s.position.set(-4.95 + i * 0.3, 0.05, -4.15);
    s.rotation.x = -0.12;
    takeTag(s, 'weapon');
    room.add(s);
  }

  const places = mob ? MOB_PLACES : PLACES;
  const tellerAt = !stop.told && !mob ? 0 : -1;
  for (let i = 0; i < Math.min(stop.people, places.length); i++) {
    const [x, z] = places[i]!;
    const teller = i === tellerAt;
    const p = person({ clothes: style.clothes, thin: stop.hungry > 0, angry: mob || stop.anger >= 5, armed: i < stop.weapons && stop.anger >= 3, teller });
    p.position.set(teller ? -1.9 : x, 0, teller ? -3.7 : z);
    p.userData.sway = i * 1.7;
    p.userData.watches = true;
    takeTag(p, teller ? 'rumor' : 'person');
    if (teller) {
      const bubble = sign([{ text: '...', size: 90, color: '#10242a' }], 0.5, 0.36, '#7fd6e8');
      bubble.position.set(0, 2.1, 0);
      p.add(bubble);
    }
    room.add(p);
  }
  for (let i = 0; i < Math.min(stop.dead, 12); i++) {
    const g = grave();
    g.position.set(-6.2 + (i % 2) * 0.8, 0, -6.2 - Math.floor(i / 2) * 1.25);
    room.add(g);
  }
  for (let i = 0; i < Math.min(stop.scars, 4); i++) {
    const x = [2.3, -2.9, 5.4, -5.6][i]!;
    const wreck = new THREE.Group();
    wreck.add(box(1.5, 0.12, 0.3, 0x3a2a1c, 0, 0.1, 0), box(1.2, 0.12, 0.25, COLORS.wood, 0.1, 0.35, 0.1), box(0.3, 0.12, 1.1, 0x3a2a1c, -0.3, 0.22, 0));
    wreck.add(cone(0.22, 0.6, 5, 0xff7a2a, 0.1, 0.65, 0, 1), cone(0.14, 0.4, 5, 0xffd05a, 0.3, 0.55, 0.15, 1));
    wreck.children[1]!.rotation.z = 0.5;
    wreck.position.set(x, 0, -2.9 - i * 0.5);
    const scorch = box(2.2, 0.02, 1.8, 0x0d0c0c, x, 0.012, -2.9 - i * 0.5);
    room.add(wreck, scorch);
  }
  return room;
}

function dress(room: THREE.Group, stop: Stop): void {
  if (stop.kind === 'orchard') {
    // More hands, more trees in leaf.
    for (let i = 0; i < 8; i++) {
      const alive = i < stop.people;
      const x = i % 2 === 0 ? -6 : 6;
      const z = -7 - Math.floor(i / 2) * 1.6;
      room.add(box(0.2, 1.4, 0.2, 0x5b4330, x, 0.7, z));
      if (alive) {
        room.add(cone(0.85, 1.3, 7, COLORS.leaf, x, 1.8, z), cone(0.6, 1, 7, 0x76b35c, x, 2.5, z));
        room.add(box(0.14, 0.14, 0.14, COLORS.red, x - Math.sign(x) * 0.55, 1.5, z + 0.3), box(0.14, 0.14, 0.14, COLORS.red, x - Math.sign(x) * 0.4, 1.9, z + 0.4));
      }
    }
  } else if (stop.kind === 'foundry') {
    const lit = stop.people >= 3 && stop.hungry === 0;
    room.add(box(3, 2.6, 1.6, 0x3b3634, 3.8, 1.3, -11.9), box(1.5, 1.1, 0.1, lit ? 0xff7a2a : 0x171515, 3.8, 0.9, -11.05, lit ? 1 : 0), box(0.8, 1.8, 0.8, 0x3b3634, 3.8, 3.4, -12));
    room.add(box(0.9, 0.7, 0.5, COLORS.steel, -3.6, 0.35, -11.4), box(1.2, 0.16, 0.5, COLORS.steel, -3.6, 0.78, -11.4));
    if (lit) {
      const fire = new THREE.PointLight(0xff7a2a, 22, 9, 1.6);
      fire.position.set(3.8, 1.2, -10.2);
      room.add(fire);
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const x = i % 2 === 0 ? -6.1 : 6.1;
      const z = -7.2 - Math.floor(i / 2) * 1.55;
      for (const y of [0.4, 1.4, 2.4]) room.add(box(1.4, 0.1, 1.2, 0x6a5138, x, y, z), box(1.2, 0.1, 1, [0x7d5a5a, 0x5a6b7d, 0x7d7a5a][(i + Math.round(y)) % 3]!, x, y + 0.1, z));
      room.add(box(0.08, 2.9, 0.08, COLORS.steel, x - Math.sign(x) * 0.65, 1.45, z));
    }
    room.add(box(11, 0.03, 0.03, COLORS.bone, 0, 2.9, -8.3));
    for (const i of [0, 1, 5, 6]) room.add(box(0.7, 0.6, 0.03, [0x8c7a9c, 0x9c8a7a, 0x6b8a9c][i % 3]!, -4.2 + i * 1.4, 2.6, -8.3));
  }
}
