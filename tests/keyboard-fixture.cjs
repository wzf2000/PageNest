const { test: base, expect } = require('@playwright/test');

async function fullTabKey(browser) {
  if (process.platform !== 'darwin' || browser.browserType().name() !== 'webkit') return 'Tab';
  const page = await browser.newPage();
  try {
    // With macOS keyboard navigation off, Option-Tab also visits buttons and links.
    await page.setContent('<input><button>Next</button><input>');
    const first = page.locator('input').first();
    const button = page.getByRole('button');
    for (const key of ['Tab', 'Alt+Tab']) {
      await first.focus();
      await page.keyboard.press(key);
      if (await button.evaluate((el) => el === document.activeElement)) return key;
    }
    throw new Error('Neither native Tab shortcut reached the next button');
  } finally {
    await page.close();
  }
}

const test = base.extend({
  fullTab: [async ({ browser }, use) => use(await fullTabKey(browser)), { scope: 'worker' }],
});
module.exports = { test, expect };
