import { z } from "zod";
import { defineAppearanceSchema } from "@/invitation/schema/appearance";
import type { FeatureKey } from "@/invitation/schema/features";
import { defineDesign } from "../../define";

/*
 * Portuguese v3: the released Portuguese Heritage design ("Port-Goa - Invite" PSD).
 *
 * A window-opening film into a bead-embroidered Goan villa (names in the birds' tile
 * frame), the date on three porcelain plates, a beaded countdown frame, the story in
 * porcelain photo frames, the ceremonies as doorways joined by an azulejo staircase,
 * transport, RSVP and a closing balcony.
 *
 * Content it doesn't present (custom sections, music, video) is ignored rather than
 * squeezed in. Story photos come from the gallery, in order.
 */

const optionsSchema = z.strictObject({
  /** Opening: the window film (intro, then a calm loop), or the settled scene as a still. */
  intro: z.enum(["video", "still"]),
});

const appearanceSchema = defineAppearanceSchema({
  heading: ["bodoni-moda"],
  // Libre Baskerville is the theme's reading face; Bodoni Moda stays valid for records made before it.
  body: ["libre-baskerville", "bodoni-moda"],
});

const supportedFeatures = ["rsvp", "countdown", "schedule", "maps", "story", "gallery"] as const satisfies readonly FeatureKey[];

/** Cobalt from the PSD's type, page ivory per the brief, terracotta and antique gold from the artwork. */
const azulejo = { primary: "#1639b0", secondary: "#c4633a", background: "#fcfce3", accent: "#b8892e" };

export const portugueseV3 = defineDesign({
  id: "portuguese",
  version: 3,
  release: "released",
  tier: "catalogue",
  occasions: ["wedding", "engagement", "anniversary"],
  supportedFeatures,
  optionsSchema,
  appearanceSchema,
  palettePresets: [{ key: "azulejo-cobalt", label: "Azulejo cobalt", palette: azulejo }],
  defaults: {
    options: { intro: "video" },
    appearance: { palette: azulejo, headingFont: "bodoni-moda", bodyFont: "libre-baskerville", scale: "standard" },
  },
});
