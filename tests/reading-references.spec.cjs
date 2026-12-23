const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const assets = Object.fromEntries(
  [...manifest.matchAll(/'([^']+)' => '([^']+)'/g)].map((m) => [m[1], m[2]]),
);
const paragraph = '<p>' + 'An example with more than one reference. '.repeat(25) + '</p>';
const gap = paragraph.repeat(5);
const back = '.pagenest-reading-return';
const fold = '.pagenest-return-fold';
const sample = `${gap}<p><a id="first" href="#note">First</a></p>${gap}
  <p><sup><a id="second" href="#note">Second</a></sup></p>${gap}
  <section class="mbb-footnotes"><ol><li id="note" tabindex="-1">Note
  <span class="mbb-footnote-backrefs"><a id="reverse" href="#second">Return</a></span></li></ol></section>${gap}`;

async function render(page, body, classes = '') {
  await page.route('**/*', (r) =>
    new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort(),
  );
  await page.route('**/article-public.html', async (route) => {
    const response = await route.fetch();
    const html = (await response.text())
      .replace('lang="zh-CN"', 'lang="en"')
      .replace('class="pagenest-article"', `class="pagenest-article ${classes}"`)
      .replace(
        /<div class="pagenest-article-body">[\s\S]*?(?=<footer class="pagenest-article-footer">)/,
        () => `<div class="pagenest-article-body">${body}</div>`,
      )
      .replace(
        '</head>',
        ['header_reading_css', 'reading_tools_css']
          .map((k) => `<link rel="stylesheet" href="/assets/${assets[k]}">`)
          .join('') + '</head>',
      )
      .replace(
        '</body>',
        ['overlays_js', 'header_reading_js', 'reading_tools_js']
          .map((k) => `<script src="/assets/${assets[k]}"></script>`)
          .join('') + '</body>',
      );
    await route.fulfill({ response, body: html });
  });
  await page.goto('/article-public.html');
}
async function aligned(page, id) {
  const anchor = page.locator('#' + id);
  await expect(anchor).toHaveCount(1);
  await expect
    .poll(() =>
      anchor.evaluate((n) =>
        Math.abs(n.getBoundingClientRect().top - parseFloat(getComputedStyle(n).scrollMarginTop)),
      ),
    )
    .toBeLessThan(2);
}
async function reference(page, id) {
  const link = page.locator('#' + id);
  await link.evaluate((n) =>
    scrollTo({ top: scrollY + n.getBoundingClientRect().top - 165, behavior: 'instant' }),
  );
  await link.focus();
  const position = await link.evaluate((n) => n.getBoundingClientRect().top);
  const destination = await link.evaluate((n) => n.hash);
  await page.keyboard.press('Enter');
  await expect(page.locator(back)).toBeVisible();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe(destination);
  await aligned(page, decodeURIComponent(destination.slice(1)));
  return position;
}
for (const width of [1440, 390, 320]) {
  test(`a repeated note returns to the exact citation after reflow at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 750 });
    await render(page, sample);
    await expect(page.locator('.pagenest-toc-row a')).toHaveCount(1);
    const height = (await page.locator('.pagenest-reading-tools').boundingBox()).height;
    const top = await reference(page, 'second');
    await expect(page.locator('#note')).toBeFocused();
    expect((await page.locator('.pagenest-reading-tools').boundingBox()).height).toBe(height);
    await page.getByRole('button', { name: 'Reading and more', exact: true }).click();
    await page.getByRole('button', { name: 'Reading settings', exact: true }).click();
    await page.locator('[data-reader-preference="size"][value="22"]').check();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const historyBefore = await page.evaluate(() => [location.href, history.length]);
    await page.locator(back).focus();
    await page.keyboard.press('Space');
    await expect(page.locator('#second')).toBeFocused();
    expect(Math.abs((await page.locator('#second').boundingBox()).y - top)).toBeLessThan(2);
    await expect(page.locator('#note')).toHaveAttribute('tabindex', '-1');
    expect(await page.evaluate(() => [location.href, history.length])).toEqual(historyBefore);
    await expect(page.locator(fold)).toHaveCount(0);
  });
}

test('folding moves the same action into More; a new jump replaces the previous origin', async ({
  page,
}) => {
  await render(
    page,
    sample.replace('>Note', '>Note <a id="jump" href="#other">Other</a>') +
      '<p id="other">See also</p>' +
      gap,
  );
  await reference(page, 'first');
  const original = await page.locator(back).elementHandle();
  const y = await page.evaluate(() => scrollY);
  await page.locator(fold).click();
  await expect(page.locator('.pagenest-reading-tools ' + back)).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.getByRole('button', { name: 'Reading and more', exact: true }).click();
  await expect(page.locator('dialog[open] ' + back)).toBeVisible();
  await page.keyboard.press('Escape');
  await reference(page, 'jump');
  expect(await page.locator(back).evaluate((n, prior) => n === prior, original)).toBe(true);
  await page.locator(fold).click();
  await page.getByRole('button', { name: 'Reading and more', exact: true }).click();
  await page.locator('dialog[open] ' + back).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#jump')).toBeFocused();
  await expect(page.locator(back)).toHaveCount(0);
});

test('native backlinks, history and a reloaded deep link never resurrect the shortcut', async ({
  page,
}) => {
  await render(page, sample);
  await reference(page, 'second');
  await page.locator('#reverse').click();
  await expect(page).toHaveURL(/#second$/);
  await expect(page.locator(back)).toHaveCount(0);
  // Native history can commit the fragment before its smooth scroll ends.
  await aligned(page, 'second');
  await page.goBack();
  await expect(page).toHaveURL(/#note$/);
  await expect(page.locator(back)).toHaveCount(0);
  await aligned(page, 'note');
  await page.goForward();
  await expect(page).toHaveURL(/#second$/);
  await aligned(page, 'second');
  await reference(page, 'second');
  await page.goBack();
  await expect(page).toHaveURL(/#second$/);
  await expect(page.locator(back)).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/#note$/);
  await expect(page.locator(back)).toHaveCount(0);
  await page.reload();
  await expect(page.locator(back)).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('rapid browser traversal during a jump does not leave a stale return', async ({ page }) => {
  await render(page, sample);
  await page.locator('#first').click();
  await expect(page).toHaveURL(/#note$/);
  await page.goBack();
  await expect(page).toHaveURL(/article-public\.html$/);
  await expect(page.locator(back)).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/#note$/);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await expect(page.locator(back)).toHaveCount(0);
});

test('same-document URL with encoded id returns to a folded source summary', async ({ page }) => {
  await render(
    page,
    `${gap}<details open><summary>Source</summary><a id="inside" href="/article-public.html#%E8%AE%B0%E5%BD%95">Go</a></details>${gap}<p id="记录">Target</p>${gap}`,
  );
  await reference(page, 'inside');
  await expect(page.locator('#记录')).toBeFocused();
  await page.locator('.pagenest-article-body details').evaluate((el) => (el.open = false));
  await page.locator(back).click();
  await expect(page.locator('.pagenest-article-body summary')).toBeFocused();
  await expect(page.locator('#记录')).not.toHaveAttribute('tabindex');
});

test('ignore generated links, outside targets and cancelled or malformed jumps', async ({
  page,
}) => {
  await render(
    page,
    `<p><a id="cancel" href="#note">Cancel</a>
 <a id="broken" href="#broken%">Bad</a>
 <a id="outside" href="#pagenest-main">Main</a>
 <a data-pagenest-generated id="generated" href="#note">Control</a></p>${sample}`,
  );
  await page.locator('#cancel').evaluate((a) => {
    a.addEventListener('click', (ev) => ev.preventDefault(), { once: true });
    a.click();
  });
  await expect(page.locator(back)).toHaveCount(0);
  for (const id of ['generated', 'outside', 'broken']) {
    await page.locator('#' + id).click();
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await expect(page.locator(back)).toHaveCount(0);
  }
});
for (const name of ['pagenest-page', 'pagenest-tool-page', 'post-password-required']) {
  test(`${name} never mounts article return controls`, async ({ page }) => {
    await render(page, sample, name);
    await page.locator('#second').click();
    await expect(page).toHaveURL(/#note$/);
    await expect(page.locator('.pagenest-reading-tools')).toHaveCount(0);
  });
}
