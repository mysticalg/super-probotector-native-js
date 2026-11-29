// Optional offline browser validation. Runtime game has no npm dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createRequire } = require('node:module');
const { parseArgs } = require('node:util');
const { values } = parseArgs({ options: {
  modules: { type: 'string' }, captures: { type: 'string' }, output: { type: 'string' }
}});
if (!values.modules || !values.captures || !values.output) {
  throw new Error('Required: --modules npm-install-directory --captures capture-directory --output report-directory');
}
const dependency = createRequire(path.resolve(values.modules, 'package.json'));
const { chromium } = dependency('playwright');
const { PNG } = dependency('pngjs');
const root = path.resolve(__dirname, '../web');
const output = path.resolve(values.output);
fs.mkdirSync(output, { recursive: true });
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const resolved = file === root ? path.join(root, 'index.html') : file;
  if (!resolved.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(resolved, (error, data) => {
    if (error) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' })[path.extname(resolved)] || 'application/octet-stream');
    res.end(data);
  });
});
async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 1050 } });
    const press = key => page.keyboard.press(key, { delay: 40 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => errors.push(request.url()));
    page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    await page.goto(url + '/?preview=stage3-scroll');
    await page.waitForFunction(() => stage3Data && Object.values(images).every(i => i.naturalWidth));
    const report = { checks: [] };
    const checks = JSON.parse(fs.readFileSync(path.join(root, 'assets/stage3-scroll.json'))).checks;
    for (let i = 0; i < checks.length; i++) {
      if (i) await page.getByRole('button', { name: 'Next capture' }).click();
      await page.waitForFunction(index => JSON.parse(render_game_to_text()).stage3Preview.sample === index, i);
      // Wait for a paint after the control changes the selected capture.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const png = await page.evaluate(() => canvas.toDataURL('image/png').split(',')[1]);
      const actual = PNG.sync.read(Buffer.from(png, 'base64'));
      const expected = PNG.sync.read(fs.readFileSync(path.join(values.captures, checks[i].capture, 'background.png')));
      let mismatchedPixels = 0;
      for (let offset = 24 * 256 * 4; offset < actual.data.length; offset += 4) {
        if (!actual.data.subarray(offset, offset + 4).equals(expected.data.subarray(offset, offset + 4))) mismatchedPixels++;
      }
      assert.equal(mismatchedPixels, 0, `Browser sample ${i} differs from PPU reference`);
      report.checks.push({ capture: checks[i].capture, comparedPixels: 51200, mismatchedPixels });
    }
    assert.equal(await page.getByRole('button', { name: 'Next capture' }).isDisabled(), true);
    await page.screenshot({ path: path.join(output, 'stage3-scroll-preview.png'), fullPage: true });
    await press('Home');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).stage3Preview.sample === 0);
    assert.equal(await page.getByRole('button', { name: 'Previous capture' }).isDisabled(), true);
    await press('ArrowRight');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).stage3Preview.sample === 1);
    await press('End');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).stage3Preview.sample === 5);
    report.controls = 'Previous/next, keyboard arrows, Home/End, boundary button states passed';

    await page.goto(url + '/?preview=stage3-entry');
    await page.waitForFunction(() => images['stage3-entry'].naturalWidth);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    const entryPng = await page.evaluate(() => canvas.toDataURL('image/png').split(',')[1]);
    assert.deepEqual(PNG.sync.read(Buffer.from(entryPng, 'base64')).data,
      PNG.sync.read(fs.readFileSync(path.join(root, 'assets/stage3-entry.png'))).data);
    report.entryPreview = 'Original static entry route remains pixel-identical';

    await page.goto(url);
    await page.waitForFunction(() => Object.values(images).every(i => i.naturalWidth));
    assert.equal(await page.locator('#stage3-research').isVisible(), false);
    await press('Enter');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).mode === 'play');
    await page.keyboard.down('ArrowRight'); await page.keyboard.down('z');
    await page.evaluate(() => advanceTime(200));
    await page.keyboard.up('z'); await page.keyboard.up('ArrowRight');
    const stage1 = await page.evaluate(() => JSON.parse(render_game_to_text()));
    assert.ok(stage1.player.x > 56 && stage1.projectiles.length > 0);
    await press('Escape');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).mode === 'pause');
    await press('Enter');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).mode === 'play');
    report.stage1Smoke = 'Title/start, move, fire, pause/resume passed';

    await page.goto(url + '/?preview=stage2-select');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).mode === 'stage2-select');
    await press('Enter');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).mode === 'stage2');
    report.stage2Smoke = 'Selector and overhead entry passed';
    assert.deepEqual(errors, []);
    report.browserErrors = errors;
    fs.writeFileSync(path.join(output, 'browser-checks.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report, null, 2));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
