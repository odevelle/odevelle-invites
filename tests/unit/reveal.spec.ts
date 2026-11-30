import { expect, test } from "@playwright/test";
import { isRevealable } from "@/designs/royal-luxury/v2/reveal";

/* The Royal Luxury scroll-reveal rule: vertical position against a viewport height. */

const VH = 800;

test.describe("scroll reveal rule", () => {
  test("a small element plays once three quarters of it is on screen", () => {
    expect(isRevealable({ top: 790, bottom: 990 }, VH)).toBe(false); // a sliver at the bottom edge
    expect(isRevealable({ top: 700, bottom: 900 }, VH)).toBe(false); // half in
    expect(isRevealable({ top: 650, bottom: 850 }, VH)).toBe(true); // three quarters in
    expect(isRevealable({ top: -100, bottom: 100 }, VH)).toBe(false); // half clipped at the top edge
    expect(isRevealable({ top: 0, bottom: 200 }, VH)).toBe(true);
  });

  test("a large element plays once it fills 40% of the screen", () => {
    expect(isRevealable({ top: 540, bottom: 1740 }, VH)).toBe(false); // fills 260 px
    expect(isRevealable({ top: 480, bottom: 1680 }, VH)).toBe(true); // fills 320 px
    expect(isRevealable({ top: 300, bottom: 900 }, VH)).toBe(true); // 600 px tall, fills 500 px
    expect(isRevealable({ top: -300, bottom: 900 }, VH)).toBe(true); // covers the screen
  });

  test("anything already above the screen is shown; anything below is not", () => {
    expect(isRevealable({ top: -500, bottom: -10 }, VH)).toBe(true);
    expect(isRevealable({ top: 900, bottom: 1000 }, VH)).toBe(false);
  });
});
