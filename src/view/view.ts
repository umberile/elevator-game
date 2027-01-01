import { Application, Container, Graphics, Text } from 'pixi.js';
import { START_POWER, type RunState } from '../sim/run.ts';

const WIDTH = 1280;
const HEIGHT = 720;
const SHAFT_X = 560;
const SHAFT_WIDTH = 160;
const ROW_TOP = 110;
const ROW_HEIGHT = 140;
const ROW_GAP = 8;
const CAR_SPEED = 260; // pixels per second

const INK = 0xe8e2d0;
const DIM = 0x8a8f98;
const ROCK = 0x14171c;
const ROOM = 0x2b313a;
const AMBER = 0xf2b134;
const RED = 0xd9503f;

const label = (size: number, fill: number): Text =>
  new Text({ text: '', style: { fontFamily: 'monospace', fontSize: size, fill } });

const rowY = (index: number): number => ROW_TOP + index * (ROW_HEIGHT + ROW_GAP);

/** Draws a RunState. It reads the simulation and never changes it. */
export class View {
  private readonly app: Application;
  private readonly onPickStop: (index: number) => void;
  private readonly stage = new Container();
  private readonly floors = new Container();
  private readonly car = new Graphics();
  private readonly powerBar = new Graphics();
  private readonly powerText = label(20, INK);
  private readonly seedText = label(16, DIM);
  private readonly message = label(22, AMBER);
  private carTargetY = rowY(0);

  constructor(app: Application, onPickStop: (index: number) => void) {
    this.app = app;
    this.onPickStop = onPickStop;
    app.stage.addChild(this.stage);
    this.car.rect(0, 0, SHAFT_WIDTH - 24, ROW_HEIGHT - 24).fill(AMBER);
    this.car.x = SHAFT_X + 12;
    this.powerText.position.set(40, 28);
    this.powerBar.position.set(230, 30);
    this.seedText.position.set(1000, 30);
    this.message.position.set(40, 66);
    this.stage.addChild(this.floors, this.car, this.powerBar, this.powerText, this.seedText, this.message);

    app.ticker.add((ticker) => {
      const gap = this.carTargetY - this.car.y;
      const reach = (CAR_SPEED * ticker.deltaMS) / 1000;
      this.car.y = Math.abs(gap) <= reach ? this.carTargetY : this.car.y + Math.sign(gap) * reach;
    });
    this.fit();
    app.renderer.on('resize', () => this.fit());
  }

  /** Call when a new run starts: redraws the floors and puts the car in place without animating. */
  reset(state: RunState): void {
    for (const child of this.floors.removeChildren()) child.destroy({ children: true });
    const shaft = new Graphics().rect(SHAFT_X, 0, SHAFT_WIDTH, HEIGHT).fill(ROCK);
    this.floors.addChild(shaft);
    state.stops.forEach((stop, index) => {
      const row = new Container();
      row.y = rowY(index);
      const box = new Graphics()
        .rect(40, 0, SHAFT_X - 40, ROW_HEIGHT)
        .rect(SHAFT_X + SHAFT_WIDTH, 0, WIDTH - SHAFT_X - SHAFT_WIDTH - 40, ROW_HEIGHT)
        .fill(ROOM);
      const name = label(22, INK);
      name.text = stop.kind === 'bottom' ? `THE BOTTOM  ${stop.depth}` : `FLOOR ${stop.depth}`;
      name.position.set(60, 16);
      row.addChild(box, name);
      row.eventMode = 'static';
      row.cursor = 'pointer';
      row.on('pointertap', () => this.onPickStop(index));
      this.floors.addChild(row);
    });
    this.update(state);
    this.car.y = this.carTargetY;
  }

  update(state: RunState): void {
    this.carTargetY = rowY(state.carAt) + 12;
    this.powerText.text = `POWER ${state.power}/${START_POWER}`;
    this.powerBar.clear().rect(0, 0, 300, 18).fill(ROOM);
    if (state.power > 0) {
      this.powerBar.rect(0, 0, (300 * state.power) / START_POWER, 18).fill(state.power <= 3 ? RED : AMBER);
    }
    this.seedText.text = `seed ${state.seed}`;
    this.message.text =
      state.ending === 'bottom'
        ? 'You reached the bottom. R: same shaft   N: new shaft'
        : state.ending === 'no-power'
          ? 'The power is gone. The car stops here. R: same shaft   N: new shaft'
          : 'Up / Down or click a floor to travel. Every stop costs power.';
  }

  private fit(): void {
    const { width, height } = this.app.screen;
    const scale = Math.min(width / WIDTH, height / HEIGHT);
    this.stage.scale.set(scale);
    this.stage.position.set((width - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2);
  }
}
