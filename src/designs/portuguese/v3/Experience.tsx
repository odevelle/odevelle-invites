"use client";

import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { useReveal } from "./reveal";

/*
 * The client shell around the (server-rendered) invitation:
 *  - scroll reveals (reveal.ts): `[data-reveal]` elements and `[data-reveal-group]`s get
 *    `data-shown` once properly on screen; CSS does the animating;
 *  - ceremony doors open when their ceremony is shown (CSS times the swing after the
 *    words), and a tap on a door closes or reopens it;
 *  - ambient motion (palms, garlands) runs only in sections on screen (`data-inview`);
 *  - CSS backgrounds marked `data-lazy-bg` load only as they near the screen (`data-near`).
 *
 * Without JavaScript, or with reduced motion, theme.css shows everything in place.
 */

function setDoor(door: HTMLElement, open: boolean) {
  door.dataset.open = open ? "true" : "false";
  const button = door.querySelector<HTMLButtonElement>("[data-door-toggle]");
  if (!button) return;
  button.setAttribute("aria-pressed", String(open));
}

export function Experience({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  const onShow = useCallback((target: HTMLElement) => {
    for (const door of target.querySelectorAll<HTMLElement>("[data-door][data-openable]")) {
      if (!door.dataset.open) setDoor(door, true);
    }
  }, []);
  useReveal(rootRef, true, onShow);

  // Tap a door: close or reopen it.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onClick = (e: MouseEvent) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("[data-door-toggle]");
      const door = button?.closest<HTMLElement>("[data-door]");
      if (!door) return;
      door.dataset.tapped = "";
      setDoor(door, door.dataset.open !== "true");
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, []);

  // CSS backgrounds (the RSVP frame) load only as their section nears.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.setAttribute("data-near", "");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "1200px 0px" },
    );
    for (const el of root.querySelectorAll("[data-lazy-bg]")) io.observe(el);
    return () => io.disconnect();
  }, []);

  // Ambient loops only where the guest is looking.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) (e.target as HTMLElement).toggleAttribute("data-inview", e.isIntersecting);
      },
      { rootMargin: "10% 0px" },
    );
    for (const s of root.querySelectorAll("[data-ambient-scope]")) io.observe(s);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="pt3-experience">
      {children}
    </div>
  );
}
