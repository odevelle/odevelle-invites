import type { CSSProperties } from "react";
import type { LaceBand } from "../assets";
import { Art, box, u } from "../psd";
import { LaceStitch } from "./LaceStitch";

/*
 * One lace band of the hero (top or bottom), server-rendered as finished
 * lace, so it's there without JS, with reduced motion, or if anything fails.
 *
 * Per copy (the band itself, plus a mirrored copy either side on wide
 * screens, continuing the lace as the paper continues):
 *  - glow:   a faint champagne warmth behind the medallion
 *  - field:  the lace, with the medallion cut out
 *  - flower: the medallion on its own, so it can breathe (a fraction of a
 *            degree, never enough to open a seam)
 *  - sheen:  light travelling along the threads, masked to them
 * LaceStitch stitches the band in on first view (see there).
 */

const COPIES = [0, -720, 720] as const;

export function HeroLace({ name, band, delay, duration }: { name: "top" | "bottom"; band: LaceBand; delay: number; duration: number }) {
  const { art, flower, stitch, sheen } = band;
  const fy = flower.cy - art.y;
  const vars = {
    "--fx": u(flower.cx),
    "--fy": u(fy),
    "--fr": u(flower.r),
    "--sheen": `url("${sheen}")`,
  } as CSSProperties;

  return (
    <div className={`rl2-hlace rl2-hlace--${name}`} style={{ ...box(0, art.y, art.w, art.h), ...vars }} aria-hidden="true">
      {COPIES.map((x) => (
        <div key={x} className={`rl2-hlace__copy${x ? " rl2-mirror" : ""}`} style={{ left: u(x) }}>
          <span className="rl2-hlace__glow" />
          <Art asset={art} x={0} y={0} eager className={`rl2-hlace__static rl2-hlace__field${x === 0 ? " rl2-hlace__src" : ""}`} />
          <span className="rl2-hlace__static rl2-hlace__flower" style={box(flower.cx - flower.r, fy - flower.r, 2 * flower.r, 2 * flower.r)}>
            <Art asset={art} x={flower.r - flower.cx} y={flower.r - fy} eager />
          </span>
          <span className="rl2-hlace__static rl2-hlace__sheen" />
        </div>
      ))}
      <LaceStitch stitchSrc={stitch} delay={delay} duration={duration} />
    </div>
  );
}
