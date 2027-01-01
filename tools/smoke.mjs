// Unzips the release into a clean folder, opens index.html from disk and plays it in a real browser.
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
const folder = await mkdtemp(join(tmpdir(), 'the-shaft-'));
for (const [name, bytes] of Object.entries(unzipSync(await readFile('release/the-shaft.zip')))) {
  await mkdir(dirname(join(folder, name)), { recursive: true });
  await writeFile(join(folder, name), bytes);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const state = () => page.evaluate(() => globalThis.shaft.state());
  const shot = async (name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });

  await page.goto(`${pathToFileURL(join(folder, 'index.html'))}?seed=42`);
  await page.waitForFunction(() => globalThis.shaft);
  const first = await state();
  assert.equal(first.seed, 42);
  await page.waitForTimeout(300);
  await shot('1-start');

  await page.keyboard.press('ArrowDown');
  assert.equal((await state()).carAt, 1, 'Down arrow moves one stop');
  await page.mouse.click(200, 470);
  assert.equal((await state()).carAt, 2, 'clicking a floor travels there');
  await page.keyboard.press('ArrowUp');
  assert.equal((await state()).carAt, 1, 'Up arrow goes back up');
  await page.waitForTimeout(1500);
  await shot('2-back-up');

  await page.mouse.click(200, 620);
  assert.equal((await state()).ending, 'bottom');
  await page.waitForTimeout(1500);
  await shot('3-bottom');

  await page.keyboard.press('r');
  assert.deepEqual(await state(), first, 'R restarts the same shaft');
  while ((await state()).ending === null) {
    await page.keyboard.press((await state()).carAt === 0 ? 'ArrowDown' : 'ArrowUp');
  }
  assert.equal((await state()).ending, 'no-power');
  await page.waitForTimeout(300);
  await shot('4-no-power');
  assert.deepEqual(errors, [], 'no browser errors');
  console.log('Smoke test passed: unzipped build opened from disk and played to both endings.');
} finally {
  await browser.close();
  await rm(folder, { recursive: true, force: true });
}
