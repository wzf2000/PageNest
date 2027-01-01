const { test, expect } = require('./keyboard-fixture.cjs');
const fs = require('node:fs');
const path = require('node:path');
const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const files = Object.fromEntries(
  [...manifest.matchAll(/'([^']+)' => '([^']+)'/g)].map((m) => [m[1], m[2]]),
);
const sample = '<p>' + '这段文字演示了在长文中跳转前后的阅读位置。'.repeat(20) + '</p>';
const chapters = Array.from(
  { length: 12 },
  (_, i) => `<h2 id="sec-${i}">Section ${i}</h2>${sample}`,
).join('');
const outline = '.pagenest-toc';
const back = '.pagenest-reading-return';
async function fixture(page, body) {
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
  );
  await page.route('**/article-public.html', async (route) => {
    const response = await route.fetch();
    const html = (await response.text())
      .replace('lang="zh-CN"', 'lang="en"')
      .replace(
        /<div class="pagenest-article-body">[\s\S]*?(?=<footer class="pagenest-article-footer">)/,
        `<div class="pagenest-article-body">${body}</div>`,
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
  await page.goto('/article-public.html');
}
const atLine = async (node) => {
  await node.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  return (await node.boundingBox()).y;
};
const link = (page, id) => page.locator(`${outline} a[href="#${id}"]`);
async function landed(page, id) {
  await expect(page.locator(back)).toHaveCount(1);
  await expect
    .poll(() =>
      page
        .locator('#' + id)
        .evaluate((n) =>
          Math.abs(n.getBoundingClientRect().top - parseFloat(getComputedStyle(n).scrollMarginTop)),
        ),
    )
    .toBeLessThan(2);
}

test('return keeps an original heading through a fold change and a font change', async ({
  page,
  fullTab,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixture(
    page,
    `<details id="prior"><summary>Show more</summary>${sample}</details>${chapters}`,
  );
  const source = page.locator('#sec-3');
  const y = await atLine(source);
  await link(page, 'sec-9').focus();
  await page.keyboard.press('Enter');
  await landed(page, 'sec-9');
  await expect(page.locator('#sec-9')).toBeFocused();
  await page.locator('#prior').evaluate((n) => (n.open = true));
  await page.getByRole('button', { name: 'Reading and more', exact: true }).click();
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click();
  await page.locator('[data-reader-preference="size"][value="22"]').check();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+' + fullTab);
  await expect(page.locator('.pagenest-return-fold')).toBeFocused();
  await page.keyboard.press('Shift+' + fullTab);
  await expect(page.locator(back)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(source).toBeFocused();
  expect(Math.abs((await source.boundingBox()).y - y)).toBeLessThan(2);
  await expect(page.locator(back)).toHaveCount(0);
  await page.keyboard.press(fullTab);
  await expect(source).not.toHaveAttribute('tabindex');
});

test('a newly closed source returns to its summary and does not force the fold open', async ({
  page,
}) => {
  await fixture(
    page,
    `${sample}<details id="source" open><summary>Notes</summary><h2 id="inner">Inside</h2>${sample}</details>${chapters}`,
  );
  await atLine(page.locator('#inner'));
  await link(page, 'sec-5').click();
  await landed(page, 'sec-5');
  await page.locator('#source').evaluate((el) => (el.open = false));
  await page.locator(back).click();
  await expect(page.locator('#source summary')).toBeFocused();
  await expect(page.locator('#source')).not.toHaveAttribute('open');
  const header = await page.locator('.pagenest-header').boundingBox();
  expect((await page.locator('#source summary').boundingBox()).y).toBeGreaterThan(
    header.y + header.height,
  );
});

test('return asks a teaching stage to reveal its original text without changing the fragment', async ({
  page,
}) => {
  await fixture(
    page,
    `${sample}<section id="lesson"><h2 id="old">Earlier step</h2>${sample}</section><section id="following" hidden><h2 id="new">Next step</h2>${sample}</section>${chapters}`,
  );
  await page.evaluate(() => {
    const first = document.getElementById('lesson');
    const second = document.getElementById('following');
    window.MarkBridgeTeaching = {
      revealTarget(node) {
        first.hidden = second.contains(node);
        second.hidden = !first.hidden;
        document.dispatchEvent(new Event('mbb:teaching-change'));
      },
    };
  });
  const old = page.locator('#old');
  const top = await atLine(old);
  await link(page, 'new').click();
  await landed(page, 'new');
  await expect(old).toBeHidden();
  await page.locator(back).click();
  await expect(old).toBeFocused();
  expect(Math.abs((await old.boundingBox()).y - top)).toBeLessThan(2);
  await expect(page).toHaveURL(/#new$/);
});

test('return from a desktop admin header to a phone uses the new reading line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixture(page, chapters);
  await page.evaluate(() => {
    const bar = document.createElement('div');
    bar.id = 'wpadminbar';
    document.body.prepend(bar);
  });
  await page.addStyleTag({
    content:
      '@media(min-width:1024px){#wpadminbar{position:fixed;top:0;height:32px;width:100%}.pagenest-header{top:32px}}',
  });
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  const source = page.locator('#sec-2');
  await expect
    .poll(() => source.evaluate((el) => parseFloat(getComputedStyle(el).scrollMarginTop)))
    .toBeGreaterThan(120);
  await atLine(source);
  await link(page, 'sec-7').click();
  await landed(page, 'sec-7');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.pagenest-article-footer ' + back)).toBeVisible();
  await expect
    .poll(() => source.evaluate((el) => parseFloat(getComputedStyle(el).scrollMarginTop)))
    .toBeLessThan(100);
  await page.locator(back).click();
  await expect(source).toBeFocused();
  await expect(page.locator('.pagenest-header')).toBeInViewport({ ratio: 1 });
  const header = await page.locator('.pagenest-header').boundingBox();
  expect(Math.abs((await source.boundingBox()).y - header.y - header.height - 24)).toBeLessThan(2);
});

test('phone return survives a collapsed directory branch and an already aligned link', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await fixture(
    page,
    `<h2 id="root">Start</h2>${sample}<h3 id="nested">Details</h3>${sample}${chapters}`,
  );
  const before = await atLine(page.locator('#sec-4'));
  const contents = page.getByRole('button', { name: 'Contents', exact: true });
  await contents.click();
  await link(page, 'nested').click();
  await landed(page, 'nested');
  await contents.click();
  await link(page, 'nested').click();
  await landed(page, 'nested');
  await contents.click();
  await link(page, 'root').locator('..').getByRole('button').click();
  await expect(link(page, 'nested')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.locator(back).click();
  expect(Math.abs((await page.locator('#sec-4').boundingBox()).y - before)).toBeLessThan(2);
  await expect(page.locator(back)).toHaveCount(0);
  await expect(page.locator('#sec-4')).toBeFocused();
});

test('short articles and the no-headings fallback get no return affordance', async ({ page }) => {
  await fixture(page, '<h2 id="short">Start</h2><h2 id="end">End</h2>');
  await link(page, 'end').click();
  await expect(page).toHaveURL(/#end$/);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await expect(page.locator(back)).toHaveCount(0);
  await page.unroute('**/article-public.html');
  await fixture(page, sample.repeat(16));
  await page.locator('.pagenest-toc a').click();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await expect(page.locator(back)).toHaveCount(0);
});

test('a body link can return while cancelled and modified clicks and reload leave no stale action', async ({
  page,
}) => {
  await fixture(page, `<a id="reference" href="#sec-2">Read section 2</a>${chapters}`);
  await page.locator('#reference').click();
  await expect(page).toHaveURL(/#sec-2$/);
  await landed(page, 'sec-2');
  await page.locator(back).click();
  await expect(page.locator('#reference')).toBeFocused();
  await expect(page.locator(back)).toHaveCount(0);
  await link(page, 'sec-2').evaluate(async (a) => {
    for (const options of [
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { altKey: true },
      { button: 1 },
      {},
    ]) {
      a.addEventListener('click', (e) => e.preventDefault(), { once: true });
      a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...options }));
      await new Promise(requestAnimationFrame);
    }
  });
  await expect(page.locator(back)).toHaveCount(0);
  await link(page, 'sec-6').click();
  await landed(page, 'sec-6');
  await page.reload();
  await expect(page.locator(back)).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('a visible linked code range explains the section address only for that jump', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const range = '#mbb-code/example/steps/L7-L8';
  await fixture(
    page,
    `<a href="${range}">Read the example</a>${sample}
     <h2 id="example-heading">Example</h2>
     <div id="example"><div role="tabpanel" class="mbb-code-tab" id="steps">
       <pre><span class="mbb-code-line" data-mbb-selected data-line="7">Seven</span>\n<span class="mbb-code-line" data-mbb-selected data-line="8">Eight</span></pre>
     </div></div>${chapters}`,
  );
  await page.getByRole('link', { name: 'Read the example' }).click();
  await expect(page).toHaveURL(/#mbb-code\/example\/steps\/L7-L8$/);
  await atLine(page.locator('#example-heading'));
  await link(page, 'sec-6').click();
  await landed(page, 'sec-6');
  const shortcut = page.locator(back);
  await expect(shortcut).toHaveAccessibleName('Back to reading');
  await expect(shortcut).toHaveAccessibleDescription('Keeps section URL');
  await expect(shortcut.locator('small')).toBeVisible();
  await link(page, 'sec-2').click();
  await landed(page, 'sec-2');
  await expect(shortcut.locator('small')).toHaveCount(0);
  await expect(shortcut).not.toHaveAttribute('aria-describedby');
  await shortcut.click();
  await expect(page).toHaveURL(/#sec-2$/);
  await expect(page.locator('#sec-6')).toBeInViewport();
});

test('a linked pre remains reachable across sibling teaching steps when controls occupy the reading line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await fixture(
    page,
    `<a href="#mbb-code/guide/sheet/L10">Selected line</a>${sample}
    <div data-mbb-teaching="steps"><section id="from" data-mbb-teaching="step">
      <div id="controls" style="height:150px">Stage controls</div>
      <div id="guide"><div role="tabpanel" class="mbb-code-tab" id="sheet">
        <pre id="original"><span class="mbb-code-line" data-line="10" data-mbb-selected>Ten</span></pre>
      </div></div>
    </section>
    <section id="other" data-mbb-teaching="step" hidden><h2 id="destination">Other step</h2>${sample}</section>
    </div>${chapters}`,
  );
  await page.evaluate(() => {
    const from = document.getElementById('from');
    const other = document.getElementById('other');
    window.MarkBridgeTeaching = {
      revealTarget(target) {
        from.hidden = other.contains(target);
        other.hidden = !from.hidden;
        document.dispatchEvent(new Event('mbb:teaching-change'));
      },
    };
  });
  await page.getByRole('link', { name: 'Selected line' }).click();
  await expect(page).toHaveURL(/#mbb-code\/guide\/sheet\/L10$/);
  await page.locator('#controls').evaluate((el) => {
    const top = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--pagenest-anchor-top'),
    );
    scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' });
  });
  const code = page.locator('#original');
  const y = (await code.boundingBox()).y;
  await link(page, 'destination').click();
  await landed(page, 'destination');
  await expect(code).toBeHidden();
  await page.locator(back).click();
  await expect(code).toBeFocused();
  expect(Math.abs((await code.boundingBox()).y - y)).toBeLessThan(2);
  await expect(page).toHaveURL(/#destination$/);
});

test('the landscape outline keeps the reader in place and returns only the latest jump', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await fixture(page, chapters);
  const tools = page.locator('.pagenest-header .pagenest-reading-tools');
  const opener = tools.getByRole('button', { name: 'Contents', exact: true });
  const summary = page.locator('.pagenest-article-body .pagenest-toc > summary');
  const y = () => page.evaluate(() => scrollY);
  await expect(summary).toHaveCount(1);
  await atLine(page.locator('#sec-8'));
  const start = await y();
  await expect(opener).toBeInViewport({ ratio: 1 });
  await opener.click();
  await expect(page.locator('dialog[open] .pagenest-toc')).toHaveCount(1);
  expect(Math.abs((await y()) - start)).toBeLessThan(2);
  await link(page, 'sec-3').click();
  await landed(page, 'sec-3');
  const first = await y();
  await expect(tools.locator(back)).toBeInViewport({ ratio: 1 });
  await opener.press('Enter');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(summary).toHaveCount(1);
  expect(Math.abs((await y()) - first)).toBeLessThan(2);
  await opener.press('Enter');
  await link(page, 'sec-9').click();
  await landed(page, 'sec-9');
  await expect(tools.locator(back)).toBeInViewport({ ratio: 1 });
  const count = await page.evaluate(() => history.length);
  await tools.locator(back).click();
  await expect(page.locator('#sec-3')).toBeFocused();
  await expect(page).toHaveURL(/#sec-9$/);
  expect(await page.evaluate(() => history.length)).toBe(count);
  expect(Math.abs((await y()) - first)).toBeLessThan(2);
  await expect(page.locator(back)).toHaveCount(0);
});

test('a short landscape article keeps its disclosure without an extra return shortcut', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await fixture(page, '<h2 id="intro">Intro</h2><p>Check the line.</p><h2 id="end">End</h2>');
  const toc = page.locator(outline);
  await expect(toc).not.toHaveAttribute('open');
  await toc.locator('summary').click();
  await expect(toc).toHaveAttribute('open');
  await link(page, 'end').click();
  await expect(page).toHaveURL(/#end$/);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await expect(page.locator(back)).toHaveCount(0);
  await expect(toc).toHaveCount(1);
});

async function openSteppedArticle(page) {
  await page.setViewportSize({ width: 900, height: 520 });
  await fixture(
    page,
    [
      '<div class="wp-block-mbb-steps" data-mbb-enhanced="true">',
      '<section data-mbb-teaching="step" id="lesson-start"><h2 id="lesson-intro">Overview</h2><div style="height:300vh"></div></section>',
      '<section data-mbb-teaching="step" id="lesson-choice"><h2 id="lesson-next">Practice</h2><div style="height:300vh"></div></section>',
      '<section data-mbb-teaching="step" id="lesson-origin">',
      '<h2 id="lesson-example">Examples</h2><div class="mbb-teaching-body">',
      '<div style="height:160vh"></div><div id="lesson-gap" style="height:38vh"></div>',
      '<p id="lesson-reading">Check both samples before continuing.</p>',
      '<div class="wp-block-mbb-code-tabs"><button role="tab" aria-selected="true">First sample</button></div>',
      '<div class="wp-block-mbb-code-tabs"><button role="tab" aria-selected="true">More samples</button></div>',
      '<div style="height:250vh"></div></div></section></div>',
    ].join(''),
  );
  await page.evaluate(() => {
    window.MarkBridgeTeaching = {
      revealTarget(node) {
        const step = node.closest('[data-mbb-teaching="step"]');
        if (!step) return;
        for (const sibling of step.parentElement.children) sibling.hidden = sibling !== step;
      },
    };
    window.MarkBridgeTeaching.revealTarget(document.getElementById('lesson-example'));
  });
  await atLine(page.locator('#lesson-gap'));
  const paragraph = page.locator('#lesson-reading');
  await expect(paragraph).toBeInViewport({ ratio: 1 });
  const top = (await paragraph.boundingBox()).y;
  await page.getByRole('button', { name: 'Contents', exact: true }).click();
  await link(page, 'lesson-intro').click();
  await expect(page).toHaveURL(/#lesson-intro$/);
  await page.evaluate(() =>
    window.MarkBridgeTeaching.revealTarget(document.getElementById('lesson-intro')),
  );
  await expect(paragraph).toBeHidden();
  await landed(page, 'lesson-intro');
  await expect(page.locator(back)).toBeVisible();
  return top;
}

test('return finds the visible paragraph between lesson controls without claiming a linked line', async ({
  page,
}) => {
  const top = await openSteppedArticle(page);
  const count = await page.evaluate(() => history.length);
  await expect(page.locator('.pagenest-return-address')).not.toBeVisible();
  await page.locator(back).click();
  const paragraph = page.locator('#lesson-reading');
  await expect(paragraph).toBeFocused();
  await expect.poll(async () => Math.abs((await paragraph.boundingBox()).y - top)).toBeLessThan(2);
  await expect(page).toHaveURL(/#lesson-intro$/);
  expect(await page.evaluate(() => history.length)).toBe(count);
});

test('a later step choice wins over the temporary paragraph return point', async ({ page }) => {
  await openSteppedArticle(page);
  await page.evaluate(() =>
    window.MarkBridgeTeaching.revealTarget(document.getElementById('lesson-next')),
  );
  const count = await page.evaluate(() => history.length);
  await page.locator(back).click();
  await expect(page.locator(back)).toHaveCount(0);
  await expect(page.locator('#lesson-choice')).toBeVisible();
  await expect(page.locator('#lesson-origin')).toBeHidden();
  expect(await page.evaluate(() => history.length)).toBe(count);
});

test('return during a chapter jump keeps the original paragraph in place', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 520 });
  await fixture(
    page,
    [
      '<h2 id="jump-start">Preparation</h2>',
      '<p style="min-height:360vh">Read the instructions before moving on.</p>',
      '<h2 id="jump-middle">Practice</h2>',
      '<p id="jump-paragraph" style="min-height:16rem">Compare your notes with the previous example.</p>',
      '<h2 id="jump-end">Review</h2>',
      '<p style="min-height:150vh">Keep your notes for the next session.</p>',
    ].join(''),
  );
  await page.addStyleTag({ content: 'html { scroll-behavior: smooth; }' });
  const paragraph = page.locator('#jump-paragraph');
  await atLine(paragraph);
  await expect(paragraph).toBeInViewport({ ratio: 1 });
  const top = (await paragraph.boundingBox()).y;
  const startY = await page.evaluate(() => scrollY);
  await page.getByRole('button', { name: 'Contents', exact: true }).click();
  await link(page, 'jump-start').click();
  await page.waitForFunction((y) => scrollY < y - 1, startY);
  const button = page.locator(back);
  await button.evaluate((node) => {
    node.addEventListener(
      'click',
      () => {
        const heading = document.getElementById('jump-start');
        window.returnSample = {
          y: scrollY,
          heading: heading.getBoundingClientRect().bottom,
          fragment: location.hash,
          count: history.length,
        };
      },
      { once: true, capture: true },
    );
  });
  await button.click();
  const click = await page.evaluate(() => window.returnSample);
  expect(click.y).toBeLessThan(startY - 1);
  expect(click.heading).toBeLessThan(0);
  expect(click.fragment).toBe('#jump-start');
  await expect(paragraph).toBeFocused();
  const offsets = await paragraph.evaluate(async (node, origin) => {
    const values = [];
    for (let frame = 0; frame < 4; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      values.push(Math.abs(node.getBoundingClientRect().top - origin));
    }
    return values;
  }, top);
  expect(Math.max(...offsets)).toBeLessThan(2);
  await expect(page).toHaveURL(/#jump-start$/);
  expect(await page.evaluate(() => history.length)).toBe(click.count);
});
