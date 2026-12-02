import { test as base, expect } from "@playwright/test";

/**
 * Shared test fixture: every test fails if the page logs a console error or
 * throws an uncaught exception, so runtime regressions surface automatically.
 */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(err.message));
      await use(errors);
      expect(errors, "console errors / uncaught exceptions").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Themes whose hero waits for a tap before the rest of the invitation shows (Portuguese v3's
 * "Tap to open"): tap it, retrying until the page has hydrated and the film has taken the tap.
 * A no-op for every other theme.
 */
export async function tapToOpen(page: import("@playwright/test").Page) {
  const hero = page.locator('[data-section="hero"][data-film="intro"]');
  if ((await hero.count()) === 0) return;
  await expect(async () => {
    const button = page.locator("[data-film-open]");
    if (await button.isVisible()) await button.click({ timeout: 1000 });
    await expect(hero).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}
