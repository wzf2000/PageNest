const { test, expect } = require('@playwright/test');

test('home does not link to the empty topics placeholder', async ({ page }) => {
  await page.goto('/home-default.html');
  await expect(page.locator('#topics')).toBeVisible();
  await expect(page.locator('.pagenest-hero-actions [href="#topics"]')).toHaveCount(0);
  await expect(page.locator('.pagenest-hero-actions .pagenest-button')).toHaveAttribute(
    'href',
    /\/post-2000$/,
  );
});

test('only the art panel paints the hero when presentation follows editorial', async ({ page }) => {
  await page.goto('/editorial-home-image.html');
  // Header style dependencies can put presentation after editorial.
  await page.locator('link[href*="/presentation-"]').evaluate((link) => document.head.append(link));
  await expect(page.locator('.pagenest-hero')).toHaveCSS('background-image', 'none');
  await expect(page.locator('.pagenest-hero-art')).toHaveCSS('background-image', /fixture-cover/);
});

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [1440, 900],
]) {
  test.describe(`home entry at ${width}px`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 768, reducedMotion: 'reduce' });

    test('topic jump is reachable and the first topic stays clear of the header', async ({
      page,
    }) => {
      await page.goto('/editorial-home-image.html');
      const actions = page.locator('.pagenest-hero-actions');
      const topics = actions.locator('[href="#topics"]');
      const first = page.locator('#topics .pagenest-topic-grid a').first();
      expect((await topics.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await expect(first.locator('h3')).toBeInViewport({ ratio: 1 });
      if (width < 768) {
        await topics.tap();
      } else {
        await actions.locator('.pagenest-button').focus();
        await page.keyboard.press('Tab');
        await expect(topics).toBeFocused();
        await page.keyboard.press('Enter');
      }
      await expect(page).toHaveURL(/#topics$/);
      const header = await page.locator('.pagenest-header').boundingBox();
      expect((await page.locator('#topics').boundingBox()).y).toBeGreaterThanOrEqual(
        header.y + header.height,
      );
      await page.keyboard.press('Tab');
      await expect(first).toBeFocused();
      await expect(first).toHaveAttribute('href', /\/topic$/);
    });

    test('long names and titles wrap without displacing adjacent cards', async ({ page }) => {
      await page.goto('/editorial-home-image.html');
      const first = page.locator('#topics a').first();
      const before = await first.boundingBox();
      const long = 'DataStructure'.repeat(8);
      await page.evaluate((text) => {
        for (const selector of [
          '.pagenest-hero h1',
          '.pagenest-hero-copy p',
          '#topics h3',
          '.pagenest-topic-status',
          '.pagenest-home-posts h2 a',
        ])
          document.querySelector(selector).textContent = text;
      }, long);
      expect((await first.boundingBox()).width).toBeCloseTo(before.width);
      const titles = page.locator('.pagenest-home-posts h2');
      await expect(titles.first()).toHaveText(long);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width >= 1024) {
        const firstTitle = await titles.first().boundingBox();
        expect((await titles.nth(1).boundingBox()).y).toBeCloseTo(firstTitle.y);
      }
    });
  });
}
