const { test, expect } = require('./keyboard-fixture.cjs');

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [1440, 900],
]) {
  test.describe('Home shortcuts at ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 768, reducedMotion: 'reduce' });

    test('one step to the latest section, with no extra row or page load', async ({
      page,
      fullTab,
    }) => {
      await page.goto('/editorial-home-image.html');
      const actions = page.locator('.pagenest-hero-actions');
      const archive = actions.locator('.pagenest-button');
      const topics = actions.locator('a[href="#topics"]');
      const jump = actions.locator('a[href="#pagenest-latest"]');
      const latest = page.locator('[data-pagenest-home-module="latest"]');
      await expect(archive).toHaveAttribute('href', /\/post-2000$/);
      await expect(jump).toHaveAccessibleName('最新文章');
      await expect(jump).toBeInViewport({ ratio: 1 });
      const boxes = await actions.locator('a').evaluateAll((links) =>
        links.map((a) => {
          const { top, height, width } = a.getBoundingClientRect();
          return { top, height, width };
        }),
      );
      expect(boxes).toHaveLength(3);
      for (const box of boxes) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.top).toBeCloseTo(boxes[0].top);
      }
      const navigations = [];
      page.on('request', (req) => {
        if (req.isNavigationRequest()) navigations.push(req.url());
      });
      if (width < 768) {
        await jump.tap();
      } else {
        await archive.focus();
        await page.keyboard.press(fullTab);
        await expect(topics).toBeFocused();
        await page.keyboard.press(fullTab);
        await expect(jump).toBeFocused();
        await page.keyboard.press('Enter');
      }
      await expect(page).toHaveURL(/#pagenest-latest$/);
      await expect(latest).toBeFocused();
      await expect(latest.locator('.pagenest-entry h2 a').first()).toBeInViewport({ ratio: 1 });
      const header = await page.locator('.pagenest-header').boundingBox();
      expect((await latest.boundingBox()).y).toBeGreaterThanOrEqual(header.y + header.height);
      expect(navigations).toEqual([]);
      await page.keyboard.press(fullTab);
      await expect(latest.locator('.pagenest-section-heading > a')).toBeFocused();
    });
  });
}

test('the empty latest section keeps its message without a shortcut', async ({ page }) => {
  await page.goto('/home-default.html');
  await expect(page.locator('[data-pagenest-home-module="latest"]')).toBeVisible();
  await expect(page.locator('a[href="#pagenest-latest"], #pagenest-latest')).toHaveCount(0);
});

test.describe('Native fragment navigation', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  test('with multiple post sections the shortcut skips featured and updated', async ({ page }) => {
    await page.goto('/home-composed.html');
    await page.locator('.pagenest-hero-actions a[href="#pagenest-latest"]').click();
    await expect(page).toHaveURL(/#pagenest-latest$/);
    await expect(page.locator('#pagenest-latest')).toHaveAttribute(
      'data-pagenest-home-module',
      'latest',
    );
    await expect(page.locator('#pagenest-latest .pagenest-entry h2 a').first()).toBeInViewport();
  });
});
