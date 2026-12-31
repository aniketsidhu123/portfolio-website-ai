// Run against the local site with Chrome and Playwright available.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5000/';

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
    await checkPortrait(browser, false);
    await checkPortrait(browser, true);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
