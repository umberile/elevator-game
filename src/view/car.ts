import * as THREE from 'three';
import { FLOOR_NAMES, MAX_POWER, isMob, isMobOnArrival, travelCost, type Cargo, type RunState } from '../sim/run.ts';
import { COLORS, box, crate, discard, person, rumorOrb, sign, spear } from './props.ts';

export const CAR = { halfWidth: 1.8, halfDepth: 1.6, height: 2.7, doorLeft: -1.6, doorRight: 0.55 };
const SLOT_PLACES = [[-1.35, -0.55], [-1.35, 0.3], [-1.3, 1.15], [-0.35, 1.2]] as const;
const DOOR_WIDTH = (CAR.doorRight - CAR.doorLeft) / 2;

/** The elevator car: walls, doors, cargo slots and a button panel that is the game's main display. */
export class Car {
  readonly group = new THREE.Group();
  private readonly doors: THREE.Mesh[] = [];
  private live = new THREE.Group();
  readonly lamp = new THREE.PointLight(0xffe2b0, 9, 7, 1.5);

  constructor() {
    const { halfWidth: w, halfDepth: d, height: h, doorLeft, doorRight } = CAR;
    const g = this.group;
    g.add(box(w * 2, 0.1, d * 2, 0x3a3f47, 0, -0.05, 0), box(w * 2, 0.1, d * 2, 0x2b2f36, 0, h + 0.05, 0));
    g.add(box(0.1, h, d * 2, COLORS.steel, -w, h / 2, 0), box(0.1, h, d * 2, COLORS.steel, w, h / 2, 0), box(w * 2, h, 0.1, COLORS.steel, 0, h / 2, d));
    g.add(box(w - doorRight, h, 0.12, COLORS.steel, (w + doorRight) / 2, h / 2, -d), box(w + doorLeft, h, 0.12, COLORS.steel, (doorLeft - w) / 2, h / 2, -d));
    g.add(box(doorRight - doorLeft, 0.4, 0.12, COLORS.steel, (doorLeft + doorRight) / 2, h - 0.2, -d));
    g.add(box(0.06, 0.06, d * 1.8, COLORS.wood, w - 0.1, 1, 0), box(w * 1.9, 0.06, 0.06, COLORS.wood, 0, 1, d - 0.1));
    // The sill covers the gap between the car and the floor.
    g.add(box(w * 2, 0.08, 0.3, COLORS.amber, 0, -0.05, -d - 0.12));
    g.add(box(0.5, 0.05, 0.5, 0xffe2b0, 0, h - 0.02, 0.2, 1));
    this.lamp.position.set(0, h - 0.4, 0.3);
    g.add(this.lamp);
    for (const x of [doorLeft, doorLeft + DOOR_WIDTH]) {
      const door = box(DOOR_WIDTH, h - 0.4, 0.05, 0x7b6a45, x + DOOR_WIDTH / 2, (h - 0.4) / 2, -d + 0.02);
      door.add(box(0.12, 1.2, 0.02, 0x14171c, 0, 0.2, 0.03), box(DOOR_WIDTH - 0.1, 0.05, 0.02, 0x5b4e33, 0, -0.6, 0.03));
      door.userData.closedX = door.position.x;
      this.doors.push(door);
      g.add(door);
    }
    SLOT_PLACES.forEach(([x, z]) => g.add(box(0.62, 0.02, 0.62, 0x565044, x, 0.01, z)));
    g.add(this.live);
  }

  /** 0 closed, 1 open. The doors slide apart behind the front wall. */
  setDoors(open: number): void {
    this.doors.forEach((door, i) => {
      door.position.x = door.userData.closedX + (i === 0 ? -1 : 1) * DOOR_WIDTH * 0.96 * open;
      door.position.z = -CAR.halfDepth - 0.09 * open + 0.02;
      door.visible = open < 0.98;
    });
  }

  update(state: RunState): void {
    discard(this.live);
    this.live = new THREE.Group();
    this.group.add(this.live);
    state.cargo.forEach((item, slot) => {
      const object = cargoObject(item);
      const [x, z] = SLOT_PLACES[slot]!;
      object.position.set(x, 0.02, z);
      object.rotation.y = item.kind === 'person' ? Math.PI / 2 : 0;
      object.userData.command = { type: 'give', slot };
      this.live.add(object);
    });
    this.live.add(this.panel(state));
  }

  private panel(state: RunState): THREE.Group {
    const p = new THREE.Group();
    p.position.set((CAR.doorRight + CAR.halfWidth) / 2, 1.5, -CAR.halfDepth + 0.07);
    p.add(box(1.14, 1.7, 0.04, 0x1b1e23));
    const title = sign([{ text: `POWER ${state.power} / ${MAX_POWER}`, size: 40, color: state.power <= 3 ? '#ff5a45' : '#f2b134' }], 1, 0.2, null);
    title.position.set(0, 0.74, 0.03);
    p.add(title);
    for (let i = 0; i < MAX_POWER; i++) {
      const on = i < state.power;
      p.add(box(0.04, 0.1, 0.02, on ? (state.power <= 3 ? COLORS.red : COLORS.amber) : 0x3a3f47, -0.475 + i * 0.05, 0.6, 0.03, on ? 0.8 : 0));
    }
    state.stops.forEach((stop, to) => {
      const y = 0.36 - to * 0.31;
      const here = to === state.carAt;
      const mob = here ? isMob(stop) : isMobOnArrival(state, to);
      const afford = state.power >= travelCost(stop);
      const button = new THREE.Group();
      button.position.set(0, y, 0.03);
      button.add(box(1.04, 0.27, 0.04, here ? 0x5b4e33 : 0x343a44));
      const lampColor = stop.kind === 'bottom' ? (afford ? 0xffffff : 0x3a3f47) : stop.people === 0 ? 0x111111 : mob ? COLORS.red : stop.anger >= 3 || stop.hungry > 0 ? COLORS.amber : COLORS.leaf;
      button.add(box(0.1, 0.1, 0.05, lampColor, -0.43, 0, 0.02, 1));
      const note = here ? 'you are here' : stop.kind === 'bottom' ? (afford ? 'ready to descend' : 'needs full power')
        : stop.people === 0 ? 'silence' : mob ? 'rioting' : stop.hungry > 0 ? 'hungry' : stop.anger >= 3 ? 'restless' : 'calm';
      const label = sign([{ text: FLOOR_NAMES[stop.kind].toUpperCase(), size: 27 }, { text: `${stop.depth} - ${note}`, size: 20, color: mob ? '#ff5a45' : '#b9b4a4' }], 0.84, 0.25, null);
      label.position.set(0.07, 0, 0.025);
      button.add(label);
      button.userData.command = { type: 'travel', to };
      p.add(button);
    });
    return p;
  }
}

function cargoObject(item: Cargo): THREE.Object3D {
  if (item.kind === 'food') return crate();
  if (item.kind === 'person') return person({ clothes: 0x8b8578, thin: false, angry: false, armed: false });
  if (item.kind === 'rumor') return rumorOrb();
  const g = new THREE.Group();
  const s = spear();
  s.rotation.z = 0.1;
  g.add(s, box(0.4, 0.3, 0.4, COLORS.dark, 0, 0.15, 0));
  return g;
}
