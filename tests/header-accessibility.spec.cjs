const { test, expect } = require('./keyboard-fixture.cjs');
const fs = require('node:fs');
const path = require('node:path');

const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const assets = Object.fromEntries(
  [...manifest.matchAll(/'([^']+)' => '([^']+)'/g)].map(([, key, name]) => [key, name]),
);
const trigger = '.pagenest-header-search > summary';
const input = '.pagenest-header-search input[name=s]';
const menu = '.pagenest-menu-toggle';
const branch = '#pagenest-nav > details > summary';
const nested = '#pagenest-nav details details > summary';
const links = ['首页', '文章', '专题', '读书笔记', '技术实践', '随笔', '相册', '归档', '关于']
  .map((name, i) =>
    i === 2
      ? `<details class="pagenest-dropdown"><summary>专题</summary>
          <div class="pagenest-dropdown-links"><details class="pagenest-dropdown">
            <summary>从零开始学习数据结构与算法</summary>
            <div class="pagenest-dropdown-links"><a href="/first">从数组开始</a>
            <a href="/next">理解链表</a></div>
          </details><a href="/other">阅读与思考</a></div>
        </details>`
      : `<a href="/item-${i}">${name}</a>`,
  )
  .join('');

// Double text sizes only, leaving the production layout and hit areas untouched.
const large = `<style>
.pagenest-site .pagenest-skip {font-size:32px}
.pagenest-site #pagenest-nav {font-size:28px}
.pagenest-site #pagenest-nav .pagenest-dropdown-links > a {font-size:26px}
.pagenest-site .pagenest-header-search .pagenest-search :is(label,button,input,summary,select){font-size:28px}
</style>`;

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(baseURL).origin
      ? route.continue()
      : route.abort(),
  );
});

async function visit(page, { double = false, en = false, custom = false } = {}) {
  const url = en ? '/home-english.html' : '/page-archives.html';
  await page.route('**' + url, async (route) => {
    const response = await route.fetch();
    // Use the production header CSS, but no article-only header script on public pages.
    const body = (await response.text())
      .replace(
        /(<nav id="pagenest-nav"[^>]*>)[\s\S]*?(<a class="pagenest-account )/,
        '$1' + links + '$2',
      )
      .replace(
        '<body class="pagenest-site">',
        '<body class="pagenest-site page pagenest-context-topic">',
      )
      .replace('class="pagenest-menu-toggle"', custom ? 'hidden' : 'class="pagenest-menu-toggle"')
      .replace(
        '</head>',
        `<link rel="stylesheet" href="/assets/${assets.header_reading_css}">${double ? large : ''}</head>`,
      );
    await route.fulfill({ response, body });
  });
  await page.goto(url);
  await expect(page.locator('script[src*="/header-reading-"]')).toHaveCount(0);
  await expect(page.locator('script[src*="/navigation-"]')).toHaveCount(1);
}

async function hit(link) {
  return link.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return el.contains(
      document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2),
    );
  });
}

for (const width of [1440, 390, 320]) {
  test(`reverse tab clears the sticky header without disturbing later links at ${width}px`, async ({
    page,
    fullTab,
  }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : width === 390 ? 844 : 568 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // A child theme can omit the phone toggle without disabling keyboard focus protection.
    await visit(page, { custom: width === 1440 });
    const rows = page.locator('.pagenest-archive-month li > a');
    const previous = rows.nth(1);
    await rows.nth(2).focus();
    // Keep a link within the viewport but under the sticky header. Native Tab may not scroll.
    await previous.evaluate((el) => {
      document.body.style.paddingBottom = '110vh';
      scrollBy(0, el.getBoundingClientRect().top - 6);
    });
    expect(await hit(previous)).toBe(false);
    const start = await page.evaluate(() => scrollY);
    await page.keyboard.press('Shift+' + fullTab);
    await expect(previous).toBeFocused();
    await expect.poll(() => hit(previous)).toBe(true);
    const top = await page
      .locator('.pagenest-header')
      .evaluate((el) => el.getBoundingClientRect().bottom);
    expect((await previous.boundingBox()).y).toBeGreaterThanOrEqual(top);
    const y = await page.evaluate(() => scrollY);
    expect(start - y).toBeLessThanOrEqual(top + 12);
    await page.keyboard.press(fullTab);
    await expect(rows.nth(2)).toBeFocused();
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    expect(await page.evaluate(() => scrollY)).toBe(y);
  });
}

test('skip and search leave room below wrapped navigation on short screens', async ({
  page,
  fullTab,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await visit(page, { double: true });
  await page.keyboard.press(fullTab);
  await expect(page.locator('.pagenest-skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#pagenest-main')).toBeFocused();
  const bar = page.locator('.pagenest-header');
  const bottom = await bar.evaluate((el) => el.getBoundingClientRect().bottom);
  expect((await page.locator('#pagenest-main').boundingBox()).y).toBeGreaterThanOrEqual(bottom - 1);
  await page.locator(trigger).press('Enter');
  await expect(page.locator(input)).toBeFocused();
  await expect(page.locator('.pagenest-search-popover')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(page.locator(trigger)).toBeFocused();
});

test.describe('Reflow at twice the desktop scale', () => {
  test.use({
    viewport: { width: 720, height: 450 },
    deviceScaleFactor: 2,
  });
  test('escape returns through the menu without a jump', async ({ page, fullTab }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit(page);
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    );
    await page.locator(menu).press('Enter');
    await page.locator(branch).press('Enter');
    await page.locator(nested).press('Enter');
    await page.keyboard.press(fullTab);
    await expect(page.locator('a[href="/first"]')).toBeFocused();
    for (const selector of [nested, branch, menu]) {
      await page.keyboard.press('Escape');
      await expect(page.locator(selector)).toBeFocused();
      expect(await hit(page.locator(selector))).toBe(true);
    }
    await expect(page.locator('.pagenest-header')).toHaveCSS('transition-duration', '0s');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

async function checkFilters(page, fontSize) {
  const panel = page.locator('.pagenest-search-popover');
  const kind = panel.locator('select[name="pn_kind"]');
  const more = panel.locator('.pagenest-search-advanced > summary');
  // Native selects can truncate without increasing scrollWidth. Allow for the native arrow.
  const available = await kind.evaluate((el) => {
    const style = getComputedStyle(el);
    const context = document.createElement('canvas').getContext('2d');
    context.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    const text = context.measureText(el.selectedOptions[0].text).width;
    return el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - text;
  });
  expect(available).toBeGreaterThanOrEqual(20);
  await expect(kind).toHaveCSS('font-size', fontSize + 'px');
  const label = panel.locator('.pagenest-search-field label').first();
  expect((await label.boundingBox()).height).toBeLessThanOrEqual(1.6 * fontSize);
  for (const control of [kind, more, panel.locator('button[type=submit]')]) {
    expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  if (fontSize === 14) {
    expect((await more.boundingBox()).y).toBeCloseTo((await kind.boundingBox()).y, 0);
  }
  await more.tap();
  const sort = panel.locator('select[name="pn_sort"]');
  await sort.scrollIntoViewIfNeeded();
  expect(await hit(sort)).toBe(true);
  await sort.selectOption('modified');
  await expect(sort).toHaveValue('modified');
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await more.tap();
  await expect(sort).toBeHidden();
}

test.describe('Double-size Chinese search labels', () => {
  test.use({ isMobile: true, hasTouch: true });
  for (const width of [320, 360, 390]) {
    test(`native options and additional filters at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 720 });
      await visit(page, { double: true });
      await page.locator(trigger).tap();
      await checkFilters(page, 28);
    });
  }
});

for (const width of [320, 390]) {
  test.describe('Phone at ' + width, () => {
    test.use({
      viewport: { width, height: width === 320 ? 568 : 844 },
      isMobile: true,
      hasTouch: true,
    });
    test('large text leaves the top row touchable and the deepest item reachable', async ({
      page,
    }) => {
      await visit(page, { double: true, en: true });
      const skip = page.locator('.pagenest-skip');
      expect(await skip.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
      expect(await hit(page.locator(menu))).toBe(true);
      await page.locator(menu).tap();
      await page.locator(branch).tap();
      await page.locator(nested).tap();
      expect(
        await page.locator(nested).evaluate((el) => {
          const style = getComputedStyle(el);
          return parseFloat(style.lineHeight) >= parseFloat(style.fontSize);
        }),
      ).toBe(true);
      const link = page.locator('a[href="/first"]');
      await link.scrollIntoViewIfNeeded();
      expect(await hit(link)).toBe(true);
      await page.locator(menu).tap();
      await page.locator(trigger).tap();
      await expect(page.locator(input)).toBeInViewport({ ratio: 1 });
      expect(await hit(page.locator(input))).toBe(true);
      await checkFilters(page, 28);
      await page.locator(trigger).tap();
      await expect(page.locator(input)).toBeHidden();
    });
    test.describe('Native disclosures', () => {
      test.use({ javaScriptEnabled: false });
      test('search opens within reach even with an expanded navigation tree', async ({
        page,
        browserName,
      }, testInfo) => {
        await visit(page);
        await page.locator(branch).tap();
        await page.locator(nested).tap();
        const search = page.locator(trigger);
        const buttonY = (await search.boundingBox()).y;
        await search.tap();
        if (browserName === 'webkit')
          await page.screenshot({ path: testInfo.outputPath('native-' + width + '.png') });
        await expect(page.locator(input)).toBeInViewport({ ratio: 1 });
        expect((await page.locator(input).boundingBox()).width).toBeGreaterThan(140);
        expect(Math.abs((await search.boundingBox()).y - buttonY)).toBeLessThan(2);
        expect(await hit(page.locator('.pagenest-brand'))).toBe(true);
        expect(await hit(page.locator(input))).toBe(true);
        await checkFilters(page, 14);
        await search.tap();
        await expect(page.locator(input)).toBeHidden();
        await expect(page.locator('a[href="/first"]')).toBeVisible();
      });
    });
  });
}
