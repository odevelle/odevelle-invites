import Image from "next/image";
import type { CSSProperties } from "react";
import type { Asset, Placement } from "./assets";

/*
 * Layout in PSD units. The design is a 720px-wide portrait column; `--pt3-u` is one PSD
 * pixel (the column width ÷ 720). The column is the full width on phones and upright tablets
 * and a centred portrait card on desktops and landscape tablets (theme.css), so every position and size here
 * is the number read off the PSD and scales as one piece: nothing reflows between widths.
 */

/** A length of `n` PSD pixels. */
export const u = (n: number) => `calc(${n} * var(--pt3-u))`;

/**
 * Upright screens 768px and wider (iPads and other tablets held upright): the column is the full
 * width, as on phones, rather than the centred card of landscape screens. Decided by the screen's
 * shape alone, as Royal Luxury decides by width: no device or pointer check, so an iPad with a
 * trackpad, or the iOS Simulator, gets it too. Must match theme.css's media query.
 */
export const TABLET_PORTRAIT = "(min-width: 768px) and (orientation: portrait)";

/** next/image `sizes` for something `w` PSD pixels wide (full width on phones and upright tablets, else the column is ≤ 720px). */
export const sizesFor = (w: number) => {
  const vw = `${(w / 7.2).toFixed(2)}vw`;
  return `${TABLET_PORTRAIT} ${vw}, (min-width: 768px) ${Math.round(w)}px, ${vw}`;
};

/** Absolute box in PSD units, relative to the section's top-left. */
export function box(x: number, y: number, w?: number, h?: number): CSSProperties {
  return { position: "absolute", left: u(x), top: u(y), ...(w !== undefined && { width: u(w) }), ...(h !== undefined && { height: u(h) }) };
}

/** A text box centred on `cx`, `w` wide. */
export const centred = (cx: number, y: number, w: number): CSSProperties => box(cx - w / 2, y, w);

/** Stagger delay, read by the reveal transitions. */
export const delay = (ms: number): CSSProperties => ({ "--pt3-d": `${ms}ms` }) as CSSProperties;

type DataAttrs = { [key: `data-${string}`]: string | number | boolean | undefined };

type ArtProps = DataAttrs & {
  asset: Asset;
  /** Where the PSD places it (artboard units). */
  at: Placement;
  /** The section's origin in the artboard: placements are shifted by it. */
  origin?: number;
  className?: string;
  /** Extra style for the wrapper (stagger delays etc.). */
  style?: CSSProperties;
  alt?: string;
  eager?: boolean;
};

/**
 * A PSD layer: a positioned wrapper (which reveals and parallax move) holding the image
 * (which ambient motion moves, and which is mirrored when the PSD flipped the art).
 */
export function Art({ asset, at, origin = 0, className, style, alt = "", eager, ...rest }: ArtProps) {
  return (
    <div className={`pt3-art${className ? ` ${className}` : ""}`} style={{ ...box(at.x, at.y - origin, at.w, at.h), ...style }} {...rest}>
      <Image
        src={asset.src}
        width={asset.width}
        height={asset.height}
        alt={alt}
        sizes={sizesFor(at.w)}
        loading={eager ? "eager" : "lazy"}
        draggable={false}
        className="pt3-art__img"
        style={{ ...(at.mirrored && { scale: "-1 1" }), ...(at.opacity !== undefined && { opacity: at.opacity }) }}
      />
    </div>
  );
}
