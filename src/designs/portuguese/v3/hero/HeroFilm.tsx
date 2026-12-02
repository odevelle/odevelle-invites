"use client";

import { useEffect, useRef } from "react";

/*
 * The opening film, over the server-rendered still and text (Hero.tsx).
 *
 * Like Royal Luxury's envelope, the film waits for the guest: the closed shutters show with a
 * softly breathing ring and "Tap to open" (Hero renders the button). Intent
 * (hover, focus, touch) starts buffering; the tap plays the intro.
 *
 * States, on the hero section's `data-film` (set before first paint by Hero's inline script):
 *   intro    waiting for the tap (the intro's first frame, the closed shutters, shows)
 *   playing  the 15 s intro: shutters → curtains → through the window → the birds bring the frame
 *   loop     the calm 9 s loop of the settled scene; the intro dissolves into it
 *   still    no film: reduced motion, or a refused or stalled playback
 * While it waits ("intro"), the page is locked on the hero and nothing below shows (theme.css);
 * the rest of the invitation arrives as the film starts.
 * The words appear on cue with the film (`data-cues`): the verse once the sky is in view
 * (7.6 s), the names once the frame has unfolded (13.3 s), then the rest.
 *
 * Both videos stay paused while the hero is off screen. Nothing is downloaded before intent
 * (preload="none"); the loop is fetched during the intro.
 */

const CUES = [
  { key: "quote", at: 7.6 },
  // The birds' tile frame unfolds from its centre between 11.5 s and ~13.3 s.
  { key: "names", at: 13.3 },
  { key: "rest", at: 13.8 },
] as const;
const ALL_CUES = CUES.map((c) => c.key).join(" ");
/** Start fetching the loop this far into the intro. */
const PRELOAD_LOOP_AT = 6;
/**
 * Prime the loop this far into the intro: play it to its first frame and hold there, so the
 * decoder is warm and resuming it when the intro ends is near-instant (a cold start takes
 * ~0.25 s, which shows as a held frame).
 */
const PRIME_AT = 13.5;
/** If the intro hasn't started this long after the tap, show the still. */
const START_TIMEOUT_MS = 8000;

type Film = "intro" | "playing" | "loop" | "still";

/*
 * Neither video has a poster: an unloaded video is transparent, so the server-rendered
 * images beneath show instead (Hero: the closed shutters during the intro, the settled scene
 * under the loop), optimised by next/image rather than fetched again at full size.
 */
export function HeroFilm({ introSrc, loopSrc }: { introSrc: string; loopSrc: string }) {
  const introRef = useRef<HTMLVideoElement>(null);
  const loopRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const intro = introRef.current;
    const loop = loopRef.current;
    const section = intro?.closest<HTMLElement>("[data-film]");
    if (!intro || !loop || !section) return;

    let state = section.dataset.film as Film;
    const setFilm = (next: Film) => {
      state = next;
      section.dataset.film = next;
      if (next !== "intro" && next !== "playing") section.dataset.cues = ALL_CUES;
    };
    if (state !== "intro") return;
    // Start at the top, whatever the browser restored: the rest of the page waits for the tap.
    window.scrollTo(0, 0);
    // Keep the waiting window filling the screen as it resizes or rotates (theme.css --pt3-cover).
    const stage = section.querySelector<HTMLElement>(".pt3-hero__stage");
    const fit = () => {
      if (state !== "intro" || !stage?.offsetHeight) return;
      const vh = window.innerHeight;
      const h = stage.offsetHeight;
      section.style.setProperty("--pt3-cover", String(Math.max(1, vh / h)));
      section.style.setProperty("--pt3-lift", `${Math.min(0, (vh - h) / 2)}px`);
    };
    fit();
    window.addEventListener("resize", fit);

    let raf = 0;
    let visible = true;
    let handedOff = false;
    let primed = false;
    let ready = false;
    const cued = new Set<string>();

    const tick = () => {
      raf = 0;
      if (state !== "playing") return;
      const t = intro.currentTime;
      for (const c of CUES)
        if (t >= c.at && !cued.has(c.key)) {
          cued.add(c.key);
          section.dataset.cues = [...cued].join(" ");
        }
      if (t >= PRELOAD_LOOP_AT && loop.preload !== "auto") {
        loop.preload = "auto";
        loop.load();
      }
      if (t >= PRIME_AT && !primed) {
        primed = true;
        prime();
      }
      raf = requestAnimationFrame(tick);
    };

    const onFirstFrame = (cb: () => void) => {
      if ("requestVideoFrameCallback" in loop) loop.requestVideoFrameCallback(() => cb());
      else requestAnimationFrame(() => requestAnimationFrame(cb));
    };
    const prime = () => {
      loop.muted = true;
      loop.play().then(
        () =>
          onFirstFrame(() => {
            if (handedOff) return;
            loop.pause();
            ready = true;
          }),
        () => {},
      );
    };
    const toLoop = () => {
      loop.muted = true;
      if (ready) {
        // Primed: resume and swap on the very next frame.
        loop.play().catch(() => setFilm("still"));
        onFirstFrame(() => setFilm("loop"));
        return;
      }
      loop.play().then(
        () => {
          // Hide the intro (frozen on its last frame) only once the loop's first frame is up.
          onFirstFrame(() => setFilm("loop"));
        },
        () => setFilm("still"),
      );
    };

    let startTimer = 0;

    const onPlaying = () => {
      if (state === "intro") {
        window.clearTimeout(startTimer);
        setFilm("playing");
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onEnded = () => {
      if (state === "playing" && !handedOff) {
        handedOff = true;
        toLoop();
      }
    };
    intro.addEventListener("playing", onPlaying);
    intro.addEventListener("ended", onEnded);

    // Intent buffers; the tap plays.
    const button = section.querySelector<HTMLButtonElement>("[data-film-open]");
    const warm = () => {
      if (state === "intro" && intro.preload !== "auto") {
        intro.preload = "auto";
        intro.load();
      }
    };
    const open = () => {
      if (state !== "intro") return;
      warm();
      startTimer = window.setTimeout(() => {
        if (state === "intro") {
          intro.pause();
          setFilm("still");
        }
      }, START_TIMEOUT_MS);
      intro.muted = true;
      intro.play().catch(() => {
        window.clearTimeout(startTimer);
        setFilm("still");
      });
      // The button goes with the tap: keep keyboard and screen reader users at the names.
      const names = section.querySelector<HTMLElement>("h1");
      if (names) {
        names.tabIndex = -1;
        names.focus({ preventScroll: true });
      }
    };
    button?.addEventListener("pointerenter", warm);
    button?.addEventListener("pointerdown", warm);
    button?.addEventListener("focus", warm);
    button?.addEventListener("click", open);

    // Off screen: pause whichever film is running, and stop holding the words back.
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        // Off screen without opening (the page is locked, so only if something scrolled it anyway):
        // settle on the finished scene, words and all, rather than leave the rest hidden.
        if (!visible && state === "intro") return setFilm("still");
        // Only a film that is already running pauses and resumes (the waiting intro never autoplays).
        const active = state === "playing" ? intro : state === "loop" ? loop : null;
        if (!active) return;
        if (!visible) {
          active.pause();
          section.dataset.cues = ALL_CUES;
        } else if (active.paused && !active.ended) active.play().catch(() => {});
      },
      { threshold: 0.15 },
    );
    io.observe(section);

    return () => {
      window.clearTimeout(startTimer);
      window.removeEventListener("resize", fit);
      cancelAnimationFrame(raf);
      io.disconnect();
      intro.removeEventListener("playing", onPlaying);
      intro.removeEventListener("ended", onEnded);
      button?.removeEventListener("pointerenter", warm);
      button?.removeEventListener("pointerdown", warm);
      button?.removeEventListener("focus", warm);
      button?.removeEventListener("click", open);
    };
  }, []);

  return (
    <div className="pt3-film" aria-hidden="true">
      <video ref={loopRef} className="pt3-film__video pt3-film__loop" src={loopSrc} muted loop playsInline preload="none" disablePictureInPicture tabIndex={-1} />
      <video ref={introRef} className="pt3-film__video pt3-film__intro" src={introSrc} muted playsInline preload="none" disablePictureInPicture tabIndex={-1} />
    </div>
  );
}
