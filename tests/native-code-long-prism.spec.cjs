// Run with the installed MarkBridge plugin root. Use its actual Prism and copy plugin.
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs');
const assets = path.resolve(__dirname, '../assets');
const manifest = Object.fromEntries(
  [
    ...fs
      .readFileSync(path.join(assets, 'manifest.php'), 'utf8')
      .matchAll(/'([^']+)' => '([^']+)'/g),
  ].map((m) => [m[1], m[2]]),
);
const plugin = process.env.MARKBRIDGE_TEST_PLUGIN_ROOT;
const unindented =
  'const message = "' +
  'example_value_'.repeat(9) +
  '";\n' +
  Array.from({ length: 72 }, (_, n) => `log(${n});`).join('\n') +
  '\n';
const indented =
  'const start = 1;\nconst message = "' +
  'native_text_'.repeat(11) +
  ' & coding";\n\tconsole.log(message);\nconst done = true;\n';
const mixed = [
  '',
  indented,
  '    const title = "一幅地图里的最短路径：从散步到图论";',
  '\tconst question = "怎样记下读书时遇到的好问题";',
  ...Array.from(
    { length: 72 },
    (_, i) =>
      [
        '    log("' + 'wrapped_value_'.repeat(11) + '");',
        '\tlog(1);',
        '',
        '    log(3);',
        '/* a comment',
        '   covering two lines */',
        '\t  ',
        'log(7);',
      ][i % 8],
  ),
].join('\n');
const samples = [unindented, indented, mixed];
const frames = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      ),
  );

// Measure the first visible glyph of each logical line independently of the
// production code, using its newline for an empty or whitespace-only line.
async function measure(page, state) {
  await frames(page);
  const data = await page.locator('pre').evaluateAll((blocks) =>
    blocks.map((pre) => {
      const code = pre.querySelector('code');
      const rows = Array.from(
        code.querySelectorAll('.line-numbers-rows > span'),
        (row) => row.getBoundingClientRect().top,
      );
      const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const starts = [];
      let leading = true;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (let i = 0; i < node.length; i++) {
          const ch = node.data[i];
          if (leading && (ch === '\n' || !/\s/.test(ch))) {
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const rects = Array.from(range.getClientRects());
            // A blank line has only zero-width rects. The one with the
            // greatest top is the newline itself, after any prior caret.
            starts.push(
              rects.find((r) => r.width > 0)?.top ?? Math.max(...rects.map((r) => r.top)),
            );
            leading = false;
          }
          if (ch === '\n') leading = true;
        }
      }
      const drift = starts.map((top, i) => Math.abs(top - starts[0] - (rows[i] - rows[0])));
      return {
        text: code.textContent,
        rows: rows.length,
        lines: starts.length,
        maxDrift: Math.max(...drift),
        lastDrift: drift.at(-1),
        overflow: pre.scrollWidth - pre.clientWidth,
        mode: pre.dataset.pagenestCode,
        left: pre.scrollLeft,
      };
    }),
  );
  expect(data).toHaveLength(samples.length);
  for (const [i, row] of data.entries()) {
    expect(row.text).toBe(samples[i]);
    delete row.text;
    expect(row.rows).toBe(samples[i].split(/\n(?!$)/).length);
    expect(row.lines).toBe(row.rows);
    expect(row.maxDrift, `${state}, block ${i + 1}${JSON.stringify(row)}`).toBeLessThanOrEqual(2);
    if (state === 'initial' || state === 'restored') {
      expect(row.mode).toBe('scroll');
      expect(row.overflow).toBeGreaterThan(0);
    } else {
      expect(row.mode).toBe('wrap');
      expect(row.overflow).toBeLessThanOrEqual(1);
    }
  }
  return data;
}
for (const width of [390, 1440])
  for (const late of [false, true]) {
    test(`long native Prism lines keep gutter positions at ${width}px (Prism ${late ? 'late' : 'first'})`, async ({
      browser,
    }, testInfo) => {
      test.skip(!plugin, 'Set MARKBRIDGE_TEST_PLUGIN_ROOT to run against bundled Prism');
      const vendor = path.join(plugin, 'vendor/prism');
      const page = await browser.newPage({
        viewport: { width, height: 844 },
        isMobile: width < 768,
        hasTouch: width < 768,
      });
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.route('**/*', (route) => {
        errors.push('Unexpected request');
        return route.abort();
      });
      const report = { width, late, engine: browser.browserType().name() };
      try {
        const html = samples
          .map(
            (text) =>
              `<pre class="line-numbers language-javascript"><code class="language-javascript">${text.replaceAll('&', '&amp;')}</code></pre>`,
          )
          .join('');
        await page.setContent(
          `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body class="pagenest-site"><main class="pagenest-main"><div class="pagenest-reading-grid"><div class="pagenest-article-column"><article class="pagenest-article type-post status-publish"><div class="pagenest-article-body">${html}</div></article></div></div></main></body>`,
        );
        for (const file of [
          'themes/prism.css',
          'plugins/line-numbers/prism-line-numbers.css',
          'plugins/toolbar/prism-toolbar.css',
        ])
          await page.addStyleTag({ path: path.join(vendor, file) });
        for (const key of [
          'css',
          'content',
          'appearance',
          'editorial',
          'presentation_css',
          'native_code_css',
        ])
          await page.addStyleTag({ path: path.join(assets, manifest[key]) });
        await page.evaluate(() => {
          window.Prism = { manual: true };
          document.execCommand = (cmd) => {
            if (cmd === 'copy')
              window.copyAttempt =
                document.activeElement?.value ||
                document.querySelector('textarea')?.value ||
                String(getSelection());
            return false;
          };
        });
        const prism = async () => {
          for (const name of [
            '../clipboard/clipboard.min.js',
            'prism.js',
            'plugins/toolbar/prism-toolbar.js',
            'plugins/copy-to-clipboard/prism-copy-to-clipboard.js',
            'plugins/line-numbers/prism-line-numbers.js',
          ]) {
            if (name.includes('copy-to-clipboard'))
              expect(await page.evaluate(() => !!window.ClipboardJS)).toBe(true);
            await page.addScriptTag({ path: path.join(vendor, name) });
          }
          await page.evaluate(() =>
            document.querySelectorAll('pre code').forEach((code) => Prism.highlightElement(code)),
          );
          await frames(page);
        };
        if (!late) await prism();
        await page.addScriptTag({ path: path.join(assets, manifest.native_code_js) });
        const buttons = page.locator('.pagenest-code-wrap');
        await expect(buttons).toHaveCount(samples.length);
        const pre = page.locator('pre').first();
        await pre.focus();
        await page.keyboard.press('ArrowRight');
        const left = await pre.evaluate((n) => n.scrollLeft);
        expect(left).toBeGreaterThan(0);
        if (!late) report.initial = await measure(page, 'initial');
        for (const button of await buttons.all()) {
          await button.focus();
          await page.keyboard.press('Enter');
        }
        if (late) await prism();
        await expect(page.locator('.toolbar .pagenest-code-wrap')).toHaveCount(samples.length);
        report.wrapped = await measure(page, 'wrapped');
        await page.evaluate(() =>
          scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
        );
        expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
        report.scrolled = await measure(page, 'scrolled');
        for (const [i, button] of (await page.locator('.toolbar-item button').all()).entries()) {
          await button.click();
          expect(await page.evaluate(() => window.copyAttempt)).toBe(samples[i]);
        }
        await expect(page.locator('.toolbar-item button')).toHaveCount(samples.length);
        await page.setViewportSize({ width: width === 390 ? 320 : 390, height: 844 });
        report.resized = await measure(page, 'resized');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        for (const button of await buttons.all()) await button.click();
        report.restored = await measure(page, 'restored');
        expect(Math.abs(report.restored[0].left - left)).toBeLessThanOrEqual(1);
        expect(errors).toEqual([]);
      } finally {
        fs.writeFileSync(testInfo.outputPath('long-lines.json'), JSON.stringify(report, null, 2));
        await page.close();
      }
    });
  }
