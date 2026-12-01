import { Bodoni_Moda, Newsreader } from "next/font/google";

/*
 * Portuguese v3 typography, self-hosted by next/font.
 *
 * The PSD sets everything in Dubiel (Italic for names, headings and prose; Plain for
 * dates and times), a 1991 font by David Rakowski. Its licence is unclear: the Italic
 * is distributed as "All Rights Reserved, commercial distribution prohibited", so it
 * isn't shipped. Bodoni Moda (SIL Open Font Licence) is the closest open Didone: the same
 * high-contrast vertical stress, hairline serifs and slanted italic, with an optical-size
 * axis so small text stays sturdy. Sizes are the PSD's, read from its text layers.
 * With a licence for Dubiel, load it with next/font/local here and keep the class names.
 *
 * Newsreader is the PSD's countdown face (36pt numbers, 24pt italic labels): the
 * variable Newsreader with its optical-size axis.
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

/** Only the countdown uses it, below the hero: not preloaded. */
export const countdownSerif = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
  preload: false,
});

/** Appearance font key → CSS font-family. */
export const fontFamilies: Record<string, string> = {
  "bodoni-moda": didone.style.fontFamily,
};
