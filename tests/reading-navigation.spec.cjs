const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const assets = Object.fromEntries(
  [...manifest.matchAll(/'([^']+)' => '([^']+)'/g)].map((m) => [m[1], m[2]]),
);

async function openArticle(page, { headerActions = true } = {}) {
  const sections = Array.from(
    { length: 36 },
    (_, n) =>
      '<h2 id="chapter-' +
      n +
      '">Section ' +
      n +
      '</h2>' +
      '<p>' +
      '读到这里，回头看一下前面的例子。'.repeat(14) +
      '</p>' +
      '<h3 id="sample-' +
      n +
      '">Example ' +
      n +
      '</h3>' +
      '<pre><code>' +
      'value + '.repeat(30) +
      '0</code></pre>' +
      '<h4 id="detail-' +
      n +
      '">Detail ' +
      n +
      '</h4>' +
      '<p><a href="#chapter-0">Back to the first section</a></p>',
  ).join('');
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
  );
  await page.route('**/article-public.html', async (route) => {
    const response = await route.fetch();
    const html = (await response.text())
      .replace(
        '<div class="pagenest-article-body">',
        '<div class="pagenest-article-body">' + sections,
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
    await route.fulfill({
      response,
      body: headerActions ? html : html.replace('data-pagenest-header-actions', 'data-test-header'),
    });
  });
  await page.goto('/article-public.html');
  await page.locator('#chapter-28').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.pagenest-toc a[aria-current]')).toHaveAttribute(
    'href',
    '#chapter-28',
  );
}

test('phone contents opens on the current section and a backward jump clears the returning header', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openArticle(page);
  const header = page.locator('.pagenest-header');
  await expect(header).not.toBeInViewport();
  const start = await page.evaluate(() => scrollY);
  const contents = page.getByRole('button', { name: 'Contents', exact: true });
  await contents.click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.locator('[data-pagenest-dialog-close]')).toBeFocused();
  const current = dialog.locator('.pagenest-toc a[aria-current]');
  await expect(current).toBeInViewport({ ratio: 1 });
  const head = await dialog.locator('.pagenest-reading-dialog-head').boundingBox();
  expect((await current.boundingBox()).y).toBeGreaterThan(head.y + head.height);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => scrollY)).toBe(start);
  await contents.click();
  await dialog.locator('a[href="#chapter-4"]').focus();
  await page.keyboard.press('Enter');
  const target = page.locator('#chapter-4');
  await expect(target).toBeFocused();
  await expect(header).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.pagenest-toc a[aria-current]')).toHaveAttribute('href', '#chapter-4');
  await expect
    .poll(async () => {
      const bar = await header.boundingBox();
      return Math.abs((await target.boundingBox()).y - (bar.y + bar.height + 24));
    })
    .toBeLessThan(2);
});

test('an aligned fragment survives larger type and keyboard focus clears the phone toolbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openArticle(page);
  await page.getByRole('button', { name: 'Contents', exact: true }).click();
  await page.locator('.pagenest-toc a[href="#sample-30"]').click();
  const target = page.locator('#sample-30');
  await expect
    .poll(async () =>
      Math.abs(
        (await target.boundingBox()).y -
          parseFloat(await target.evaluate((el) => getComputedStyle(el).scrollMarginTop)),
      ),
    )
    .toBeLessThan(1);
  const top = (await target.boundingBox()).y;
  await page.locator('.pagenest-reading-tools button').last().click();
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click();
  await page.locator('[data-reader-preference="size"][value="22"]').check();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(Math.abs((await target.boundingBox()).y - top)).toBeLessThan(2);
  const link = page.locator('#detail-30 + p a');
  await link.evaluate((el) => {
    scrollTo({
      top: scrollY + el.getBoundingClientRect().top - innerHeight + 38,
      behavior: 'instant',
    });
    const heading = el.parentElement.previousElementSibling;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  const tools = await page.locator('.pagenest-reading-tools').boundingBox();
  await expect
    .poll(async () => {
      const box = await link.boundingBox();
      return box.y + box.height;
    })
    .toBeLessThan(tools.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('desktop reading actions stay reachable at depth and keep the paragraph on font change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openArticle(page);
  const more = page
    .locator('[data-pagenest-reading-actions] .pagenest-reading-tools button')
    .last();
  await expect(more).toBeInViewport({ ratio: 1 });
  const chapter = page.locator('#chapter-28');
  const top = (await chapter.boundingBox()).y;
  await more.click();
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click();
  await page.locator('[data-reader-preference="size"][value="22"]').check();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  expect(Math.abs((await chapter.boundingBox()).y - top)).toBeLessThan(2);
  await expect(page.locator('.pagenest-toc a[aria-current]')).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 900, height: 800 });
  const headerTools = page.locator(
    '.pagenest-header [data-pagenest-header-actions] .pagenest-reading-tools',
  );
  await expect(headerTools).toHaveCount(1);
  await expect(page.locator('.pagenest-reading-tools')).toHaveCount(1);
  await expect(headerTools.locator('button').last()).toBeFocused();
  await expect(headerTools.getByRole('button', { name: 'Contents', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await page.setViewportSize({ width: 767, height: 800 });
  await expect(page.locator('.pagenest-article-footer .pagenest-reading-tools')).toHaveCount(1);
  await expect(page.locator('.pagenest-reading-tools button').last()).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(more).toBeFocused();
  await expect(more).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.pagenest-reading-tools')).toHaveCount(1);
});

test('a tablet without a header action slot keeps the footer tools and inline outline', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await openArticle(page, { headerActions: false });
  await expect(page.locator('.pagenest-header [data-pagenest-header-actions]')).toHaveCount(0);
  await expect(page.locator('.pagenest-article-footer .pagenest-reading-tools')).toHaveCount(1);
  await expect(page.locator('.pagenest-reading-tools')).toHaveCount(1);
  await expect(page.locator('.pagenest-article-body .pagenest-toc > summary')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Contents', exact: true })).toHaveCount(0);
});

test('phone jumps reserve the step controls only for headings within a step', async ({ page }) => {
  await page.setViewportSize({ width: 767, height: 390 });
  await openArticle(page);
  await page.locator('.pagenest-article-body').evaluate((body) => {
    const lesson = document.createElement('div');
    lesson.className = 'wp-block-mbb-steps';
    lesson.setAttribute('data-mbb-enhanced', 'true');
    lesson.style.setProperty('--pagenest-anchor-top', '120px');
    lesson.style.setProperty('--mbb-teaching-effective-offset', '0px');
    lesson.style.setProperty('--mbb-teaching-controls-height', '72px');
    lesson.innerHTML =
      '<h2 id="before-steps">Overview</h2><section data-mbb-teaching="step">' +
      '<h2 id="inside-step">A measured example</h2><span id="inside-line">Line 10</span></section>';
    body.append(lesson);
  });
  const margins = () =>
    page.evaluate(() =>
      ['before-steps', 'inside-step', 'inside-line'].map(
        (id) => getComputedStyle(document.getElementById(id)).scrollMarginTop,
      ),
    );
  await expect.poll(margins).toEqual(['120px', '192px', '120px']);
  await page.setViewportSize({ width: 768, height: 320 });
  await expect.poll(margins).toEqual(['120px', '120px', '120px']);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(margins).toEqual(['120px', '192px', '120px']);
  await page
    .locator('.wp-block-mbb-steps')
    .last()
    .evaluate((lesson) => lesson.removeAttribute('data-mbb-enhanced'));
  await expect.poll(async () => (await margins()).slice(0, 2)).toEqual(['120px', '120px']);
});

test('scrolling within a chapter leaves the outline alone and collapsed branches still track position', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openArticle(page);
  const mutations = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    await frame();
    let changes = 0;
    const observer = new MutationObserver((records) => (changes += records.length));
    observer.observe(document.querySelector('.pagenest-toc'), { subtree: true, attributes: true });
    for (let i = 0; i < 6; i++) {
      scrollBy({ top: 4, behavior: 'instant' });
      await frame();
    }
    await frame();
    observer.disconnect();
    return changes;
  });
  expect(mutations).toBe(0);
  const current = page.locator('.pagenest-toc a[aria-current]');
  const marker = page.locator('.pagenest-toc-contains-current');
  await page.locator('#detail-28').evaluate((node) => node.scrollIntoView({ behavior: 'instant' }));
  await expect(current).toHaveAttribute('href', '#detail-28');
  await expect(marker).toContainText('Example 28');
  await page.locator('#sample-28').evaluate((node) => node.scrollIntoView({ behavior: 'instant' }));
  await expect(current).toHaveAttribute('href', '#sample-28');
  await expect(marker).toHaveCount(0);
});
