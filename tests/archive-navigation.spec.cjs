const { test, expect } = require('./keyboard-fixture.cjs');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const index = '#pagenest-archive-index';
const switches = '.pagenest-archive-switch';
const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const headerStyle = manifest.match(/'header_reading_css' => '([^']+)'/)[1];

test.beforeEach(async ({ page, baseURL }) => {
  const html = execFileSync('php', [path.join(__dirname, 'archive-months.php'), '--html'], {
    encoding: 'utf8',
  });
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(baseURL).origin
      ? route.continue()
      : route.abort(),
  );
  await page.goto('/page-archives.html');
  // Complete the PHP fixture with the actual mobile header style and distinct local months.
  await page.evaluate(
    ({ html, headerStyle }) => {
      document.body.classList.add('page', 'pagenest-context-topic');
      document.querySelector('.pagenest-article-body').innerHTML = html;
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = '/assets/' + headerStyle;
      document.head.append(css);
    },
    { html, headerStyle },
  );
  await expect(page.locator(switches + ':visible')).toHaveCount(0);
});

async function checkMonth(page, key) {
  const title = page.locator('#pagenest-archive-' + key);
  await expect(title).toBeInViewport();
  await expect(page.locator(switches + ':visible')).toHaveAttribute(
    'aria-labelledby',
    'pagenest-archive-' + key,
  );
  const clear = await title.evaluate((el) => {
    const header = document.querySelector('.pagenest-header').getBoundingClientRect();
    return (
      el.getBoundingClientRect().top >= Math.max(0, header.bottom) &&
      document.documentElement.scrollWidth === innerWidth
    );
  });
  expect(clear).toBe(true);
}

test.describe('Without scripts', () => {
  test.use({ javaScriptEnabled: false, hasTouch: true, viewport: { width: 320, height: 720 } });
  test('a single row follows month links across a gap and returns to the open directory', async ({
    page,
  }) => {
    const nav = page.locator(switches + ':visible');
    await page.locator(index).tap();
    await page.locator('.pagenest-archive-year a[href="#pagenest-archive-2026-01"]').tap();
    await checkMonth(page, '2026-01');
    await expect(nav.locator('a')).toHaveText(['2026年10月', '返回目录', '2025年12月']);
    await nav.locator('.pagenest-month-next').tap();
    await checkMonth(page, '2025-12');
    await nav.locator('.pagenest-month-prev').tap();
    await checkMonth(page, '2026-01');
    await nav.locator('a[href="' + index + '"]').tap();
    await expect(page.locator(index)).toBeInViewport();
    await expect(page.locator('.pagenest-archive-jump')).toHaveJSProperty('open', true);
    await expect(nav).toHaveCount(0);
  });
});

test('keyboard navigation skips missing neighbors and hidden groups', async ({ page, fullTab }) => {
  await page.locator(index).press('Space');
  await page.locator('.pagenest-archive-year a').first().press('Enter');
  await checkMonth(page, '2026-10');
  const nav = page.locator(switches + ':visible');
  await expect(nav.locator('a')).toHaveText(['返回目录', '2026年1月']);
  await page.keyboard.press(fullTab);
  await expect(nav.locator('a').first()).toBeFocused();
  await page.keyboard.press(fullTab);
  const older = nav.locator('.pagenest-month-next');
  await expect(older).toBeFocused();
  expect(
    await older.evaluate(
      (a) => a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none',
    ),
  ).toBe(true);
  await page.keyboard.press('Enter');
  await checkMonth(page, '2026-01');
  await page.goBack();
  await checkMonth(page, '2026-10');
});
