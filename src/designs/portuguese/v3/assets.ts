import manifest from "./asset-manifest.json";

/*
 * The theme's artwork, read from the generated asset manifest
 * (scripts/design-assets/portuguese-v3.mjs). Each asset is one file; its placements are
 * where the PSD shows it, in PSD pixels of its artboard (720 wide). Components place
 * art by asset id and placement role, so renaming or re-exporting a file only touches
 * the pipeline's table.
 */

export type Placement = {
  artboard: "hero" | "main" | "closing";
  x: number;
  y: number;
  w: number;
  h: number;
  role?: string;
  ceremony?: number;
  flight?: number;
  mirrored?: boolean;
  opacity?: number;
  opening?: { x: number; y: number; w: number; h: number; shape: "ellipse" };
};

export type Asset = {
  id: string;
  src: string;
  /** Master size in pixels (next/image serves resized copies). */
  width: number;
  height: number;
  description: string;
  decorative: boolean;
  placements: Placement[];
  openingBox?: { x: number; y: number; w: number; h: number };
  /** An open state that is the whole doorway (not just its opening): the closed art fades out beneath it. */
  swap?: boolean;
  /**
   * Hinged doors (open states only): the closed art split into its fixed frame and its doors,
   * so the doors can swing in CSS. `leavesBox` places the doors in the doorway image and `seam`
   * is where the two leaves meet (fractions of the image).
   */
  layers?: {
    frame: string;
    leaves: string;
    leavesWidth: number;
    leavesHeight: number;
    leavesBox: { x: number; y: number; w: number; h: number };
    seam: number;
  };
};

type ManifestAsset = (typeof manifest.assets)[number];

const byId = new Map<string, Asset>(
  manifest.assets.map((a: ManifestAsset) => [
    a.id,
    {
      id: a.id,
      src: `${manifest.basePath}${a.path}`,
      width: a.width,
      height: a.height,
      description: a.description,
      decorative: a.decorative,
      placements: a.placements as Placement[],
      openingBox: "openingBox" in a ? (a.openingBox as Asset["openingBox"]) : undefined,
      swap: "swap" in a && a.swap === true,
      layers:
        "layers" in a && a.layers
          ? { ...(a.layers as NonNullable<Asset["layers"]>), frame: `${manifest.basePath}${(a.layers as { frame: string }).frame}`, leaves: `${manifest.basePath}${(a.layers as { leaves: string }).leaves}` }
          : undefined,
    },
  ]),
);

export function asset(id: string): Asset {
  const a = byId.get(id);
  if (!a) throw new Error(`Portuguese v3: no asset "${id}" in asset-manifest.json`);
  return a;
}

/** The placement with this role (or the only one). */
export function placement(a: Asset, role?: string): Placement {
  const p = role === undefined ? a.placements[0] : a.placements.find((x) => x.role === role);
  if (!p) throw new Error(`Portuguese v3: asset "${a.id}" has no placement "${role}"`);
  return p;
}

export const heroMedia = {
  introVideo: asset("hero-intro-15s").src,
  loopVideo: asset("hero-ambient-loop").src,
  introPoster: asset("hero-intro-poster"),
  stillPoster: asset("hero-video-poster"),
} as const;
