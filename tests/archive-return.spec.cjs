const { test, expect } = require('./keyboard-fixture.cjs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const month = '#pagenest-archive-2026-10';
const target = '.pagenest-archive-month li a[href="/entry-37/"]';
const menu = '.pagenest-archive-jump';
const selected = '.pagenest-archive-year a[href="' + month + '"]';

test.beforeEach(async ({ page, baseURL }) => {
  const sample = execFileSync('php', [path.join(__dirname, 'archive-months.php'), '--html'], {
    encoding: 'utf8',
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(baseURL).origin) return route.abort();
    if (url.pathname === '/entry-37/')
      return route.fulfill({ contentType: 'text/html', body: '<main>Reading</main>' });
    if (url.pathname !== '/page-archives.html') return route.continue();
    const response = await route.fetch();
    const html = (await response.text())
      .replace('class="pagenest-site"', 'class="pagenest-site page pagenest-context-topic"')
      .replace(
        /<div class="pagenest-article-body">[\s\S]*?(?=<\/article>)/,
        () => '<div class="pagenest-article-body">' + sample + '</div>',
      );
    await route.fulfill({ response, body: html });
  });
  await page.goto('/page-archives.html');
});

async function position(page) {
  const row = page.locator(target);
  await row.evaluate((a) => a.scrollIntoView({ block: 'center', behavior: 'instant' }));
  return (await row.boundingBox()).y;
}

test('Back after scrolling past the selected month returns to the exact row', async ({
  page,
  fullTab,
}) => {
  await page.locator(menu + ' summary').press('Space');
  await page.locator(selected).press('Enter');
  await expect(page.locator(month)).toBeInViewport();
  const y = await position(page);
  const url = page.url();
  const row = page.locator(target);
  await row.press('Enter');
  await page.waitForURL('**/entry-37/');
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(row).toBeFocused();
  await expect(page.locator(menu)).toHaveJSProperty('open', true);
  await expect.poll(async () => Math.abs((await row.boundingBox()).y - y)).toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(() => [history.state, localStorage.length, sessionStorage.length]),
  ).toEqual([null, 0, 0]);
  await page.keyboard.press(fullTab);
  await expect(page.locator('.pagenest-archive-month li a[href="/entry-38/"]')).toBeFocused();
  await page.reload();
  expect(await page.evaluate(() => history.state)).toBeNull();
  await expect(row).not.toBeFocused();
  await page.goto('about:blank');
  await page.goto(url);
  await expect(page.locator(month)).toBeInViewport();
  await expect(row).not.toBeFocused();
});

test('a foreign history entry is left unchanged', async ({ page }) => {
  await page.evaluate(() => history.replaceState({ stage: 2 }, ''));
  await position(page);
  await page.locator(target).click();
  await page.waitForURL('**/entry-37/');
  await page.goBack();
  expect(await page.evaluate(() => history.state)).toEqual({ stage: 2 });
});

test('cancelled activation creates no return state', async ({ page }) => {
  const row = page.locator(target);
  await row.evaluate((a) => a.addEventListener('click', (e) => e.preventDefault(), { once: true }));
  await row.click();
  await page.goto('/entry-37/');
  await page.goBack();
  await expect(page.locator(menu)).toBeVisible();
  expect(await page.evaluate(() => history.state)).toBeNull();
  await expect(row).not.toBeFocused();
});
