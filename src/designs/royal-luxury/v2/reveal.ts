"use client";

import { type RefObject, useEffect } from "react";

/*
 * Scroll reveals for the whole theme. Marks `[data-reveal]` elements and
 * `[data-reveal-group]` containers with `data-shown`, once, at the moment they
 * are properly on screen; CSS does the animating (theme.css, "reveals"), and a
 * group's children keep their staggered delays.
 *
 * "Properly on screen", measured vertically only (several artworks spill past
 * the sides on purpose, so they could never be wholly visible sideways):
 *  - an element that fits in the viewport must be entirely within it;
 *  - one taller than the viewport reveals once it fills half of it, rather
 *    than waiting for a fit it can never reach.
 * A group is measured by what it actually draws: the box around its animated
 * children (many groups are whole-section layers, far taller than their content).
 *
 * Anything already scrolled past (above the viewport, after a fast fling or
 * a page restored part-way down) is revealed, so nothing is left hidden behind
 * the guest. Groups marked `[data-reveal-manual]` are left to their own
 * component (the timeline's golden thread).
 *
 * Cost: an IntersectionObserver shortlists the targets near the screen; only
 * those are measured, at most once a frame, while scrolling. Everything
 * detaches once all targets are shown.
 */

const SELECTOR = "[data-reveal-group]:not([data-reveal-manual]), [data-reveal]:not([data-reveal-group] [data-reveal])";
/** Share of the viewport an element taller than the viewport must fill. */
const TALL_FILL = 0.5;
/** Rounding slack, in px, for "entirely within". */
const SLACK = 2;

/**
 * What a target draws: for a group, its animated children (or, with none,
 * its own children); otherwise itself. Groups are often whole-section layers
 * or empty positioning boxes, so their own box says little about what's on screen.
 */
function partsOf(el: HTMLElement): HTMLElement[] {
  if (!el.hasAttribute("data-reveal-group")) return [el];
  const animated = [...el.querySelectorAll<HTMLElement>("[data-reveal]")];
  if (animated.length) return animated;
  const children = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
  return children.length ? children : [el];
}

/** The vertical extent of those parts, on screen now (zero-size parts ignored). */
function extent(parts: HTMLElement[]): { top: number; bottom: number } {
  let top = Infinity;
  let bottom = -Infinity;
  for (const part of parts) {
    const r = part.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    top = Math.min(top, r.top);
    bottom = Math.max(bottom, r.bottom);
  }
  return top === Infinity ? { top: Infinity, bottom: Infinity } : { top, bottom };
}

/** True once the target should play (or has been scrolled past). */
export function isRevealable({ top, bottom }: { top: number; bottom: number }, viewport: number): boolean {
  if (bottom <= 0) return true; // already above the screen
  const height = bottom - top;
  const visible = Math.min(bottom, viewport) - Math.max(top, 0);
  if (visible <= 0) return false;
  if (height <= viewport) return top >= -SLACK && bottom <= viewport + SLACK;
  return visible >= viewport * TALL_FILL;
}

export function useReveal(rootRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    const targets = [...root.querySelectorAll<HTMLElement>(SELECTOR)];
    if (!targets.length) return;
    const parts = new Map(targets.map((t) => [t, partsOf(t)]));
    const ownerOf = new Map<Element, HTMLElement>();
    for (const [target, ps] of parts) for (const p of ps) ownerOf.set(p, target);
    /** Per target, how many of its parts are on screen: the shortlist to measure. */
    const onScreen = new Map<HTMLElement, number>();
    let raf = 0;

    const show = (target: HTMLElement) => {
      target.setAttribute("data-shown", "");
      for (const p of parts.get(target) ?? []) io.unobserve(p);
      parts.delete(target);
      onScreen.delete(target);
      if (!parts.size) stop();
    };

    const check = () => {
      raf = 0;
      const viewport = window.innerHeight;
      for (const target of [...onScreen.keys()]) {
        const ps = parts.get(target);
        if (ps && isRevealable(extent(ps), viewport)) show(target);
      }
    };
    const schedule = () => {
      if (!raf && onScreen.size) raf = requestAnimationFrame(check);
    };

    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const target = ownerOf.get(entry.target);
        if (!target || !parts.has(target)) continue;
        const count = (onScreen.get(target) ?? 0) + (entry.isIntersecting ? 1 : 0) - (!entry.isIntersecting && onScreen.has(target) && (entry as IntersectionObserverEntry & { wasOn?: boolean }).wasOn ? 1 : 0);
        void count;
      }
      recount(entries);
      schedule();
    });

    /** Rebuild the shortlist from the parts' latest intersection state. */
    const visible = new Set<Element>();
    function recount(entries: IntersectionObserverEntry[]) {
      const touched = new Set<HTMLElement>();
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
        const target = ownerOf.get(entry.target);
        if (target && parts.has(target)) touched.add(target);
      }
      for (const target of touched) {
        const n = (parts.get(target) ?? []).filter((p) => visible.has(p)).length;
        if (n) onScreen.set(target, n);
        else {
          onScreen.delete(target);
          // Wholly above the screen (scrolled past, or the page opened part-way down): don't leave it hidden.
          const ps = parts.get(target);
          if (ps && extent(ps).bottom <= 0) show(target);
        }
      }
    }

    for (const ps of parts.values()) for (const p of ps) io.observe(p);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    function stop() {
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    }
    return stop;
  }, [rootRef, enabled]);
}
