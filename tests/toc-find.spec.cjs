const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const assets = Object.fromEntries(
  [...manifest.matchAll(/'([^']+)' => '([^']+)'/g)].map((m) => [m[1], m[2]]),
);
const title = (n) =>
  `<h2 id="part-${n}">Section ${n}</h2><p>${'More text for this section. '.repeat(18)}</p>`;
const chapters = Array.from(
  { length: 22 },
  (_, i) =>
    title(i) +
    `<h3>Example</h3><h4 id="topic-${i}">Key topic</h4><p>${'Paragraph text. '.repeat(20)}</p>`,
).join('');
const find = '.pagenest-toc-find';
const panel = '.pagenest-toc-finder';
const field = panel + ' input';
const selected = '.pagenest-toc-selected a';

async function fixture(
  page,
  { content = chapters, flags = '', file = 'article-english', tools = true } = {},
) {
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
  );
  await page.route('**/' + file + '.html', async (route) => {
    const response = await route.fetch();
    let html = (await response.text())
      .replace('class="pagenest-article"', `class="pagenest-article ${flags}"`)
      .replace(
        /<div class="pagenest-article-body">[\s\S]*?(?=<footer class="pagenest-article-footer">)/,
        () => `<div class="pagenest-article-body">${content}</div>`,
      )
      .replace(
        '</head>',
        ['header_reading_css', 'reading_tools_css']
          .map((k) => `<link rel="stylesheet" href="/assets/${assets[k]}">`)
          .join('') + '</head>',
      );
    if (tools)
      html = html.replace(
        '</body>',
        ['overlays_js', 'header_reading_js', 'reading_tools_js']
          .map((k) => `<script src="/assets/${assets[k]}"></script>`)
          .join('') + '</body>',
      );
    await route.fulfill({ response, body: html });
  });
  await page.goto('/' + file + '.html');
}
const position = (page) =>
  page.evaluate(() => [
    location.href,
    history.length,
    scrollY,
    localStorage.length,
    sessionStorage.length,
  ]);
const folds = (page) =>
  page
    .locator('.pagenest-toc-toggle')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-expanded')));
const hit = (locator) =>
  locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return el.contains(
      document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2),
    );
  });

test('deep outline: cancel restores scroll, reading marker and folds after keyboard cycling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 740 });
  await fixture(page);
  await page.locator('#part-17').evaluate((n) => n.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.pagenest-toc a[aria-current]')).toHaveAttribute('href', '#part-17');
  const rail = page.locator('.pagenest-reading-rail');
  await expect.poll(() => rail.evaluate((n) => n.scrollTop)).toBeGreaterThan(100);
  const top = await rail.evaluate((n) => n.scrollTop);
  const before = await position(page);
  const expanded = await folds(page);
  const trigger = page.getByRole('button', { name: 'Find headings' });
  expect(await hit(trigger)).toBe(true);
  await trigger.click();
  const input = page.locator(field);
  await expect(input).toBeFocused();
  await input.fill('    ＫＥＹ   Topic  ');
  await expect(page.locator(panel + ' [role=status]')).toHaveText('1 / 22');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator(selected)).toHaveAttribute('href', '#topic-21');
  expect(await hit(page.locator(selected))).toBe(true);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator(selected)).toHaveAttribute('href', '#topic-0');
  expect(await hit(page.locator(selected))).toBe(true);
  await input.fill('a literal [.*] with no match');
  await expect(page.locator(panel)).toContainText('No matching headings');
  await page.keyboard.press('Enter');
  expect(await position(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await folds(page)).toEqual(expanded);
  expect(await position(page)).toEqual(before);
  expect(Math.abs((await rail.evaluate((n) => n.scrollTop)) - top)).toBeLessThan(2);
  await expect(page.locator('.pagenest-toc a[aria-current]')).toHaveAttribute('href', '#part-17');
});

test('composition confirms text without navigating; explicit Enter reveals the original target and permits return', async ({
  page,
}) => {
  await fixture(page, { content: chapters.replace('Key topic', '键盘输入') });
  await page.locator('#part-9').evaluate((n) => n.scrollIntoView({ behavior: 'instant' }));
  const start = await position(page);
  // Wait for the rail's scheduled follow before aiming at its sticky control.
  // The exact position comparison still includes this frame.
  await expect(page.locator('.pagenest-toc a[aria-current]')).toHaveAttribute('href', '#part-9');
  expect(await hit(page.locator(find))).toBe(true);
  await page.locator(find).click();
  await page.locator(field).evaluate((el) => {
    el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    el.value = '键盘输入';
    el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    el.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        isComposing: true,
        keyCode: 229,
      }),
    );
    el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: el.value }));
    el.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
  });
  await expect(page.locator(panel + ' [role=status]')).toHaveText('1 / 1');
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await position(page)).toEqual(start);
  await expect(page.locator(field)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#topic-0')).toBeFocused();
  await expect(page).toHaveURL(/#topic-0$/);
  await expect(page.locator(field)).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .locator('#topic-0')
        .evaluate((n) =>
          Math.abs(n.getBoundingClientRect().top - parseFloat(getComputedStyle(n).scrollMarginTop)),
        ),
    )
    .toBeLessThan(2);
  await page.locator('.pagenest-reading-return').click();
  expect(Math.abs((await position(page))[2] - start[2])).toBeLessThan(2);
});

test('phone directory keeps its current item and clears text on close, even offline', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 560 });
  await fixture(page);
  await page.locator('#part-19').evaluate((n) => n.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.pagenest-toc a[aria-current]')).toHaveAttribute('href', '#part-19');
  const opener = page.getByRole('button', { name: 'Contents', exact: true });
  await opener.click();
  await expect(page.locator('[open] [data-pagenest-dialog-close]').first()).toBeFocused();
  const traffic = [];
  page.on('request', (r) => traffic.push(r.resourceType()));
  await context.setOffline(true);
  expect(await hit(page.locator(find))).toBe(true);
  await page.locator(find).click();
  const input = page.locator(field);
  await input.fill('key topic');
  await page.getByRole('button', { name: 'Previous match' }).click();
  await expect(page.locator(selected)).toHaveAttribute('href', '#topic-21');
  expect(await hit(page.locator(selected))).toBe(true);
  await page.locator('dialog[open] [data-pagenest-dialog-close]').click();
  await expect(opener).toBeFocused();
  await expect(page.locator(field)).toHaveCount(0);
  await opener.click();
  await page.locator(find).click();
  await expect(input).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(traffic).toEqual([]);
});

test('tablet disclosure preserves math nodes, selection and scroll while filtering', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await fixture(page, {
    content: chapters.replace(
      'Key topic',
      'Equation <span class="mbb-math" data-mbb-tex="x^2">x²</span>',
    ),
  });
  const toc = page.locator('.pagenest-toc');
  await toc.locator('summary').click();
  const math = toc.locator('[data-mbb-tex]');
  await math.evaluate((n) => {
    window.savedFormula = n;
    n.innerHTML = '<span>Rendered formula</span>';
  });
  await page.locator(find).click();
  const before = await position(page);
  await page.locator(field).fill('x^2');
  await expect(page.locator(selected)).toHaveAttribute('href', '#topic-0');
  expect(
    await math.evaluate((n) => n === window.savedFormula && n.textContent === 'Rendered formula'),
  ).toBe(true);
  await page.locator(field).fill('section 19');
  expect(await position(page)).toEqual(before);
  await toc.locator('summary').click();
  await expect(page.locator(field)).toHaveCount(0);
  await toc.locator('summary').click();
  await page.locator(find).click();
  await expect(page.locator(field)).toHaveValue('');
  await page.locator(field).fill('section 19');
  await page.locator(selected).click();
  await expect(page).toHaveURL(/#part-19$/);
  await expect(page.locator(field)).toHaveCount(0);
});

test('no find entry for short, empty, identical or protected outlines and tools', async ({
  page,
}) => {
  for (const options of [
    { content: '' },
    { content: Array.from({ length: 12 }, (_, i) => title(i)).join('') },
    { content: '<h2>One title</h2>'.repeat(20) },
    { flags: 'post-password-required' },
    { flags: 'post-password-protected' },
    { flags: 'pagenest-page pagenest-tool-page' },
    { file: 'article-password', tools: false },
  ]) {
    await page.unrouteAll();
    await fixture(page, options);
    await expect(page.locator(find)).toHaveCount(0);
  }
});

test('a flat outline works with traditional Chinese control labels and keeps markup as text', async ({
  page,
}) => {
  await fixture(page, {
    file: 'typography-tw',
    content: Array.from({ length: 13 }, (_, i) => title(i)).join(''),
  });
  const trigger = page.getByRole('button', { name: '尋找標題' });
  if (!(await trigger.isVisible())) await page.locator('.pagenest-toc summary').click();
  await trigger.click();
  await page.locator(field).fill('<em>none</em>');
  await expect(page.locator(panel)).toContainText('沒有符合的標題');
  await expect(page.locator(panel + ' em')).toHaveCount(0);
  await page.getByRole('button', { name: '取消', exact: true }).click();
  await expect(trigger).toBeFocused();
});

test('a narrow, short layout keeps the controls reachable and forgets the query when the directory moves', async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await fixture(page, { file: 'article-appearance' });
  await page.getByRole('button', { name: 'Contents', exact: true }).click();
  await page.locator(find).click();
  await page.locator(field).fill('topic');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator(selected)).toHaveAttribute('href', '#topic-21');
  expect(await hit(page.locator(selected))).toBe(true);
  expect(await hit(page.locator(field))).toBe(true);
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator(field)).toHaveCount(0);
  await page.locator('.pagenest-toc summary').click();
  await page.locator(find).click();
  await expect(page.locator(field)).toHaveValue('');
  await page.locator(field).fill('section 20');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.pagenest-reading-rail .pagenest-toc')).toBeVisible();
  await expect(page.locator(field)).toHaveCount(0);
  await expect(page.locator('.pagenest-toc-selected')).toHaveCount(0);
});

test('without scripts an article remains readable and no extra UI is present', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  try {
    await page.route('**/*', (r) =>
      new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort(),
    );
    await page.goto('/article-public.html');
    await expect(page.locator('.pagenest-article-body h2').first()).toBeVisible();
    await expect(page.locator(find)).toHaveCount(0);
  } finally {
    await page.close();
  }
});
