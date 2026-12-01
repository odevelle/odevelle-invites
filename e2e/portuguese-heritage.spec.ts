import { expect, test } from "./fixtures";

/*
 * Portuguese Heritage (portuguese v3) with the demonstration couple, natasha-ryan.
 * Behaviour and content, not pixels: names, dates, sections in the PSD's order, the film's
 * states, the doors, the RSVP form, and no sideways scrolling at the brief's phone widths.
 */

const URL = "/sites/natasha-ryan";

test.describe("Portuguese Heritage", () => {
  test("sections in the PSD's order, with the couple's content", async ({ page }) => {
    await page.goto(URL);
    const order = await page.locator("main [data-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-section")));
    expect(order).toEqual(["hero", "date", "countdown", "story", "events", "transport", "rsvp", "finale"]);

    const hero = page.locator('[data-section="hero"]');
    await expect(hero.getByRole("heading", { level: 1 })).toHaveText(/Natasha Dsouza\s*&\s*Ryan Fernandes/);
    await expect(hero).toContainText("Serve one another");
    await expect(hero).toContainText("Galatians 5:13");
    await expect(hero).toContainText("Sunday, 14 February 2027");
    await expect(hero).toContainText("Goa, India");
    await expect(page.locator('[data-section="date"] time')).toHaveAttribute("datetime", "2027-02-14");
    await expect(page.locator('[data-section="events"] li')).toHaveCount(6);
    await expect(page.locator('[data-section="rsvp"]')).toContainText("Kindly respond by 6 February 2027.");
    await expect(page.locator('[data-section="finale"]')).toContainText("Natasha Dsouza & Ryan Fernandes");
    await expect(page.locator('[data-section="finale"] [role="img"]')).toHaveAttribute("aria-label", "Monogram N & R");
    await expect(page.locator("body")).not.toContainText("RVSP");
  });

  test("the countdown fills in once hydrated", async ({ page }) => {
    await page.goto(URL);
    const clock = page.locator('[data-section="countdown"] [data-countdown-ready]');
    await expect(clock).toHaveAttribute("data-countdown-ready", "true");
    await expect(clock).not.toContainText("—");
  });

  test("with reduced motion the hero is the still scene, words shown, no film downloaded", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    const videos: string[] = [];
    page.on("request", (r) => r.url().endsWith(".mp4") && videos.push(r.url()));
    await page.goto(URL);
    await expect(page.locator('[data-section="hero"]')).toHaveAttribute("data-film", "still");
    await expect(page.locator("#pt3-names")).toBeVisible();
    await expect(page.locator("[data-film-open]")).toBeHidden();
    expect(videos).toEqual([]);
    await context.close();
  });

  test("the film waits for a tap: nothing downloads until intent, then it plays", async ({ page }) => {
    const videos: string[] = [];
    page.on("request", (r) => r.url().endsWith(".mp4") && videos.push(r.url()));
    await page.goto(URL);
    const hero = page.locator('[data-section="hero"]');
    const open = page.getByRole("button", { name: /Open the invitation from/ });
    await expect(hero).toHaveAttribute("data-film", "intro");
    await expect(open).toBeVisible();
    await expect(page.getByText("Tap to open", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Skip introduction" })).toHaveCount(0);
    await page.waitForTimeout(1500);
    expect(videos).toEqual([]);

    await open.click();
    // Playing, or (in browsers without H.264, e.g. Playwright's Chromium) straight to the still with every word.
    await expect(hero).toHaveAttribute("data-film", /playing|loop|still/);
    await expect(open).toBeHidden();
    await expect(page.locator("#pt3-names")).toBeFocused();
    expect(videos.length).toBeGreaterThan(0);
  });

  test("scrolling on without opening settles the hero on the finished scene, words shown", async ({ page }) => {
    await page.goto(URL);
    const hero = page.locator('[data-section="hero"]');
    await expect(hero).toHaveAttribute("data-film", "intro");
    await page.locator('[data-section="story"]').scrollIntoViewIfNeeded();
    await expect(hero).toHaveAttribute("data-film", "still");
    await expect(hero).toHaveAttribute("data-cues", "quote names rest");
  });

  test("doors open as their ceremony comes into view, and a tap closes them", async ({ page }) => {
    await page.goto(URL);
    const church = page.locator('[data-door="nuptials"]');
    await church.scrollIntoViewIfNeeded();
    await expect(church).toHaveAttribute("data-open", "true");
    const toggle = church.getByRole("button");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(church).toHaveAttribute("data-open", "false");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  test("the RSVP form is the shared, connected one", async ({ page }) => {
    await page.goto(URL);
    const rsvp = page.locator('[data-section="rsvp"]');
    await expect(rsvp.getByLabel("Your name")).toBeVisible();
    await expect(rsvp.getByText("Joyfully Accept")).toBeVisible();
    await expect(rsvp.getByText("Regretfully Decline")).toBeVisible();
  });

  for (const width of [320, 360, 375, 390, 414, 430]) {
    test(`no sideways scrolling at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(URL);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
