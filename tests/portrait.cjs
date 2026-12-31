// Run against the local site with Chrome and Playwright available.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5000/';

// The reference was captured at 30 fps. Compare against a few legible
// pointer positions in the unrotated 240 × 240 portrait, allowing a display
// frame for Playwright's clock. Also check the shape actually moves.
async function checkRecordedPass(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 828 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.addInitScript(() => sessionStorage.setItem('seen-eyes', '1'));
  await page.goto(url);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.querySelector('#headshot').decode();
    document.querySelector('.portrait').click();
  });
  const checkpoints = new Map([
    [112, [-60, 32]], [124, [96, 148]], [127, [119, 152]],
    [147, [113, 86]], [148, [110, 122]], [151, [96, 198]],
    [153, [96, 228]], [162, [-18, 194]], [175, [-149, 110]],
  ]);
  let elapsed = 0;
  const frames = [];
  for (let index = 108; index <= 196; index++) {
    const ms = Math.round((index - 108) * 1000 / 30) + 8;
    await page.clock.runFor(ms - elapsed);
    elapsed = ms;
    const state = await page.evaluate(() => {
      const card = document.querySelector('.portrait');
      const layer = card.querySelector('canvas');
      const cursor = document.querySelector('.portrait-cursor');
      const matrix = new DOMMatrix(getComputedStyle(cursor).transform);
      const scale = 240 / card.clientWidth;
      const region = (x, y) => {
        if (layer.hidden) return 0;
        const data = layer.getContext('2d').getImageData(
          x * layer.width / 240 - 8, y * layer.height / 240 - 8, 16, 16
        ).data;
        let count = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i] === 203 && data[i + 1] === 203 && data[i + 2] === 203 && data[i + 3] === 255) count++;
        return count / 256;
      };
      return {
        x: 120 + matrix.e * scale, y: 120 + matrix.f * scale,
        cross: !cursor.hidden && cursor.classList.contains('cross'),
        hidden: layer.hidden, idle: layer.hidden && cursor.hidden,
        face: region(110, 144), hair: region(148, 69), collar: region(103, 197),
        title: card.querySelector('.outline').getBoundingClientRect().top,
      };
    });
    frames[index] = state;
    if (checkpoints.has(index)) {
      const [x, y] = checkpoints.get(index);
      assert(Math.hypot(x - state.x, y - state.y) <= 10, 'Cursor position at frame ' + index);
    }
    assert.equal(state.title, frames[108].title, 'The lettering must stay fixed');
    if (index <= 117) assert(state.hidden, 'Distortion began before entry');
    if (index >= 119 && index <= 161) assert(state.cross, 'Crosshair missing at ' + index);
    if (index >= 163) assert(!state.cross, 'Crosshair lingered outside the photo');
  }
  assert(frames[129].face > 0.8 && frames[129].hair < 0.1, 'First pass across the face');
  assert(frames[144].hair > 0.8 && frames[144].face < 0.1, 'Turn over the hair');
  assert(frames[154].collar > 0.8, 'Downstroke to the jacket');
  assert(!frames[166].hidden && frames[192].idle, 'The wake should settle after exit');
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Recorded portrait pass checked at all 89 frames');
}

async function checkPortrait(browser, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 790 },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: 'no-preference',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  const card = page.locator('.portrait');
  const canvas = card.locator('canvas');
  const cursor = page.locator('.portrait-cursor');
  await page.waitForSelector('html:not(.opening)', { timeout: 9000 });
  await page.waitForSelector('.portrait-cursor.cross:visible', { timeout: 3000 });
  await canvas.waitFor({ state: 'visible', timeout: 2000 });
  const box = await card.boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  if (mobile) {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.move(x, y);
  }
  assert(await cursor.isHidden(), 'Live input should take over the recording');
  if (!mobile) await page.mouse.move(16, 24);
  await canvas.waitFor({ state: 'hidden', timeout: 2500 });
  assert.equal(await page.evaluate(() => scrollY), 0);

  // Confirm the portrait pixels actually move and that the impulse follows input.
  const openingAt = (u, v) => canvas.evaluate((element, [a, b]) => {
    const { width, height } = element;
    const pixels = element.getContext('2d').getImageData(a * width - 10, b * height - 10, 20, 20).data;
    let empty = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] === pixels[0] && pixels[i + 1] === pixels[1] && pixels[i + 2] === pixels[2]) empty++;
    return empty / 400;
  }, [u, v]);
  if (mobile) {
    await page.touchscreen.tap(x, y);
    await canvas.waitFor({ state: 'visible', timeout: 1200 });
  } else {
    await page.mouse.move(x, y);
    await page.waitForTimeout(300);
    assert(await openingAt(0.5, 0.5) > 0.9);
    await page.mouse.move(x, y - box.height * 0.23, { steps: 12 });
    await page.waitForTimeout(300);
    assert(await openingAt(0.5, 0.25) > 0.9);
    assert(await openingAt(0.5, 0.5) < 0.5);
    await page.waitForTimeout(1250);
    await page.mouse.move(20, 18);
    assert(await canvas.isVisible(), 'A stationary hover should still leave a wake');
  }
  await canvas.waitFor({ state: 'hidden', timeout: 2200 });
  await card.focus();
  await page.keyboard.press('Enter');
  await cursor.waitFor({ state: 'visible', timeout: 1000 });
  await canvas.waitFor({ state: 'visible', timeout: 1200 });
  await cursor.waitFor({ state: 'hidden', timeout: 3000 });
  await canvas.waitFor({ state: 'hidden', timeout: 2000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (mobile) await page.touchscreen.tap(x, y);
  else await page.mouse.move(x, y);
  await page.waitForTimeout(300);
  assert(await canvas.isHidden() && await cursor.isHidden());
  assert.deepEqual(errors, []);
  console.log('Portrait playback, takeover, return and reduced motion passed on', mobile ? 'touch' : 'desktop');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-webgl'] });
  try {
    await checkRecordedPass(browser);
    await checkPortrait(browser, false);
    await checkPortrait(browser, true);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
