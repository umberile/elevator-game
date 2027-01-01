// Unzips the release into a clean folder, opens index.html from disk and plays it in a real browser
// with key presses: walking up to things and using them. Usage: npm run smoke -- [screenshot folder]
// Needs Playwright with Chromium on the machine. It isn't a project dependency.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { unzipSync } from 'fflate';

const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2];
if (shots) await mkdir(shots, { recursive: true });
const folder = await mkdtemp(join(tmpdir(), 'the-shaft-'));
for (const [name, bytes] of Object.entries(unzipSync(await readFile('release/the-shaft.zip')))) {
  await mkdir(dirname(join(folder, name)), { recursive: true });
  await writeFile(join(folder, name), bytes);
}
const url = pathToFileURL(join(folder, 'index.html')).href;
const browser = await chromium.launch();

/** Opens the game and returns ways to play it. */
async function open(seed) {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${url}?seed=${seed}`);
  await page.waitForFunction(() => globalThis.shaft);
  const call = (name, ...args) => page.evaluate(([n, a]) => globalThis.shaft[n](...a), [name, args]);
  const shot = async (name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });

  async function walkTo(x, z) {
    await call('lookAt', x, 1.62, z);
    await page.keyboard.down('w');
    await page.waitForFunction(([tx, tz]) => {
      const [px, , pz] = globalThis.shaft.position();
      globalThis.shaft.lookAt(tx, 1.62, tz);
      return Math.hypot(px - tx, pz - tz) < 0.25;
    }, [x, z], { timeout: 15000, polling: 'raf' });
    await page.keyboard.up('w');
  }
  const inCar = async () => (await call('position'))[2] > -1.6;
  const enterCar = async () => {
    if (await inCar()) return;
    await walkTo(-0.5, -2.4);
    await walkTo(-0.3, 0.1);
  };
  const leaveCar = async () => {
    if (!(await inCar())) return;
    await walkTo(-0.5, -0.9);
    await walkTo(-0.5, -2.6);
  };
  const SPOTS = { food: [2.6, -2.5], weapon: [-3.6, -2.9], person: [-0.4, -4.4], rumor: [-1.3, -2.8] };

  /** Walks up to the thing, looks at it, checks the prompt and presses E. */
  async function use(command) {
    if (command.type === 'take') {
      await leaveCar();
      await walkTo(...SPOTS[command.what]);
    } else {
      await enterCar();
    }
    const before = (await call('history')).length;
    assert.ok(await call('aim', command), `nothing to aim at for ${JSON.stringify(command)}`);
    await page.waitForFunction(() => globalThis.shaft.prompt().startsWith('[E]'), null, { timeout: 5000 })
      .catch(async () => {
        await shot(`failed-${seed}`);
        throw new Error(`no usable prompt for ${JSON.stringify(command)}: "${await call('prompt')}"`);
      });
    await page.keyboard.press('e');
    const done = await call('history');
    assert.equal(done.length, before + 1, `pressing E did nothing for ${JSON.stringify(command)}`);
    assert.equal(done.at(-1).type, command.type);
    if (command.type === 'travel') {
      await page.waitForFunction(() => !globalThis.shaft.riding(), null, { timeout: 30000 });
      await page.waitForFunction(() => globalThis.shaft.doorsOpen());
    }
  }
  /** Steps out and looks across the room. */
  const look = async ([x, z]) => {
    await leaveCar();
    await call('lookAt', x, 1.2, z);
    await page.waitForTimeout(100);
  };
  return { page, errors, call, shot, use, look };
}

async function winningRun() {
  const g = await open(42);
  await g.shot('win-0-title');
  await g.page.mouse.click(400, 225);
  await g.page.waitForTimeout(900);
  await g.shot('win-1-start');
  const [yaw, pitch] = await g.call('facing');
  await g.page.mouse.move(500, 265, { steps: 4 });
  await g.page.waitForTimeout(150);
  const [yaw2, pitch2] = await g.call('facing');
  assert.ok(yaw2 < yaw && pitch2 < pitch, 'moving the mouse right and down looks right and down');
  // The losing run keeps rides at their real speed.
  await g.call('rideSpeed', 4);
  const commands = JSON.parse(await readFile('test/fixtures/win-seed-42.json', 'utf8'));
  let stops = 0;
  for (const command of commands) {
    await g.use(command);
    if (command.type === 'travel') await g.shot(`win-stop-${++stops}`);
  }
  assert.equal((await g.call('state')).ending, 'bottom');
  await g.page.waitForSelector('#end:not([hidden])');
  await g.shot('win-ending');
  await g.page.keyboard.press('r');
  const again = await g.call('state');
  assert.deepEqual([again.turn, again.seed], [0, 42]);
  assert.deepEqual(g.errors, [], 'no browser errors');
  return 'won seed 42 through real input, then restarted';
}

async function neglectRun() {
  const g = await open(0);
  await g.page.mouse.click(400, 225);
  await g.page.waitForTimeout(900);
  await g.use({ type: 'take', what: 'rumor' });
  await g.shot('lose-rumor');
  // Go back and forth with nothing to give until the first floor has had enough.
  for (let stop = 1; stop <= 6; stop++) {
    await g.use({ type: 'travel', to: stop % 2 });
    if (stop === 1 || stop === 4) {
      await g.look(stop === 1 ? [0, -12] : [-5, -9]);
      await g.shot(`lose-room-${stop}`);
    }
  }
  await g.call('lookAt', -0.5, 1.4, -5);
  await g.page.waitForTimeout(100);
  await g.shot('lose-mob');
  assert.equal((await g.call('state')).ending, 'mob');
  await g.page.waitForSelector('#end:not([hidden])');
  await g.shot('lose-ending');
  assert.deepEqual(g.errors, [], 'no browser errors');
  return 'brought nobody food and lost the car to a mob';
}

try {
  // The two runs don't depend on each other, so they play at the same time.
  const results = await Promise.allSettled([winningRun(), neglectRun()]);
  for (const r of results) console.log(r.status === 'fulfilled' ? `ok: ${r.value}` : `FAILED: ${r.reason.message}`);
  if (results.some((r) => r.status === 'rejected')) process.exitCode = 1;
} finally {
  await browser.close();
  await rm(folder, { recursive: true, force: true });
}
