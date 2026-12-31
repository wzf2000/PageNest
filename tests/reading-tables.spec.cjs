const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const files = Object.fromEntries(
  [
    ...fs
      .readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8')
      .matchAll(/'([^']+)' => '([^']+)'/g),
  ].map((m) => [m[1], m[2]]),
);
const tools = '.pagenest-table-tools';
const panel = 'dialog.pagenest-table-dialog[open]';
const text = '<p>' + 'Compare the following rows. '.repeat(20) + '</p>';
const wide = `<table id="sample"><caption>Weekly totals</caption><thead><tr>${Array.from({ length: 12 }, (_, n) => `<th scope="col">Measurement ${n + 1}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: 30 }, (_, r) => `<tr>${Array.from({ length: 12 }, (_, k) => `<td>${r + 1}.${k + 1}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const frame = (page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
async function render(page, body, classes = 'type-post status-publish') {
  await page.route('**/*', (r) =>
    new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort(),
  );
  await page.route('**/article-english.html', async (route) => {
    const response = await route.fetch();
    const html = (await response.text())
      .replace('class="pagenest-article"', `class="pagenest-article ${classes}"`)
      .replace(
        /<div class="pagenest-article-body">[\s\S]*?(?=<footer class="pagenest-article-footer">)/,
        () => `<div class="pagenest-article-body">${body}</div>`,
      )
      .replace(
        '</head>',
        ['header_reading_css', 'reading_tools_css']
          .map((k) => `<link rel="stylesheet" href="/assets/${files[k]}">`)
          .join('') + '</head>',
      )
      .replace(
        '</body>',
        ['overlays_js', 'header_reading_js', 'reading_tools_js']
          .map((k) => `<script src="/assets/${files[k]}"></script>`)
          .join('') + '</body>',
      );
    await route.fulfill({ response, body: html });
  });
  await page.goto('/article-english.html');
  await frame(page);
}
for (const width of [320, 390, 1440])
  test(`expanded table preserves original location and text at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
    await render(
      page,
      text.repeat(5) +
        `<figure class="wp-block-table">${wide}<figcaption>Weekly totals</figcaption></figure>` +
        text.repeat(6),
    );
    const box = page.locator('.pagenest-table-scroll:has(> #sample)');
    const expand = page.getByRole('button', { name: 'Expand table' });
    await expect(expand).toBeVisible();
    await expand.evaluate((n) =>
      scrollBy({ top: n.getBoundingClientRect().top - 150, behavior: 'instant' }),
    );
    await box.evaluate((n) => (n.scrollLeft = 68));
    await frame(page);
    await expand.focus();
    const before = await page.evaluate(() => ({
      y: scrollY,
      hash: location.hash,
      history: history.length,
    }));
    const original = await page.locator('#sample').elementHandle();
    const html = await original.evaluate((t) => t.outerHTML);
    await page.keyboard.press('Enter');
    const dialog = page.locator(panel);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('#sample')).toHaveCount(1);
    await expect(page.locator('#sample')).toHaveCount(1);
    await expect(dialog.getByRole('button', { name: 'Back to article' })).toBeFocused();
    await box.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => box.evaluate((n) => n.scrollLeft)).toBeGreaterThan(68);
    await box.evaluate((n) => (n.scrollTop = n.scrollHeight));
    await frame(page);
    await expect(dialog.locator('thead')).toBeInViewport({ ratio: 0.05 });
    expect(
      Math.abs((await dialog.locator('thead').boundingBox()).y - (await box.boundingBox()).y),
    ).toBeLessThan(2);
    await page.keyboard.press('Escape');
    await expect(expand).toBeFocused();
    await expect(dialog).toHaveCount(0);
    await frame(page);
    expect(await original.evaluate((t) => t.isConnected && t.outerHTML)).toBe(html);
    expect(await box.evaluate((n) => [n.scrollLeft, n.scrollTop])).toEqual([68, 0]);
    const end = await page.evaluate(() => ({
      y: scrollY,
      hash: location.hash,
      history: history.length,
      storage: [localStorage.length, sessionStorage.length],
    }));
    expect(Math.abs(end.y - before.y)).toBeLessThan(2);
    expect([end.hash, end.history, end.storage]).toEqual([before.hash, before.history, [0, 0]]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });

test('a table in a disclosure tracks actual overflow; narrow tables and teaching widgets stay untouched', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const small = '<table><tbody><tr><td>42</td></tr></tbody></table>';
  const clipped = small.replace('<table>', '<table style="min-width:560px">');
  await render(
    page,
    `<div class="mbb-document" data-mbb-content-view>${small}<details><summary>Show data</summary>${clipped}</details>
 <div data-mbb-teaching>${clipped}</div><div class="pagenest-tool-host">${clipped}</div>
 <div data-mbb-generated>${clipped}</div>${clipped.replace('42', '<input>')}</div>`,
  );
  await expect(page.locator(tools)).toHaveCount(0);
  await page.getByText('Show data', { exact: true }).click();
  await expect(page.locator('details ' + tools)).toHaveCount(1);
  await expect(page.locator(tools)).toHaveCount(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(tools)).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(page.locator(tools)).toHaveCount(1);
  await page.getByText('Show data', { exact: true }).click();
  await expect(page.locator(tools)).toHaveCount(0);
  await page.getByText('Show data', { exact: true }).click();
  await expect(page.locator(tools)).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Expand table' })).toBeVisible();
});

test('tables pan independently, including RTL; selecting text and modified keys are respected', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await render(page, `<div dir="rtl">${wide}</div>${wide.replace('sample', 'other')}`);
  const boxes = page.locator('.pagenest-table-scroll');
  await expect(page.locator(tools)).toHaveCount(2);
  await boxes.first().focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => boxes.first().evaluate((n) => n.scrollLeft)).toBeLessThan(0);
  expect(await boxes.last().evaluate((n) => n.scrollLeft)).toBe(0);
  const handled = await boxes.first().evaluate((n) => {
    const press = (opts) =>
      n.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ArrowLeft',
          bubbles: true,
          cancelable: true,
          ...opts,
        }),
      );
    const allowed =
      press({ shiftKey: true }) &&
      press({ ctrlKey: true }) &&
      press({ altKey: true }) &&
      press({ metaKey: true }) &&
      press({ isComposing: true });
    const r = document.createRange();
    r.selectNodeContents(n.querySelector('td'));
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    return [allowed, press({}), getSelection().toString()];
  });
  expect(handled).toEqual([true, true, '1.1']);
});
test('the table enhancement has no effect on other pages or when dialog support is missing', async ({
  page,
}) => {
  for (const name of [
    'pagenest-page',
    'pagenest-tool-page',
    'post-password-required',
    'post-password-protected',
    'status-private',
  ]) {
    await render(
      page,
      wide,
      'type-post ' + (name === 'status-private' ? '' : 'status-publish ') + name,
    );
    await expect(page.locator('#sample')).toHaveCount(1);
    await expect(page.locator(tools)).toHaveCount(0);
    await page.unrouteAll();
  }
  await page.addInitScript(() => {
    HTMLDialogElement.prototype.showModal = undefined;
  });
  await render(page, wide);
  await expect(page.locator(tools)).toHaveCount(0);
  await expect(page.locator('.pagenest-table-scroll')).toHaveAttribute('tabindex', '0');
});
test('opening a table from a footnote destination does not consume the return shortcut', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await render(
    page,
    text.repeat(2) +
      '<p><a id="ref" href="#note">Read the note</a></p>' +
      text.repeat(6) +
      '<p id="note">Note</p>' +
      wide +
      text.repeat(5),
  );
  const link = page.locator('#ref');
  await link.evaluate((n) =>
    scrollBy({ top: n.getBoundingClientRect().top - 166, behavior: 'instant' }),
  );
  await link.focus();
  const y = await page.evaluate(() => scrollY);
  await page.keyboard.press('Enter');
  const back = page.locator('.pagenest-reading-return');
  await expect(back).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('#note')
        .evaluate((n) =>
          Math.abs(n.getBoundingClientRect().top - parseFloat(getComputedStyle(n).scrollMarginTop)),
        ),
    )
    .toBeLessThan(2);
  await page.getByRole('button', { name: 'Expand table' }).click();
  await page.getByRole('button', { name: 'Back to article' }).click();
  await back.click();
  await expect(link).toBeFocused();
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(2);
  await expect(page).toHaveURL(/#note$/);
});

test('empty posts and unsupported observers leave the original scroll wrapper alone', async ({
  page,
}) => {
  await render(page, '<p>No table</p>');
  await expect(page.locator(tools)).toHaveCount(0);
  await expect(page.locator('.pagenest-table-scroll')).toHaveCount(0);
  await page.unrouteAll();
  await page.addInitScript(() => {
    // Isolate the enhancement's gate after the base layout has started its observers.
    document.addEventListener('DOMContentLoaded', () => {
      window.ResizeObserver = undefined;
    });
  });
  await render(page, wide);
  await expect(page.locator(tools)).toHaveCount(0);
  await expect(page.locator('.pagenest-table-scroll')).toHaveAttribute('tabindex', '0');
});
test('an ordinary link in the expanded table still navigates and returns to the same node', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await render(
    page,
    text.repeat(3) +
      wide.replace('1.1</td>', '<a href="#answer" id="detail">1.1</a></td>') +
      text.repeat(6) +
      '<p id="answer">Answer</p>' +
      text.repeat(4),
  );
  const expand = page.getByRole('button', { name: 'Expand table' });
  await expand.evaluate((n) =>
    scrollBy({ top: n.getBoundingClientRect().top - 150, behavior: 'instant' }),
  );
  await expand.click();
  const link = page.locator('#detail');
  await link.click();
  await expect(page.locator(panel)).toHaveCount(0);
  await expect(page).toHaveURL(/#answer$/);
  await expect
    .poll(() =>
      page
        .locator('#answer')
        .evaluate((n) =>
          Math.abs(n.getBoundingClientRect().top - parseFloat(getComputedStyle(n).scrollMarginTop)),
        ),
    )
    .toBeLessThan(2);
  await page.locator('.pagenest-reading-return').click();
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
});

test('short tokens stay intact on narrow article tables while a long value still wraps', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const sample = (id, title, value) => `<figure class="wp-block-table" id="${id}" style="margin:0">
    <table><thead><tr><th>列号</th><th>${title}</th><th>说明</th></tr></thead>
    <tbody><tr><td>3</td><td><code>${value}</code></td><td>接着看下一项</td></tr></tbody></table>
  </figure>`;
  const long = 'long_value_'.repeat(32);
  await render(
    page,
    `<div class="mbb-document" data-mbb-content-view>
    <div data-mbb-teaching="collapse" style="padding:0 17px">${sample('calc', '计算值', '7 + (-1) = 6')}</div>
    ${sample('file', '新名称', 'book-0003.txt')}
    ${sample('long', '标识符', long)}
    <div data-mbb-teaching="component">${sample('widget', '名称', 'component')}</div>
    <div class="pagenest-tool-host">${sample('tool', '名称', 'tool')}</div>
  </div>`,
  );
  const lines = (n) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    return new Set(
      [...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top)),
    ).size;
  };
  for (const key of ['calc', 'file']) {
    const table = page.locator('#' + key);
    expect(await table.locator('code').evaluate(lines)).toBe(1);
    expect(
      await table
        .locator('.pagenest-table-scroll')
        .evaluate((box) => box.scrollWidth - box.clientWidth),
    ).toBe(0);
  }
  expect(await page.locator('#long code').evaluate(lines)).toBeGreaterThan(1);
  await expect(page.locator('#long code')).toHaveText(long);
  expect(
    await page
      .locator('#long .pagenest-table-scroll')
      .evaluate((n) => n.scrollWidth - n.clientWidth),
  ).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const size = await page.locator('#calc code').evaluate((n) => getComputedStyle(n).fontSize);
  for (const id of ['widget', 'tool']) {
    await expect(page.locator('#' + id + ' td').first()).toHaveCSS('padding-inline-start', '17px');
    await expect(page.locator('#' + id + ' code')).toHaveCSS('display', 'inline');
    await expect(page.locator('#' + id + ' code')).toHaveCSS('font-size', size);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('#calc td').first()).toHaveCSS('padding-inline-start', '17px');
  await expect(page.locator('#calc code')).toHaveCSS('display', 'inline');
  await expect(page.locator('#calc code')).toHaveCSS('font-size', size);
});
test('an article draft preview uses the same compact cells without adding table controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await render(
    page,
    '<figure class="wp-block-table"><table><tbody><tr><td><code>item-031.jpg</code></td></tr></tbody></table></figure>',
    'type-post status-draft',
  );
  await expect(page.locator('td code')).toHaveCSS('display', 'inline-block');
  await expect(page.locator(tools)).toHaveCount(0);
});
test('block tables on a standalone gallery page keep the existing sizing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await render(
    page,
    '<figure class="wp-block-table"><table><thead><tr><th>File</th></tr></thead><tbody><tr><td><code>item-031.jpg</code></td></tr></tbody></table></figure>',
    'type-page status-publish pagenest-page',
  );
  await expect(page.locator('td').first()).toHaveCSS('padding-inline-start', '17px');
  await expect(page.locator('td code')).toHaveCSS('display', 'inline');
  await expect(page.locator(tools)).toHaveCount(0);
});

test('opening print puts the original expanded table back in the article', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await render(page, text + wide + text);
  const table = page.locator('#sample');
  const original = await table.elementHandle();
  const html = await original.evaluate((t) => t.outerHTML);
  const box = page.locator('.pagenest-table-scroll:has(> #sample)');
  await box.evaluate((n) => (n.scrollLeft = 68));
  const expand = page.getByRole('button', { name: 'Expand table' });
  await expand.click();
  await expect(page.locator(panel + ' table')).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator(panel)).toHaveCount(0);
  await expect(expand).toBeFocused();
  expect(await original.evaluate((t) => t.isConnected && t.outerHTML)).toBe(html);
  await expect(table.locator('td')).toHaveCount(360);
  expect(await box.evaluate((n) => n.scrollLeft)).toBe(68);
  await expand.click();
  await page.keyboard.press('Escape');
  await expect(expand).toBeFocused();
});

test('a table cell shows its own headings and leaves the source text alone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await render(page, text + wide + text);
  const cell = page.locator('#sample td').first();
  await cell.evaluate((c) => c.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await cell.click();
  const note = page.locator('.pagenest-table-context');
  await expect(note).toContainText('Weekly totals');
  await expect(note).toContainText('Measurement 1');
  await expect(note.getByRole('button', { name: 'Copy cell' })).toBeVisible();
  await expect(cell).toHaveText('1.1');
  await page.keyboard.press('Escape');
  await expect(note).toHaveCount(0);
  await cell.click();
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(note).toHaveCount(0);
});

test('print media hides site navigation on a public article and wraps long code', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await render(page, text + '<pre><code>' + 'measurement'.repeat(24) + '</code></pre>');
  const header = page.locator('.pagenest-header').first();
  const pre = page.locator('.pagenest-article-body pre').first();
  await expect(header).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(header).toBeHidden();
  await expect(pre).toHaveCSS('white-space', 'pre-wrap');
  await expect(pre).toHaveCSS('overflow-wrap', 'anywhere');
  expect(await pre.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  await page.emulateMedia({ media: 'screen' });
  await expect(header).toBeVisible();
});
