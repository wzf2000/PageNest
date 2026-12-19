const { test, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs');

const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const files = Object.fromEntries(
  [...manifest.matchAll(/'([^']+)' => '([^']+)'/g)].map((m) => [m[1], m[2]]),
);
const sample =
  'const label = "报告  &  表格";\n\t' + 'long_name_'.repeat(18) + ' = 42;\n\nprint(label)\n';
const block = `<pre><code>${sample.replaceAll('&', '&amp;')}</code></pre>`;
const toggle = '.pagenest-code-wrap';

async function render(page, body) {
  await page.setContent(
    `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main class="pagenest-main"><div class="pagenest-reading-grid">${body}</div></main>`,
  );
  await page.addStyleTag({ path: path.join(__dirname, '../assets', files.content) });
  await page.addScriptTag({ path: path.join(__dirname, '../assets', files.content_js) });
  await expect(page.locator(toggle)).toHaveCount(0);
  await page.addStyleTag({ path: path.join(__dirname, '../assets', files.native_code_css) });
  await page.addScriptTag({ path: path.join(__dirname, '../assets', files.native_code_js) });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}
function article(body, classes = 'status-publish') {
  return `<article class="pagenest-article type-post ${classes}"><div class="pagenest-article-body">${body}</div></article>`;
}

test('only overflowing public native code gets an independent switch; content and authored attributes survive', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await render(
    page,
    article(
      `<section id="one">${block}</section><section id="two">${block.replace('<pre>', '<pre id="original" tabindex="-1" aria-label="Example">')}</section><pre><code>42</code></pre>`,
    ),
  );
  const first = page.locator('#one');
  const pre = first.locator('pre');
  const action = first.locator(toggle);
  await expect(page.locator(toggle)).toHaveCount(2);
  await expect(action).toHaveAccessibleName('Wrap lines');
  await expect(pre).toHaveAttribute('tabindex', '0');
  await expect(page.locator('#original')).toHaveAttribute('tabindex', '-1');
  await expect(page.locator('#original')).toHaveAttribute('aria-label', 'Example');
  await action.focus();
  await page.keyboard.press('Space');
  await expect(action).toHaveAttribute('aria-pressed', 'true');
  await expect(action).toBeFocused();
  expect(await pre.evaluate((p) => p.scrollWidth <= p.clientWidth + 1)).toBe(true);
  expect(await pre.textContent()).toBe(sample);
  await expect(page.locator('#two ' + toggle)).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Enter');
  await expect(action).toHaveAttribute('aria-pressed', 'false');
  expect(await pre.evaluate((p) => p.scrollWidth > p.clientWidth)).toBe(true);
  expect(await pre.textContent()).toBe(sample);
});

test('a disclosure and a width change recheck overflow without duplicating controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await render(
    page,
    article(
      `<details><summary>Example</summary><pre><code>${'x'.repeat(60)}</code></pre></details>`,
    ),
  );
  await expect(page.locator(toggle)).not.toBeVisible();
  await page.locator('summary').click();
  await expect(page.locator(toggle)).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(toggle)).not.toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(toggle)).toBeVisible();
  await expect(page.locator(toggle)).toHaveCount(1);
});

test('late Prism markup keeps the same switch, keyboard focus and original copy callback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await render(page, article(block));
  const action = page.locator(toggle);
  await action.focus();
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    window.firstControl = document.querySelector('.pagenest-code-wrap');
    const pre = document.querySelector('pre');
    const host = document.createElement('div');
    host.className = 'code-toolbar';
    pre.before(host);
    host.append(pre);
    host.insertAdjacentHTML(
      'beforeend',
      '<div class="toolbar"><div class="toolbar-item"><button type="button">Copy</button></div></div>',
    );
    const code = pre.querySelector('code');
    const token = document.createElement('span');
    token.className = 'token';
    token.textContent = code.textContent;
    code.replaceChildren(token);
    host.querySelector('button').addEventListener('click', () => {
      window.copied = code.textContent;
    });
  });
  await expect(page.locator('.toolbar ' + toggle)).toBeFocused();
  await expect(action).toHaveCount(1);
  expect(await action.evaluate((el) => el === window.firstControl)).toBe(true);
  await expect(action).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Copy' }).click();
  expect(await page.evaluate(() => window.copied)).toBe(sample);
  expect(await page.locator('code .token').textContent()).toBe(sample);
});

test('an already wrapped WordPress block needs neither a second wrapping nor a copy action', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await render(
    page,
    article(
      '<style>.wp-block-code code {display:block;overflow-wrap:break-word;white-space:break-spaces}</style>' +
        block.replace('<pre>', '<pre class="wp-block-code">'),
    ),
  );
  expect(await page.locator('pre').evaluate((p) => p.scrollWidth <= p.clientWidth + 1)).toBe(true);
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.locator('pre')).not.toHaveAttribute('tabindex');
});

test('no changes to protected posts, pages, tools, comments, editors or managed blocks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const excluded = [
    'status-private',
    'status-draft',
    'status-publish post-password-required',
    'status-publish post-password-protected',
    'status-publish pagenest-page',
    'status-publish pagenest-tool-page',
  ]
    .map((flags) => article(block, flags))
    .join('');
  const managed = [
    'mbb-document',
    'wp-block-mbb-code-tabs',
    'wp-block-mbb-code-compare',
    'pagenest-tool-host',
    'editor-styles-wrapper',
  ]
    .map((name) => `<div class="${name}">${block}</div>`)
    .join('');
  await render(
    page,
    excluded +
      article(
        managed +
          block.replace('<pre>', '<pre class="wp-block-mbb-code">') +
          block.replace('<pre>', '<pre class="mbb-code-display">') +
          block.replace('<pre>', '<pre class="wp-block-mbb-math">') +
          `<pre>${sample}</pre><div contenteditable>${block}</div>`,
      ) +
      `<div class="pagenest-comments">${block}</div>`,
  );
  await expect(page.locator(toggle)).toHaveCount(0);
  await expect(page.locator('pre[tabindex]')).toHaveCount(0);
});
