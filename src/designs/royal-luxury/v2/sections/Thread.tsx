"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { box } from "../psd";

/*
 * The Order of the Day's golden thread. The whole line is always there in a
 * muted antique gold; as the guest scrolls, gold fills it from the top,
 * following its curves (stroke-dashoffset on the same path), with a short
 * brighter stretch and a soft champagne light at its head. It is tied to the
 * scroll position (eased a touch, never pinned or hijacked) and retracts when
 * scrolling back up.
 *
 * When the head reaches a moment's dot, that moment (an <li class="rl2-moment">
 * among the children) is marked:
 *  - data-shown, once: the dot's ripple, the illustration and the text
 *    reveal, and the illustration's own little moment (CSS, theme.css "thread");
 *  - data-lit while the thread is past its dot (a small hysteresis band, so
 *    hovering at the threshold doesn't flicker);
 *  - data-active on the latest lit moment: the brightest dot.
 *
 * Reduced motion: the thread is drawn in full and every moment is shown and lit.
 * Without JavaScript the line is fully gold and the moments simply visible.
 */

type Props = {
  /** The timeline path, in section units (viewBox 0 0 720 height). */
  d: string;
  height: number;
  /** Dot centres, in path order. */
  dots: readonly (readonly [number, number])[];
  children: ReactNode;
};

/** Where on screen the thread's head sits: a little below the middle, so each moment plays in comfortable view. */
const ANCHOR = 0.62;
/** Path samples for mapping a height on the page to a distance along the curve. */
const SAMPLES = 600;
/** Length of the brighter stretch behind the head (fraction of the whole thread). */
const TRAIL = 0.045;
/** A dot lights once the head is this far past it, and dims only when the head is this far back above it. */
const LIGHT_PAST = 0.002;
const DIM_BEFORE = 0.012;

export function Thread({ d, height, dots, children }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<SVGPathElement>(null);
  const litRef = useRef<SVGPathElement>(null);
  const glowRef = useRef<SVGPathElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const trailGlowRef = useRef<SVGPathElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const gradientId = `rl2-thread-head-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    const root = rootRef.current;
    const base = baseRef.current;
    const head = headRef.current;
    const filled = [litRef.current, glowRef.current].filter((p): p is SVGPathElement => !!p);
    const trails = [trailRef.current, trailGlowRef.current].filter((p): p is SVGPathElement => !!p);
    if (!root || !base || !head) return;
    const items = [...root.querySelectorAll<HTMLElement>(".rl2-moment")];

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach((el) => el.setAttribute("data-shown", ""));
      items.forEach((el) => el.setAttribute("data-lit", ""));
      return;
    }

    // Sample the curve once (in section units, so it holds at any screen size).
    const total = base.getTotalLength();
    const xs = new Float32Array(SAMPLES + 1);
    const ys = new Float32Array(SAMPLES + 1);
    for (let i = 0; i <= SAMPLES; i++) {
      const p = base.getPointAtLength((total * i) / SAMPLES);
      xs[i] = p.x;
      ys[i] = p.y;
    }
    // The path only ever runs downwards, so height → distance is a binary search.
    const atY = (y: number) => {
      if (y <= ys[0]) return 0;
      if (y >= ys[SAMPLES]) return 1;
      let lo = 0;
      let hi = SAMPLES;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (ys[mid] <= y) lo = mid;
        else hi = mid;
      }
      return (lo + (y - ys[lo]) / (ys[hi] - ys[lo] || 1)) / SAMPLES;
    };
    const pointAt = (f: number) => {
      const t = f * SAMPLES;
      const i = Math.min(SAMPLES - 1, Math.floor(t));
      const k = t - i;
      return [xs[i] + (xs[i + 1] - xs[i]) * k, ys[i] + (ys[i + 1] - ys[i]) * k] as const;
    };
    const dotAt = dots.map(([, y]) => atY(y));

    root.setAttribute("data-thread", "on");
    const lit = items.map(() => false);
    let active = -1;
    let target = 0;
    let current = -1;
    let raf = 0;
    let onScreen = false;

    const apply = (f: number) => {
      for (const p of filled) p.style.strokeDashoffset = String(1 - f);
      for (const p of trails) p.style.strokeDashoffset = String(TRAIL - f);
      const [x, y] = pointAt(f);
      head.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      head.style.opacity = f > 0.001 && f < 0.999 ? "1" : "0";

      let latest = -1;
      items.forEach((el, i) => {
        const was = lit[i];
        // (The last dot is the thread's very end, so its threshold is capped there.)
        const now = was ? f >= dotAt[i] - DIM_BEFORE : f >= Math.min(1, dotAt[i] + LIGHT_PAST);
        if (now !== was) {
          lit[i] = now;
          el.toggleAttribute("data-lit", now);
          if (now) el.setAttribute("data-shown", "");
        }
        if (now) latest = i;
      });
      if (latest !== active) {
        if (active >= 0) items[active]?.removeAttribute("data-active");
        if (latest >= 0) items[latest]?.setAttribute("data-active", "");
        active = latest;
      }
    };

    const measure = () => {
      const r = root.getBoundingClientRect();
      if (!r.height) return;
      target = atY(((window.innerHeight * ANCHOR - r.top) / r.height) * height);
    };

    const frame = () => {
      raf = 0;
      measure();
      // Ease towards the scroll position: follows it closely, without the jitter of raw scroll steps.
      const next = current < 0 ? target : current + (target - current) * 0.22;
      current = Math.abs(target - next) < 0.0004 ? target : next;
      apply(current);
      if (current !== target) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (onScreen && !raf) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        // Also on leaving: a fast fling past the section still settles the thread at its end (or start).
        if (!raf) raf = requestAnimationFrame(frame);
      },
      { rootMargin: "25% 0px" },
    );
    io.observe(root);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick, { passive: true });
    // First paint: place the thread where the page already is (e.g. a restored scroll).
    measure();
    current = target;
    apply(current);

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
      root.removeAttribute("data-thread");
    };
  }, [height, dots]);

  return (
    <div ref={rootRef} className="rl2-thread" style={box(0, 0, 720, height)}>
      <svg className="rl2-order__line" aria-hidden="true" viewBox={`0 0 720 ${height}`} style={box(0, 0, 720, height)}>
        <defs>
          <radialGradient id={gradientId}>
            <stop offset="0" stopColor="#fff6e0" stopOpacity="0.95" />
            <stop offset="0.28" stopColor="#f1d7a2" stopOpacity="0.55" />
            <stop offset="1" stopColor="#e2bd7e" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path ref={baseRef} className="rl2-thread__base" d={d} />
        <path ref={glowRef} className="rl2-thread__glow" d={d} pathLength={1} />
        <path ref={litRef} className="rl2-thread__lit" d={d} pathLength={1} />
        <path ref={trailGlowRef} className="rl2-thread__trail-glow" d={d} pathLength={1} />
        <path ref={trailRef} className="rl2-thread__trail" d={d} pathLength={1} />
        <g ref={headRef} className="rl2-thread__head">
          <circle r="15" fill={`url(#${gradientId})`} />
          <circle r="2.4" fill="#fff8e8" />
        </g>
      </svg>
      {children}
    </div>
  );
}
