const { test, expect } = require('@playwright/test');

const endpoint = '**/wp-json/pagenest/v1/discovery?*';
const longToken = 'ReadingNotes'.repeat(10);
const item = {
  title: '阅读和整理笔记',
  url: '/article-public.html',
  excerpt: '阅读记录 ' + longToken,
  sections: [{ title: '阅读 ' + longToken, url: '/article-public.html#legacy-heading' }],
  kind_label: '文章',
};

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
]) {
  test(`header search stays in view and releases Tab focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route(endpoint, (r) => r.fulfill({ json: { items: [item] } }));
    await page.goto('/search-results.html');
    const panel = page.locator('.pagenest-header-search');
    await panel.locator(':scope > summary').click();
    const input = panel.locator('[name=s]');
    await input.fill('阅读');
    const section = panel.locator('.pagenest-search-section');
    await expect(section).toBeVisible();
    const bounds = await panel.locator('.pagenest-search-popover').evaluate((el) => ({
      fits: el.scrollWidth <= el.clientWidth,
      bottom: el.getBoundingClientRect().bottom,
    }));
    expect(bounds.fits).toBe(true);
    expect(bounds.bottom).toBeLessThanOrEqual(height);
    await input.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(section).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(panel).not.toHaveAttribute('open');
    await expect(page.locator('[data-pagenest-cycle-mode]').first()).toBeFocused();
  });
}

test('dismissed or composing text never starts a pending suggestion request', async ({ page }) => {
  const requests = [];
  await page.route(endpoint, (r) => {
    requests.push(new URL(r.request().url()).searchParams.get('q'));
    return r.fulfill({ json: { items: [item] } });
  });
  await page.goto('/search-discovery.html');
  const panel = page.locator('.pagenest-header-search');
  const toggle = panel.locator(':scope > summary');
  await toggle.click();
  const input = panel.locator('[name=s]');
  await input.fill('阅读');
  await input.press('Escape');
  await page.waitForTimeout(400);
  expect(requests).toEqual([]);
  await toggle.click();
  await expect(panel.locator('.pagenest-search-section')).toBeVisible();
  expect(requests).toEqual(['阅读']);
  await input.fill('阅读笔记');
  await input.evaluate((el) => {
    el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    el.value = '阅读笔记zheng';
    el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
  });
  await page.waitForTimeout(400);
  expect(requests).toEqual(['阅读']);
  await input.evaluate((el) => {
    el.value = '阅读笔记整理';
    el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
  });
  await expect(panel.locator('.pagenest-search-section')).toBeVisible();
  expect(requests).toEqual(['阅读', '阅读笔记整理']);
});

test('a narrow search result shows its match and wraps long section links', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/search-results.html');
  const result = page.locator('.pagenest-entry').first();
  await result.evaluate((card, token) => {
    const p = card.querySelector('.pagenest-excerpt');
    p.innerHTML = '文'.repeat(50) + '<mark>阅读</mark>' + '示例'.repeat(25);
    const list = document.createElement('ul');
    list.className = 'pagenest-search-sections';
    list.innerHTML = '<li><a href="/article-public.html#legacy-heading">' + token + '</a></li>';
    p.after(list);
  }, longToken);
  const clip = await result.evaluate((card) => {
    const p = card.querySelector('.pagenest-excerpt');
    return {
      match:
        p.querySelector('mark').getBoundingClientRect().bottom <= p.getBoundingClientRect().bottom,
      fits: card.scrollWidth <= card.clientWidth,
    };
  });
  expect(clip).toEqual({ match: true, fits: true });
});
