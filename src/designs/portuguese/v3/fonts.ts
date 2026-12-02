import { Bodoni_Moda, Libre_Baskerville } from "next/font/google";

/*
 * Portuguese v3 typography, self-hosted by next/font (WOFF2, latin subset only). Two families:
 *
 *  - Bodoni Moda: the display face. Section and ceremony headings, story titles, dates and
 *    the countdown numerals, upright. Its italic is kept for the few places where a script-
 *    like hand is meant: the couple's names, the verse and the monogram. It's a variable
 *    font with an optical-size axis, so headings get the fine hairlines and small sizes
 *    stay sturdy on phones.
 *  - Libre Baskerville: the reading face. Descriptions, venues, the RSVP form and every
 *    supporting line. A sturdy transitional serif with a generous x-height, drawn for
 *    reading on screens, so 15px body copy stays legible on a phone. Variable weight
 *    (400–700), upright only: the theme never sets body copy in italic.
 *
 * The PSD sets everything in Dubiel. Its licence is unclear (the Italic is distributed as
 * "All Rights Reserved, commercial distribution prohibited"), so it isn't shipped. With a
 * licence it could replace Bodoni Moda's italic for the names, loaded with next/font/local.
 */

export const didone = Bodoni_Moda({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
  // Preloading made the browser fetch each file twice (the preload URL and the stylesheet's
  // differ), ~270 KB extra while the hero loads. Without it they load once, on first use.
  preload: false,
});

/** The reading face. Upright only; the variable file covers 400 to 700. */
export const textSerif = Libre_Baskerville({
  subsets: ["latin"],
  style: ["normal"],
  display: "swap",
  preload: false,
  // Metric-matched Georgia fallback while it loads, so swapping it in doesn't shift the layout.
  adjustFontFallback: true,
});

/** Appearance font key → CSS font-family. */
export const fontFamilies: Record<string, string> = {
  "bodoni-moda": didone.style.fontFamily,
  "libre-baskerville": textSerif.style.fontFamily,
};
