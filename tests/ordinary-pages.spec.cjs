const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const manifest = fs.readFileSync(path.join(__dirname, '../assets/manifest.php'), 'utf8');
const headerStyle = manifest.match(/'header_reading_css' => '([^']+)'/)[1];

for (const width of [320, 390, 1440]) {
  test.describe('Ordinary pages at ' + width, () => {
    test.use({ viewport: { width, height: width < 800 ? 844 : 900 }, hasTouch: width < 800 });

    test.beforeEach(async ({ page, baseURL }) => {
      await page.route('**/*', (route) =>
        new URL(route.request().url()).origin === new URL(baseURL).origin
          ? route.continue()
          : route.abort(),
      );
      await page.goto('/page-archives.html');
      // Match the mobile header enqueued by reading-tools.php, missing in the PHP stub.
      await page.addStyleTag({ url: '/assets/' + headerStyle });
      // The PHP fixture omits the native page and presentation classes.
      await page.evaluate(() => {
        document.body.classList.add('page', 'pagenest-context-topic', 'pagenest-layout-standard');
        document.querySelector('article.pagenest-page').classList.add('type-page');
      });
    });

    test('long titles wrap without changing the tool and directory layouts', async ({ page }) => {
      const checks = await page.evaluate(() => {
        const article = document.querySelector('article.pagenest-page');
        const heading = article.querySelector('h1');
        heading.textContent = '关于城市漫步笔记 ' + 'UrbanFieldNotes'.repeat(4);
        const label = article.querySelector('.pagenest-entry-labels a');
        const height = () => label.getBoundingClientRect().height;
        const plain = height();
        const overflow = Math.max(
          heading.scrollWidth - heading.clientWidth,
          document.documentElement.scrollWidth - innerWidth,
        );
        article.classList.add('pagenest-tool-page');
        const tool = height();
        article.classList.remove('pagenest-tool-page');
        const directory = document.createElement('div');
        directory.className = 'pagenest-content-resources';
        article.querySelector('.pagenest-article-body').append(directory);
        const resources = height();
        directory.remove();
        document.body.classList.remove('pagenest-context-topic');
        return { plain, overflow, tool, resources, defaultHeight: height() };
      });
      expect(checks.overflow).toBe(0);
      expect(checks.plain).toBeGreaterThanOrEqual(40);
      expect(checks.tool).toBe(checks.defaultHeight);
      expect(checks.resources).toBe(checks.defaultHeight);
    });

    test('archive links use the title column, including the space after a short title', async ({
      page,
    }) => {
      const link = page.locator('.pagenest-archive-month li a').first();
      await link.evaluate((a) => {
        a.textContent = 'Notes';
        a.href = '#notes';
        a.id = 'notes';
        a.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
      const rect = await link.boundingBox();
      expect(rect.height).toBeGreaterThanOrEqual(40);
      const edge = await link.evaluate((a) => {
        const row = a.closest('li').getBoundingClientRect();
        return { x: row.right - 8, y: row.top + row.height / 2 };
      });
      if (width < 800) await page.touchscreen.tap(edge.x, edge.y);
      else await page.mouse.click(edge.x, edge.y);
      await expect(page).toHaveURL(/#notes$/);
    });

    test('fragment links clear the sticky header and native page numbers are touchable', async ({
      page,
    }) => {
      // wp_link_pages() is a no-op in verify-theme.php.
      await page.locator('.pagenest-article-body').evaluate((body) => {
        body.innerHTML = `
          <nav class="pagenest-pagination">
            <span class="post-page-numbers current" aria-current="page">1</span>
            <a class="post-page-numbers" href="#route">2</a>
          </nav>
          <p style="min-height:120vh">Directions</p>
          <section id="route"><h2>Route</h2></section>
          <p style="min-height:120vh">More notes</p>`;
      });
      const number = page.locator('a.post-page-numbers');
      const box = await number.boundingBox();
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
      if (width < 800) await number.tap();
      else await number.press('Enter');
      await expect(page).toHaveURL(/#route$/);
      const target = page.locator('#route');
      await expect(target).toBeInViewport();
      await expect
        .poll(() =>
          target.evaluate((el) => {
            const bottom = document
              .querySelector('.pagenest-header')
              .getBoundingClientRect().bottom;
            const top = el.getBoundingClientRect().top;
            return top > bottom && top < bottom + 80;
          }),
        )
        .toBe(true);
      await page.goBack();
      await expect(number).toBeInViewport();
    });
  });
}
