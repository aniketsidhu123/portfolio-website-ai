// Run against a local server with Playwright and Chrome available.
// Send continuous finger motion, with a brief pause before lifting to limit fling.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5000/';

async function swipe(client, page, direction) {
  const send = (type, y) => client.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: y === undefined ? [] : [{ x: 195, y }],
  });
  const start = direction > 0 ? 566 : 278;
  await send('touchStart', start);
  for (let i = 1; i <= 8; i++) await send('touchMove', start - direction * i * 36);
  await page.waitForTimeout(90);
  await send('touchEnd');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

function readState() {
  function targets(selector) {
    return [...document.querySelectorAll(selector)].filter((button) => {
      if (button.disabled || button.closest('[inert]')) return false;
      const { x, y, width, height } = button.getBoundingClientRect();
      if (!button.contains(document.elementFromPoint(x + width / 2, y + height / 2))) return false;
      for (let el = button; el; el = el.parentElement)
        if (Number(getComputedStyle(el).opacity) < 0.6) return false;
      return true;
    });
  }
  return {
    position: scrollY,
    end: document.documentElement.scrollHeight - innerHeight,
    interrupted: !!location.hash || !!document.querySelector('html.opening, dialog[open]'),
    overflow: document.documentElement.scrollWidth > innerWidth + 1 || scrollX !== 0,
    samples: window.swipePositions.splice(0),
    projects: targets('.frame [data-project]').map((el) => el.dataset.project),
    cards: targets('.cards [data-project]').map((el) => el.dataset.project),
    fields: targets('#detail-contact-form :is(input, textarea, button)').map((el) => el.name || el.type),
    footer: targets('footer a[href="#home"]').length > 0,
  };
}

async function checkRoute(browser, reducedMotion) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion,
  });
  const client = await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.frame:nth-child(8)', { state: 'attached', timeout: 5000 });
  const pinned = await page.evaluate(() => {
    window.swipePositions = [];
    addEventListener('scroll', () => window.swipePositions.push(scrollY), { passive: true });
    return getComputedStyle(document.querySelector('.work-stage')).position === 'sticky';
  });
  assert.equal(pinned, reducedMotion === 'no-preference', 'Unexpected mobile gallery layout');
  for (const direction of [1, -1]) {
    const projects = new Set(), cards = new Set(), fields = new Set();
    let state = await page.evaluate(readState);
    let footer = state.footer;
    const budget = Math.ceil(state.end / 220) + 4;
    for (let i = 0; i < budget; i++) {
      const before = state.position;
      await swipe(client, page, direction);
      state = await page.evaluate(readState);
      assert.ok(!state.interrupted && !state.overflow, 'Swipe triggered a link, overflow or overlay');
      const distance = (state.position - before) * direction;
      assert.ok(distance > 0, 'Swipe did not move scroll position at ' + before);
      if (distance > 100) assert.ok(state.samples.length > 1, 'Jump instead of scrolling at ' + before);
      if (direction < 0) state.projects.reverse();
      state.projects.forEach((id) => projects.add(id));
      state.cards.forEach((id) => cards.add(id));
      state.fields.forEach((id) => fields.add(id));
      footer ||= state.footer;
      if ((direction > 0 ? state.end - state.position : state.position) <= 2) break;
    }
    assert.ok((direction > 0 ? state.end - state.position : state.position) <= 2, 'Page edge unreachable');
    const order = ['teach', 'palm', 'flow', 'risk', 'exo', 'trace', 'sat', 'code'];
    assert.deepEqual([...projects], direction > 0 ? order : order.reverse());
    assert.equal(cards.size, 4, 'Missed an expertise card');
    assert.deepEqual(fields, new Set(['name', 'email', 'message', 'submit']));
    assert.ok(footer, 'Missed the footer');
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Touch navigation passed in both directions with reduced motion set to', reducedMotion);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    await checkRoute(browser, 'no-preference');
    await checkRoute(browser, 'reduce');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
