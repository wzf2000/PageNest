const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const assets = Object.fromEntries(
  [...manifest.matchAll(/'([^']+)' => '([^']+)'/g)].map((m) => [m[1], m[2]]),
);
const controls = '[data-pagenest-reader-preferences]';
const outline = '.pagenest-toc';
const article = '.pagenest-reading-grid .pagenest-article';
const later = '.pn-reading-article[data-pagenest-generated]';
const position = (page) =>
  page.evaluate(() =>
    ['.pagenest-reading-grid .pagenest-article', '#reading-first-line'].map(
      (selector) => document.querySelector(selector).getBoundingClientRect().top + scrollY,
    ),
  );

for (const width of [320, 390, 820, 1440]) {
  for (const blocked of [false, true]) {
    const arrival = blocked ? 'unavailable' : 'delayed';
    test('reading controls with toolbar ' + arrival + ' at ' + width + 'px', async ({ page }) => {
      await page.setViewportSize({ width, height: 840 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.name));
      await page.addInitScript(() => {
        document.addEventListener('pagenest-reader-preferences-ready', () => {
          window.preferencesReady = true;
        });
      });
      let release;
      const held = new Promise((resolve) => (release = resolve));
      await page.route('**/*', (route) =>
        new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
      );
      await page.route('**/article-public.html', async (route) => {
        const response = await route.fetch();
        const html = (await response.text())
          .replace(
            /<div class="pagenest-article-body">[\s\S]*?(?=<footer class="pagenest-article-footer">)/,
            '<div class="pagenest-article-body"><p id="reading-first-line">Opening paragraph</p>' +
              '<h2>One</h2><p>First section</p><h2>Two</h2><p>Next section</p>' +
              '<div class="pn-reading-article" data-pagenest-generated><button type="button">Save for later</button></div></div>',
          )
          .replace(
            '</head>',
            ['header_reading_css', 'reading_tools_css']
              .map((key) => '<link rel="stylesheet" href="/assets/' + assets[key] + '">')
              .join('') + '</head>',
          )
          .replace(
            '</body>',
            ['overlays_js', 'header_reading_js', 'reading_tools_js']
              .map((key) => '<script src="/assets/' + assets[key] + '"></script>')
              .join('') + '</body>',
          );
        await route.fulfill({ response, body: html });
      });
      await page.route('**/assets/' + assets.reading_tools_js, async (route) => {
        await held;
        if (blocked) await route.abort();
        else await route.continue();
      });
      let before;
      try {
        await page.goto('/article-public.html', { waitUntil: 'commit' });
        await page.waitForFunction(
          () => window.preferencesReady && document.querySelector('.pagenest-toc-row'),
        );
        await expect(page.locator('#reading-first-line')).toBeVisible();
        expect(await page.evaluate(() => document.readyState)).toBe('loading');
        await expect(page.locator('html.pagenest-reading-pending')).toHaveCount(1);
        await expect(page.locator(controls)).toBeHidden();
        await expect(page.locator(later)).toBeHidden();
        if (width < 768) await expect(page.locator(outline)).toBeHidden();
        else await expect(page.locator(outline)).toBeVisible();
        before = await position(page);
      } finally {
        release();
      }
      await page.waitForLoadState('load');
      await expect(page.locator('html.pagenest-reading-pending')).toHaveCount(0);
      await expect(page.locator(later)).toHaveCount(1);
      await expect(page.locator(controls)).toHaveCount(1);
      await expect(page.locator(outline)).toHaveCount(1);
      if (blocked) {
        await expect(page.locator(later)).toBeVisible();
        await expect(page.locator(outline)).toBeVisible();
        await expect(page.locator(controls)).toBeVisible();
        await page.locator(controls + ' summary').click();
      } else {
        await expect(page.locator('.pagenest-has-reading-tools')).toHaveCount(1);
        const after = await position(page);
        for (let i = 0; i < before.length; i++)
          expect(Math.abs(after[i] - before[i])).toBeLessThan(1);
        if (width < 768) {
          await expect(page.locator('dialog ' + outline)).toHaveCount(1);
          await page.getByRole('button', { name: 'Contents', exact: true }).click();
          await expect(page.locator(outline)).toBeVisible();
          await page.keyboard.press('Escape');
        }
        await page.getByRole('button', { name: 'Reading and more', exact: true }).click();
        await expect(page.locator(later)).toBeVisible();
        await page.getByRole('button', { name: 'Reading settings', exact: true }).click();
        await expect(page.locator(controls)).toBeVisible();
      }
      await page.locator('[data-reader-preference="size"][value="22"]').check();
      await expect(page.locator(article)).toHaveAttribute('data-reader-size', '22');
      await page.locator('[data-reader-preference="palette"][value="paper"]').check();
      await expect(page.locator(article)).toHaveAttribute('data-reader-palette', 'paper');
      expect(errors).toEqual([]);
    });
  }
}

test('only a native language block with the expected highlighting styles reserves a toolbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const source = 'const values = [' + 'item, '.repeat(125) + '];';
  const pre = (attrs, extra = '') =>
    '<pre class="wp-block-code"' + extra + '><code' + attrs + '>' + source + '</code></pre>';
  const lang = ' class="language-javascript"';
  const paragraph = '<p id="below">Following text</p>';
  const content =
    '<article class="pagenest-article type-post status-publish"><div class="pagenest-article-body">';
  await page.setContent(
    '<!doctype html><html class="js pagenest-reading-pending"><head>' +
      '<style id="prism-theme-style-css"></style><style id="prism-plugin-toolbar-css"></style>' +
      '<style>.wp-block-code code{display:block;white-space:break-spaces;overflow-wrap:break-word}</style>' +
      '</head><body class="pagenest-site"><div class="pagenest-reading-grid"><div class="pagenest-article-column">' +
      content +
      pre(lang) +
      paragraph +
      pre('') +
      pre(lang, ' contenteditable') +
      pre(lang, ' style="border:0"') +
      pre(lang + ' data-mbb-code-lines') +
      '<div class="mbb-document">' +
      pre(lang) +
      '</div></div></article>' +
      content.replace('status-publish', 'status-publish post-password-protected') +
      pre(lang) +
      '</div></article></div></div></body></html>',
  );
  for (const k of ['css', 'content', 'native_code_css'])
    await page.addStyleTag({ path: path.join(__dirname, '../assets', assets[k]) });
  const modes = () =>
    page
      .locator('pre > code')
      .evaluateAll((list) => list.map((x) => getComputedStyle(x).whiteSpace));
  const unchanged = Array(7).fill('break-spaces');
  expect(await modes()).toEqual(['pre', ...unchanged.slice(1)]);
  await page.locator('#prism-plugin-toolbar-css').evaluate((style) => style.removeAttribute('id'));
  expect(await modes()).toEqual(unchanged);
  await page
    .locator('head style')
    .nth(1)
    .evaluate((style) => (style.id = 'prism-plugin-toolbar-css'));
  await page.locator('html').evaluate((e) => e.classList.remove('js'));
  expect(await modes()).toEqual(unchanged);
  await page.locator('html').evaluate((e) => e.classList.add('js'));
  const y = () => page.locator('#below').evaluate((p) => p.getBoundingClientRect().top);
  const before = await y();
  await page.addScriptTag({ path: path.join(__dirname, '../assets', assets.native_code_js) });
  const wrap = page.locator('.pagenest-code-wrap');
  await expect(wrap).toHaveCount(1);
  expect(Math.abs((await y()) - before)).toBeLessThan(1);
  await page.locator('html').evaluate((e) => e.classList.remove('pagenest-reading-pending'));
  expect(Math.abs((await y()) - before)).toBeLessThan(1);
  await wrap.click();
  await expect(wrap).toHaveAttribute('aria-pressed', 'true');
  expect((await modes())[0]).toBe('pre-wrap');
  expect(await y()).toBeGreaterThan(before + 100);
  await wrap.click();
  expect((await modes())[0]).toBe('pre');
  expect(await page.locator('code').first().textContent()).toBe(source);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('article remains readable with scripts disabled', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.route('**/*', (route) =>
      new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
    );
    await page.goto('/article-public.html');
    await expect(page.locator('html')).toHaveClass(/no-js/);
    await expect(page.locator('html.pagenest-reading-pending')).toHaveCount(0);
    await expect(page.locator('.pagenest-article-body')).toBeVisible();
    await expect(page.locator(controls)).toBeHidden();
  });
});
