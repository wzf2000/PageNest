const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../assets');
const assets = Object.fromEntries(
  [
    ...fs.readFileSync(path.join(root, 'manifest.php'), 'utf8').matchAll(/'([^']+)' => '([^']+)'/g),
  ].map((m) => [m[1], m[2]]),
);
const plugin = process.env.MARKBRIDGE_TEST_PLUGIN_ROOT;
const text =
  '\n// line 2\n\tconst label = "<sample> & original";  \n\n' +
  Array.from({ length: 48 }, (_, i) =>
    i % 3 ? '  log(' + i + ');' : '// ' + 'value_'.repeat(22),
  ).join('\n') +
  '\n';
const block = `<pre id="original" data-start="17"><code class="language-javascript">${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</code></pre>`;
const action = '.pagenest-code-open';
const modal = 'dialog.pagenest-code-dialog[open]';
const wrap = modal + ' .pagenest-code-wrap';
const frames = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      ),
  );
async function setup(
  page,
  content = block,
  { disable = false, status = 'status-publish', noDialog = false } = {},
) {
  await page.route('**/*', (r) => r.abort());
  await page.setContent(
    `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body class="pagenest-site"><main class="pagenest-main"><div class="pagenest-reading-grid"><div class="pagenest-article-column"><article class="pagenest-article type-post ${status}"><div class="pagenest-article-body">${content}</div></article></div></div></main>`,
  );
  for (const k of [
    'css',
    'content',
    'appearance',
    'reader_preferences_css',
    'reading_tools_css',
    'native_code_css',
  ])
    await page.addStyleTag({ path: path.join(root, assets[k]) });
  await page.evaluate(
    ({ disable, noDialog }) => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (value) => {
            window.result = value;
          },
        },
        configurable: true,
      });
      window.Prism = { manual: true };
      if (noDialog) HTMLDialogElement.prototype.showModal = undefined;
    },
    { disable, noDialog },
  );
  await page.addScriptTag({ path: path.join(root, assets.overlays_js) });
  const code = fs.readFileSync(path.join(root, assets.native_code_js), 'utf8');
  await page.evaluate(
    ({ code, disable }) => {
      const script = document.createElement('script');
      if (disable) script.dataset.pagenestNoCopy = '1';
      script.text = code;
      document.body.append(script);
    },
    { code, disable },
  );
  await frames(page);
}
test('focus view is lazy, keeps source text and independent wrap, restores keyboard focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await setup(page, block + '<pre><code>print(1)</code></pre>');
  const open = page.locator(action);
  await expect(open).toHaveCount(1);
  await expect(page.locator('dialog')).toHaveCount(0);
  const original = page.locator('#original');
  const before = await original.evaluate((n) => n.outerHTML);
  await open.focus();
  await page.keyboard.press('Enter');
  const view = page.locator(modal + ' pre');
  await expect(view).toBeFocused();
  expect(await view.textContent()).toBe(text);
  await expect(page.locator(wrap)).toHaveAttribute('aria-pressed', 'true');
  expect(await view.evaluate((n) => n.scrollWidth - n.clientWidth)).toBeLessThanOrEqual(1);
  await page.locator(wrap).click();
  await view.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => view.evaluate((n) => n.scrollLeft)).toBeGreaterThan(0);
  await view.evaluate(
    (n) => (n.scrollTop = n.children[16].offsetTop - n.firstElementChild.offsetTop),
  );
  const at = () =>
    view.evaluate(
      (n) => n.children[16].getBoundingClientRect().top - n.getBoundingClientRect().top,
    );
  const y = await at();
  await page.locator(wrap).click();
  expect(Math.abs((await at()) - y)).toBeLessThan(2);
  await page.locator(modal + ' .pagenest-code-copy').click();
  await expect(page.locator(modal + ' .pagenest-code-copy')).toHaveText('Copied');
  expect(await page.evaluate(() => window.result)).toBe(text);
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await expect(page.locator('dialog')).toHaveCount(0);
  expect(await original.evaluate((n) => n.outerHTML)).toBe(before);
});
test('denial selects the complete unnumbered text, including final whitespace', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await setup(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error('Denied');
    };
  });
  await page.locator(action).click();
  await page.locator(modal + ' .pagenest-code-copy').click();
  const area = page.locator(modal + ' textarea');
  await expect(area).toBeFocused();
  expect(
    await area.evaluate((n) => [n.readOnly, n.value, n.selectionStart, n.selectionEnd]),
  ).toEqual([true, text, 0, text.length]);
  await expect(page.locator(modal + ' .pagenest-code-exit')).toBeInViewport({ ratio: 1 });
  await page.locator(modal + ' .pagenest-code-exit').click();
  await expect(page.locator(action)).toBeFocused();
});
test('each long block opens its own text, and the copy preference is respected', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const other = '42\n'.repeat(24);
  await setup(page, block + `<pre><code>${other}</code></pre>`, { disable: true });
  const buttons = page.locator(action);
  await expect(buttons).toHaveCount(2);
  for (const i of [1, 0, 1]) {
    await buttons.nth(i).click();
    expect(await page.locator(modal + ' pre').textContent()).toBe(i ? other : text);
    await expect(page.locator(modal + ' .pagenest-code-copy')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(buttons.nth(i)).toBeFocused();
  }
});
test('hidden examples recheck their width and fallback keeps the original scrollable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const longLine = '<pre><code>' + 'item '.repeat(18) + '</code></pre>';
  await setup(page, '<details><summary>Example</summary>' + longLine + '</details>');
  await expect(page.locator(action)).not.toBeVisible();
  await page.locator('summary').click();
  await page.locator(action).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.keyboard.press('Escape');
  await expect(page.locator(action)).toBeFocused();
  await page.locator('summary').focus();
  await expect(page.locator(action)).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(action)).toHaveCount(1);
});
test('a browser without native dialogs preserves the inline wrap control', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, block, { noDialog: true });
  await expect(page.locator(action)).toHaveCount(0);
  await page.locator('.pagenest-code-wrap').click();
  await expect(page.locator('#original')).toHaveAttribute('data-pagenest-code', 'wrap');
});
test('tools, editors, teaching widgets and protected posts never receive launchers', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const mb = block.replace('id="original"', 'class="wp-block-mbb-code"');
  const skip = [
    'wp-block-mbb-code-tabs',
    'wp-block-mbb-code-compare',
    'wp-block-mbb-component',
    'pagenest-tool-host',
    'editor-styles-wrapper',
  ]
    .map((cls) => `<div class="${cls}">${mb}</div>`)
    .join('');
  await setup(
    page,
    `<div class="mbb-document" data-mbb-content-view>${skip}<div contenteditable>${mb}</div>${mb.replace('<code ', '<code data-mbb-code-lines ')}</div>`,
  );
  await expect(page.locator(action)).toHaveCount(0);
  for (const status of [
    'status-private',
    'status-publish post-password-protected',
    'status-publish pagenest-page',
    'status-publish pagenest-tool-page',
    'status-draft',
  ]) {
    await setup(page, block, { status });
    await expect(page.locator(action)).toHaveCount(0);
  }
});
for (const managed of [true, false])
  test(`late Prism preserves active view, line numbers and source (managed ${managed})`, async ({
    page,
  }) => {
    test.skip(!plugin, 'Set MARKBRIDGE_TEST_PLUGIN_ROOT for real Prism');
    await page.setViewportSize({ width: 390, height: 844 });
    const marked = block.replace(
      '<pre ',
      '<pre class="line-numbers ' + (managed ? 'wp-block-mbb-code' : 'wp-block-code') + '" ',
    );
    await setup(
      page,
      managed ? `<div class="mbb-document" data-mbb-content-view>${marked}</div>` : marked,
    );
    await page.locator(action).click();
    for (const file of [
      'prism/prism.js',
      'prism/plugins/toolbar/prism-toolbar.js',
      'prism/plugins/line-numbers/prism-line-numbers.js',
    ])
      await page.addScriptTag({ path: path.join(plugin, 'vendor', file) });
    if (managed) {
      await page.evaluate(() => {
        window.MBB_PRESENTATION = { codeScripts: [], codeStyles: [], lineNumbers: true };
        Prism.plugins.autoloader = {};
      });
      await page.addScriptTag({ path: path.join(plugin, 'presentation-loader.js') });
    } else
      await page.evaluate(() => Prism.highlightElement(document.querySelector('#original code')));
    const view = page.locator(modal + ' pre');
    await expect(view.locator('.token.keyword').first()).toBeVisible();
    await expect(page.locator('.code-toolbar ' + action)).toHaveCount(1);
    await expect(page.locator('.code-toolbar')).toHaveCount(1);
    await expect(page.locator('#original')).toHaveCount(1);
    expect(await view.textContent()).toBe(text);
    const rows = view.locator(':scope > [data-line]');
    await expect(rows).toHaveCount(text.split('\n').length - 1);
    await expect(rows.first()).toHaveAttribute('data-line', '17');
    await expect(rows.last()).toHaveAttribute('data-line', String(15 + text.split('\n').length));
    await page.locator(modal + ' .pagenest-code-copy').click();
    expect(await page.evaluate(() => window.result)).toBe(text);
    await page.keyboard.press('Escape');
    await expect(page.locator(action)).toBeFocused();
    expect(await page.locator('#original code').textContent()).toBe(text);
    if (managed) await expect(page.locator('#original')).not.toHaveAttribute('data-pagenest-code');
  });
