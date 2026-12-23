const { test, expect } = require('./keyboard-fixture.cjs');

const toggle = '.pagenest-home-compact input';
const latest = '#pagenest-latest';
const targets = '.pagenest-topic-grid > a, .pagenest-home-posts h2 a';
const links = (page) =>
  page
    .locator(targets)
    .evaluateAll((items) =>
      items.map((a) => [a.href, a.querySelector('h3')?.textContent || a.textContent]),
    );

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [1440, 900],
]) {
  test.describe('Home compact list at ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 768, reducedMotion: 'reduce' });
    test('keeps destinations in order, reuses the cards and restores the original view', async ({
      page,
      fullTab,
    }) => {
      await page.goto('/editorial-home-image.html');
      const list = page.locator(toggle);
      const label = page.locator('.pagenest-home-compact');
      const titles = page.locator(latest + ' .pagenest-entry h2 a');
      const heightOf = (s) => page.locator(s).evaluate((el) => el.offsetHeight);
      const before = await links(page);
      const original = await heightOf(latest);
      const firstTopic = await heightOf('#topics .pagenest-topic-grid');
      await expect(list).not.toBeChecked();
      await expect(list).toHaveAccessibleName('紧凑列表');
      await expect(label).toBeInViewport({ ratio: 1 });
      expect((await label.boundingBox()).height).toBeGreaterThanOrEqual(44);
      const title = await titles.first().elementHandle();
      if (width < 768) {
        await label.tap();
      } else {
        await page.locator('.pagenest-hero-actions .pagenest-button').focus();
        await page.keyboard.press('Shift+' + fullTab);
        await expect(list).toBeFocused();
        await page.keyboard.press('Space');
      }
      await expect(list).toBeChecked();
      await expect(
        page.locator(
          '.pagenest-entry-image:visible, .pagenest-excerpt:visible, .pagenest-topic-description:visible',
        ),
      ).toHaveCount(0);
      await expect(page.locator('#topics .pagenest-topic-status')).toBeVisible();
      await expect(page.locator(latest + ' .pagenest-author time:visible')).toHaveCount(4);
      expect(await heightOf(latest)).toBeLessThan(original);
      expect(await heightOf('#topics .pagenest-topic-grid')).toBeLessThan(firstTopic);
      expect(await links(page)).toEqual(before);
      expect(await titles.first().evaluate((el, node) => el === node, title)).toBe(true);
      await page.locator('.pagenest-hero-actions [href="#pagenest-latest"]').click();
      await expect(page.locator(latest)).toBeFocused();
      await expect(titles.last()).toBeInViewport({ ratio: 1 });
      await list.uncheck();
      await expect(page.locator('.pagenest-entry-image').first()).toBeVisible();
      await expect(page.locator('.pagenest-topic-description').first()).toBeVisible();
      expect(await heightOf(latest)).toBe(original);
      expect(await links(page)).toEqual(before);
    });
  });
}

test('empty home and ordinary lists do not offer the switch', async ({ page }) => {
  await page.goto('/home-default.html');
  await expect(page.locator(toggle)).toBeHidden();
  await expect(page.locator('.pagenest-home-posts p')).toBeVisible();
  await page.goto('/list-standard.html');
  await expect(page.locator(toggle)).toHaveCount(0);
  await expect(page.locator('.pagenest-excerpt').first()).toBeVisible();
});

test.describe('Native home display', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  test('composed sections keep the configured order, metadata and guide without scripts', async ({
    page,
  }) => {
    await page.goto('/home-composed.html');
    const before = await links(page);
    await page.locator(toggle).check();
    await expect(page.locator('.pagenest-entry-image:visible')).toHaveCount(0);
    await expect(page.locator('.pagenest-reading-meta').first()).toBeVisible();
    const guide = page.locator('[data-pagenest-home-module="destinations"] a');
    await expect(guide).toHaveAttribute('href', /post-1006$/);
    await expect(guide.locator('h3')).toBeVisible();
    await expect(guide.locator('p')).toBeHidden();
    await expect(
      page.locator('[data-pagenest-home-module="updated"] .pagenest-entry h2 a').first(),
    ).toBeVisible();
    expect(await links(page)).toEqual(before);
    await page.locator(toggle).uncheck();
    await expect(guide.locator('p')).toBeVisible();
  });
});
