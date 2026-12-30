// Run against a local server with Playwright and Chrome available.
// Actual wheel input catches viewport clipping that scrollTo() cannot detect.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5000/';

async function checkRoute(browser, reducedMotion) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 790 }, reducedMotion });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#frames .frame:nth-child(8)', { state: 'attached', timeout: 5000 });
  await page.mouse.move(682, 380);
  for (const direction of [1, -1]) {
    const projects = new Set();
    const cards = new Set();
    let formSeen = false;
    let reachedEnd = false;
    const budget = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight / 120) + 10);
    for (let i = 0; i < budget; i++) {
      const before = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, direction * 160);
      await page.waitForFunction(
        ([y, d]) => (scrollY - y) * d > 0 ||
          (d > 0 ? document.documentElement.scrollHeight - innerHeight - scrollY : scrollY) <= 2,
        [before, direction],
        { timeout: 2000 }
      );
      await page.waitForTimeout(70);
      const state = await page.evaluate(() => {
        function visible(selector) {
          return Array.from(document.querySelectorAll(selector)).filter((el) => {
            const rect = el.getBoundingClientRect();
            const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
            return el.contains(hit);
          });
        }
        return {
          y: scrollY,
          end: document.documentElement.scrollHeight - innerHeight,
          projects: visible('.frame [data-project]').map((el) => el.dataset.project),
          cards: visible('.cards [data-project]').map((el) => el.dataset.project),
          form: visible('#detail-contact-form textarea').length > 0,
          interrupted: !!location.hash || !!document.querySelector('dialog[open], html.opening'),
        };
      });
      assert.equal(state.interrupted, false);
      state.projects.forEach((id) => projects.add(id));
      state.cards.forEach((id) => cards.add(id));
      formSeen ||= state.form;
      if ((direction > 0 ? state.end - state.y : state.y) <= 2) {
        reachedEnd = true;
        break;
      }
    }
    assert.ok(reachedEnd, 'Wheel navigation did not reach the page boundary');
    assert.equal(projects.size, 8, 'Missed a project');
    assert.equal(cards.size, 4, 'Missed an expertise card');
    assert.ok(formSeen, 'Contact form was unreachable');
    await page.waitForTimeout(400);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Wheel navigation passed in both directions with reduced motion set to', reducedMotion);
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
