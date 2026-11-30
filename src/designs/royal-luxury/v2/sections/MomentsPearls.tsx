"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import type { Asset } from "../assets";
import { pearlSpray, sprayPearls } from "../moments-pearls.generated";
import { box, delay, u } from "../psd";

/*
 * The Moments pearl sprays, every pearl floating on its own. The artwork is a
 * single image; each pearl is shown through a small circular window onto it
 * (moments-pearls.generated.ts), so nothing is redrawn or re-exported.
 *
 * Each pearl rises and falls, and drifts sideways on a different period, both
 * as slow sine swings, so its path is a soft, never-repeating curve. Larger
 * pearls move less and more slowly. A few of the largest catch a soft band of
 * candlelight now and then. Everything pauses while the section is off screen,
 * and holds still for reduced motion (theme.css, "moments pearls").
 */

/** A steady pseudo-random number in [0, 1) per pearl and side, so server and client agree. */
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Pearls at least this large (image px radius) catch the light. */
const LIT = 17;

export function MomentsPearls({ asset, side, ms }: { asset: Asset; side: "left" | "right"; ms: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => el.toggleAttribute("data-paused", !entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const salt = side === "left" ? 1 : 2;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="rl2-spray rl2-z2"
      data-reveal="fade"
      style={{ ...box(asset.x, asset.y, asset.w, asset.h), "--rl2-spray": `url(${asset.src})`, ...delay(ms) } as CSSProperties}
    >
      {sprayPearls.map(([cx, cy, r, w], i) => {
        // 0 for the smallest pearls, 1 for the largest.
        const size = Math.min(1, Math.max(0, (r - 3) / 20));
        const period = lerp(9, 15, size) + rand(i, salt) * 2;
        const style = {
          ...box(cx - w, cy - w, w * 2, w * 2),
          backgroundSize: `${u(pearlSpray.w)} ${u(pearlSpray.h)}`,
          backgroundPosition: `${u(w - cx)} ${u(w - cy)}`,
          "--rl2-rise": u(lerp(18, 9, size) * (0.8 + rand(i, salt + 3) * 0.4)),
          "--rl2-sway": u(lerp(9, 4, size) * (rand(i, salt + 5) < 0.5 ? -1 : 1)),
          "--rl2-rise-t": `${period.toFixed(2)}s`,
          "--rl2-sway-t": `${(period * (1.3 + rand(i, salt + 7) * 0.25)).toFixed(2)}s`,
          "--rl2-rise-at": `${(-rand(i, salt + 9) * period).toFixed(2)}s`,
          "--rl2-sway-at": `${(-rand(i, salt + 11) * period * 1.4).toFixed(2)}s`,
          ...(r >= LIT && {
            "--rl2-pearl": `${(((w - r) / (w * 2)) * 100).toFixed(1)}%`,
            "--rl2-light-t": `${(13 + rand(i, salt + 13) * 5).toFixed(2)}s`,
            "--rl2-light-at": `${(1.2 + rand(i, salt + 15) * 9).toFixed(2)}s`,
          }),
        } as CSSProperties;
        return <span key={i} className={r >= LIT ? "rl2-spray__pearl rl2-spray__pearl--lit" : "rl2-spray__pearl"} style={style} />;
      })}
    </div>
  );
}
