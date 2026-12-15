import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';

// Playwright is optional, as for run_game_qa. No browser is needed by the MCP unit tests.
const { chromium } = createRequire(import.meta.url)('playwright');
const review = new URL('../../skills/game-thumbnail/references/review.html', import.meta.url);

test('offline review compares mobile crops and exports only the current review', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, acceptDownloads: true });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(review.href);
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#224488';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#ffee99';
    ctx.fillRect(680, 270, 180, 180);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  const old = { name: 'old.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(data, 'base64') };
  const candidate = page.locator('#candidate');
  const position = page.locator('#position');
  const style = (id) => page.locator(id).evaluate((img) => getComputedStyle(img).objectPosition);
  await page.locator('#reference').setInputFiles(old);
  await candidate.setInputFiles({ ...old, name: 'thumb-fv1-x62-012345abcd.jpg' });
  await page.locator('main').waitFor();
  assert.equal(await position.inputValue(), '62');
  assert.equal(await style('#phone'), '62% 50%');
  assert.equal(await style('#center'), '50% 50%');
  assert.equal(await page.locator('#source').isVisible(), true);
  for (const width of [1200, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    for (const [id, w, h] of [['#card', 160, 90], ['#tile', 64, 56]]) {
      const box = await page.locator(id).boundingBox();
      assert.deepEqual([box.width, box.height], [w, h]);
    }
  }
  await position.fill('57');
  assert.equal(await style('#tile'), '57% 50%');
  await page.locator('select').first().selectOption('Pass');
  await page.locator('textarea').fill('Keep framing');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('button').click(),
  ]);
  const report = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(report.source, old.name);
  assert.equal(report.position, 57);
  assert.equal(report.checks['Game fidelity'], 'Pass');
  assert.equal(report.notes, 'Keep framing');
  assert.ok(!JSON.stringify(report).includes(data));

  await candidate.setInputFiles({ ...old, name: 'thumb-si1-x37-012345abcd.jpg' });
  await page.locator('main').waitFor();
  assert.equal(await style('#phone'), '37% 50%');

  await candidate.setInputFiles(old);
  await page.locator('main').waitFor();
  assert.equal(await page.locator('select').first().inputValue(), 'Unchecked');
  assert.equal(await page.locator('textarea').inputValue(), '');
  assert.equal(await position.inputValue(), '50');
  await candidate.setInputFiles({ ...old, name: 'broken.jpg', buffer: Buffer.from('bad') });
  await page.getByText('Could not read').waitFor();
  assert.equal(await page.locator('main').isVisible(), false);
  assert.deepEqual(errors, []);
});
