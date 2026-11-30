"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { IntroductionScreen, type IntroductionProps } from "./intro/IntroductionScreen";
import { Music, type MusicHandle } from "./Music";
import { useReveal } from "./reveal";

/*
 * The client shell around the (server-rendered) invitation:
 *  - the envelope intro overlay, if the invitation uses it;
 *  - scroll reveals (reveal.ts): each `[data-reveal]` element or
 *    `[data-reveal-group]` is marked shown once it is properly on screen; CSS
 *    does the animating;
 *  - background music (Music.tsx), started by the tap that opens the envelope,
 *    or, without the intro, as soon as the browser allows.
 *
 * While the intro covers the page, the invitation behind it is inert; once it
 * opens, focus moves to the names so keyboard and screen reader users land at
 * the start of the invitation.
 */

export function Experience({
  intro,
  audio,
  children,
}: {
  intro?: IntroductionProps;
  audio?: { src: string; type: string };
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const musicRef = useRef<MusicHandle>(null);
  const [revealed, setRevealed] = useState(!intro);

  useReveal(rootRef, revealed);

  const startMusic = useCallback(() => musicRef.current?.start(), []);

  // Without the envelope intro, try once the page has loaded and the browser is idle
  // (visuals first); if autoplay is blocked, Music waits for the guest's first tap.
  const autoplay = !intro && !!audio;
  useEffect(() => {
    if (!autoplay) return;
    const idle = typeof requestIdleCallback === "function";
    let handle = 0;
    const later = () => {
      handle = idle ? requestIdleCallback(startMusic, { timeout: 2500 }) : window.setTimeout(startMusic, 1200);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => {
      window.removeEventListener("load", later);
      if (idle) cancelIdleCallback(handle);
      else clearTimeout(handle);
    };
  }, [autoplay, startMusic]);

  const focusNames = useRef(false);
  const reveal = useCallback(() => {
    // Only move focus if it was on the intro (the button that's about to go).
    focusNames.current = !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest(".rl2-intro");
    setRevealed(true);
  }, []);

  // After the re-render that lifts `inert`, so the heading can take focus.
  useEffect(() => {
    if (!revealed || !focusNames.current) return;
    focusNames.current = false;
    const heading = rootRef.current?.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [revealed]);

  return (
    <div ref={rootRef} className="rl2-experience" data-revealed={revealed ? "" : undefined}>
      <div inert={!revealed}>{children}</div>
      {intro && <IntroductionScreen {...intro} onOpen={startMusic} onReveal={reveal} />}
      {audio && <Music ref={musicRef} src={audio.src} type={audio.type} />}
    </div>
  );
}
