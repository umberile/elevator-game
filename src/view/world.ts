import * as THREE from 'three';
import type { Command, RunState } from '../sim/run.ts';
import { CAR, Car } from './car.ts';
import { ROOM, buildFloor } from './floor.ts';
import { COLORS, box, discard } from './props.ts';

const EYE = 1.62;
const WALK_SPEED = 3.6;
const REACH = 3.4;
const DOOR_SECONDS = 0.7;
const RIDE_SECONDS = 3.2;

export interface Target { command: Command; object: THREE.Object3D }

/** The first-person view. Reads the state and never changes it. */
export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
  readonly keys = new Set<string>();
  private readonly scene = new THREE.Scene();
  private readonly car = new Car();
  private readonly shaft = new THREE.Group();
  private readonly ray = new THREE.Raycaster();
  private readonly fill = new THREE.HemisphereLight(0xdfe6f0, 0x3a332a, 0.9);
  /** The smoke test turns this up so rides take less time. */
  rideSpeed = 1;
  private floor = new THREE.Group();
  private yaw = 0;
  private pitch = 0;
  private time = 0;
  private doors = 0;
  private ride: { elapsed: number; direction: number; state: RunState; swapped: boolean; done: () => void } | null = null;

  constructor(parent: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    parent.prepend(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x07080a);
    this.scene.fog = new THREE.Fog(0x07080a, 9, 26);
    this.camera.rotation.order = 'YXZ';
    for (let i = 0; i < 7; i++) {
      this.shaft.add(box(6, 0.35, 0.3, COLORS.steel, 0, i * 2.4, -2.5), box(0.5, 0.16, 0.1, 0xffd28a, -0.5, i * 2.4 + 1, -2.4, 1));
    }
    this.shaft.add(box(7, 40, 0.2, 0x1a1d22, 0, 8, -2.8));
    this.shaft.visible = false;
    this.scene.add(this.fill, this.car.group, this.shaft, this.camera);
    const resize = (): void => {
      this.renderer.setSize(innerWidth, innerHeight);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize);
    resize();
  }

  get doorsOpen(): boolean {
    return !this.ride && this.doors === 1;
  }

  get riding(): boolean {
    return this.ride !== null;
  }

  /** New run: everything in place with the doors opening. */
  reset(state: RunState): void {
    this.ride = null;
    this.shaft.visible = false;
    this.camera.position.set(0.35, EYE, 0.75);
    this.yaw = 0;
    this.pitch = -0.05;
    this.doors = 0;
    this.update(state);
  }

  /** Redraws the floor and the car after something was loaded or unloaded. */
  update(state: RunState): void {
    discard(this.floor);
    this.floor = buildFloor(state);
    this.scene.add(this.floor);
    this.car.update(state);
  }

  /** Doors close, the shaft goes by, and they open on the new floor. */
  travel(before: RunState, after: RunState, done: () => void): void {
    this.ride = { elapsed: 0, direction: Math.sign(after.carAt - before.carAt), state: after, swapped: false, done };
  }

  look(dx: number, dy: number): void {
    this.yaw -= dx * 0.0022;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * 0.0022));
  }

  lookAt(point: THREE.Vector3): void {
    const d = point.clone().sub(this.camera.position);
    this.yaw = Math.atan2(-d.x, -d.z);
    this.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  }

  get inCar(): boolean {
    return this.camera.position.z > -CAR.halfDepth;
  }

  /** What the crosshair is on, if it is close enough and can be used. */
  target(): Target | null {
    if (this.riding) return null;
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.ray.far = REACH;
    for (const hit of this.ray.intersectObjects([this.car.group, this.floor], true)) {
      if (!hit.object.visible) continue;
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        if (o.userData.command) return { command: o.userData.command as Command, object: o };
      }
      return null;
    }
    return null;
  }

  /** Finds the object for a command. Lets the smoke test aim the way a player would. */
  find(command: Command): THREE.Object3D | null {
    const wanted = JSON.stringify(command);
    let found: THREE.Object3D | null = null;
    this.scene.traverse((o) => {
      if (!found && o.userData.command && JSON.stringify(o.userData.command) === wanted) found = o;
    });
    return found;
  }

  frame(dt: number): void {
    this.time += dt;
    if (this.ride) this.rideFrame(this.ride, dt * this.rideSpeed);
    else this.doors = Math.min(1, this.doors + dt / DOOR_SECONDS);
    this.car.setDoors(this.doors);
    this.walk(dt);
    for (const child of this.floor.children) {
      if (child.userData.watches !== true) continue;
      const phase = this.time * 2 + (child.userData.sway as number);
      child.position.y = Math.abs(Math.sin(phase)) * 0.03;
      child.rotation.y = Math.atan2(this.camera.position.x - child.position.x, this.camera.position.z - child.position.z);
    }
    const shake = this.ride && this.shaft.visible ? Math.sin(this.time * 47) * 0.004 : 0;
    this.camera.rotation.set(this.pitch + shake, this.yaw, 0);
    this.car.lamp.intensity = this.ride ? 8 + Math.sin(this.time * 31) * 1.2 : 9;
    this.renderer.render(this.scene, this.camera);
  }

  private rideFrame(ride: NonNullable<World['ride']>, dt: number): void {
    ride.elapsed += dt;
    const t = ride.elapsed;
    const rideEnd = DOOR_SECONDS + RIDE_SECONDS;
    this.doors = Math.max(0, 1 - t / DOOR_SECONDS);
    if (t >= DOOR_SECONDS && !ride.swapped) {
      ride.swapped = true;
      this.update(ride.state);
      this.floor.visible = false;
      this.shaft.visible = true;
    }
    if (this.shaft.visible) {
      const progress = Math.min(1, (t - DOOR_SECONDS) / RIDE_SECONDS);
      const eased = progress * progress * (3 - 2 * progress);
      const travelled = eased * 24 * ride.direction;
      this.shaft.position.y = -7 + (((travelled % 2.4) + 2.4) % 2.4);
      // The doors stay a hand's width open so the shaft can be seen going by.
      this.doors = Math.max(this.doors, 0.3 * Math.sin(progress * Math.PI));
    }
    if (t >= rideEnd) {
      this.shaft.visible = false;
      this.floor.visible = true;
      this.doors = 0;
      this.ride = null;
      ride.done();
    }
  }

  private walk(dt: number): void {
    const down = (...names: string[]): number => (names.some((n) => this.keys.has(n)) ? 1 : 0);
    const forward = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown');
    const right = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
    if (forward === 0 && right === 0) return;
    const length = (WALK_SPEED * dt) / Math.hypot(forward, right);
    const dx = (-Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right) * length;
    const dz = (-Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right) * length;
    const p = this.camera.position;
    if (this.canStand(p.x + dx, p.z)) p.x += dx;
    if (this.canStand(p.x, p.z + dz)) p.z += dz;
  }

  private canStand(x: number, z: number): boolean {
    const r = 0.3;
    if (z > -CAR.halfDepth + r) return Math.abs(x) < CAR.halfWidth - r && z < CAR.halfDepth - r;
    if (this.riding || this.doors < 0.9) return false;
    if (z > ROOM.front - r) return x > CAR.doorLeft + r && x < CAR.doorRight - r;
    return Math.abs(x) < ROOM.halfWidth - r && z > ROOM.back + r;
  }
}
