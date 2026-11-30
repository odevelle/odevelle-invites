"use client";

import { type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

/*
 * Background music and its control: a small medallion with a golden harp in
 * the bottom-right corner (theme.css, "music").
 *
 * One <audio> element for the whole visit, looping natively, loaded only when
 * it first plays (preload="none"): with the envelope intro that's the tap
 * that opens it; without one, once the page has finished loading and the
 * browser is idle, or, if the browser blocks that, the guest's first tap or
 * key press. It fades in to a soft background level and fades out on pause.
 *
 * A guest's pause is kept for the rest of their visit (sessionStorage): the
 * music never starts again by itself after that. While the page is hidden
 * (another tab, the phone locked) it rests, and carries on when they return.
 * The control shows "playing" only once the audio really is.
 *
 * iOS ignores scripted volume, so there the music starts and stops without
 * the fade, at the phone's own volume.
 */

export type MusicHandle = { start: () => void };

const LEVEL = 0.55;
const FADE_IN_MS = 1800;
const FADE_OUT_MS = 650;

const BEADS = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
  return { x: 24 + 20.1 * Math.cos(a), y: 24 + 20.1 * Math.sin(a), diamond: i % 6 === 0, angle: (i / 24) * 360 };
});

/*
 * The harp, in the medallion's 48-unit box: a column with capital and scrolled
 * base on the left, the neck sweeping over to the right, and the soundboard
 * running back down to the base. Strings drop from the neck to the soundboard.
 */
const NECK = "M17.4 14.6C21 11.6 24.6 15.9 28 15.1 30.2 14.6 31.3 12.6 33.3 13.4 34.4 13.9 34.2 15.4 33.2 15.9";
const neckAt = (x: number) => {
  // y on the neck's first two curves at x (sampled; the neck runs left to right there)
  const segs = [
    [[17.4, 14.6], [21, 11.6], [24.6, 15.9], [28, 15.1]],
    [[28, 15.1], [30.2, 14.6], [31.3, 12.6], [33.3, 13.4]],
  ];
  for (const [p0, p1, p2, p3] of segs) {
    for (let i = 0; i <= 200; i++) {
      const t = i / 200, m = 1 - t;
      const px = m ** 3 * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t ** 3 * p3[0];
      if (px >= x) return m ** 3 * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t ** 3 * p3[1];
    }
  }
  return 14;
};
/** The soundboard's inner edge: from the base (20.6, 33.2) up to the neck's end (32.4, 16.2). */
const boardAt = (x: number) => 33.2 - ((x - 20.6) * (33.2 - 16.2)) / (32.4 - 20.6);
const STRINGS = [19.4, 21.1, 22.8, 24.5, 26.2, 27.9, 29.6, 31.2].map((x) => ({ x, top: neckAt(x) + 0.7, bottom: Math.min(33.2, boardAt(x)) }));

export function Music({ src, type, ref }: { src: string; type: string; ref?: Ref<MusicHandle> }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  /** The guest paused it themselves: never restart on our own. */
  const held = useRef(false);
  const fadeRaf = useRef(0);
  const storageKey = useRef("");

  const fade = useCallback((to: number, ms: number, then?: () => void) => {
    const a = audioRef.current;
    if (!a) return;
    cancelAnimationFrame(fadeRaf.current);
    const from = a.volume;
    const t0 = performance.now();
    const step = (now: number) => {
      // (a frame's timestamp can fall just before t0)
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      a.volume = from + (to - from) * (1 - (1 - k) * (1 - k));
      if (k < 1) fadeRaf.current = requestAnimationFrame(step);
      else then?.();
    };
    fadeRaf.current = requestAnimationFrame(step);
  }, []);

  /** Try to play; resolves false if the browser refuses (no gesture yet). */
  const play = useCallback(async () => {
    const a = audioRef.current;
    if (!a || !a.paused) return true;
    cancelAnimationFrame(fadeRaf.current);
    a.volume = 0;
    try {
      await a.play();
      fade(LEVEL, FADE_IN_MS);
      return true;
    } catch {
      return false;
    }
  }, [fade]);

  // Until the music has started, the guest's next tap or key press starts it.
  const armed = useRef<(() => void) | null>(null);
  const arm = useCallback(() => {
    if (armed.current) return;
    const onGesture = (e: Event) => {
      if (held.current || (e.target instanceof Element && e.target.closest(".rl2-music"))) return;
      void play().then((ok) => ok && disarm());
    };
    const disarm = () => {
      document.removeEventListener("pointerup", onGesture, true);
      document.removeEventListener("keydown", onGesture, true);
      armed.current = null;
    };
    document.addEventListener("pointerup", onGesture, true);
    document.addEventListener("keydown", onGesture, true);
    armed.current = disarm;
  }, [play]);

  const start = useCallback(() => {
    if (held.current) return;
    void play().then((ok) => !ok && arm());
  }, [play, arm]);

  useImperativeHandle(ref, () => ({ start }), [start]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      held.current = true;
      sessionStorage.setItem(storageKey.current, "1");
      setPlaying(false);
      fade(0, FADE_OUT_MS, () => a.pause());
    } else {
      held.current = false;
      sessionStorage.removeItem(storageKey.current);
      armed.current?.();
      void play();
    }
  };

  useEffect(() => {
    storageKey.current = `odevelle:music-paused:${location.pathname}`;
    held.current = sessionStorage.getItem(storageKey.current) === "1";
    const a = audioRef.current;

    // Rest while the page is hidden; carry on when the guest returns.
    let rested = false;
    const onVisibility = () => {
      if (!a) return;
      if (document.hidden && !a.paused) {
        rested = true;
        a.pause();
      } else if (!document.hidden && rested) {
        rested = false;
        if (!held.current) void play();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      armed.current?.();
      cancelAnimationFrame(fadeRaf.current);
    };
  }, [play]);

  return (
    <div data-section="music">
      <audio ref={audioRef} preload="none" loop onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}>
        <source src={src} type={type} />
      </audio>
      <button
        type="button"
        className="rl2-music"
        onClick={toggle}
        aria-pressed={playing}
        aria-label={playing ? "Pause music" : "Play music"}
        data-state={playing ? "playing" : "paused"}
      >
        <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="rl2-music-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8f6d38" />
              <stop offset="0.45" stopColor="#d5bb8a" />
              <stop offset="0.6" stopColor="#f0dfb6" />
              <stop offset="1" stopColor="#b08a50" />
            </linearGradient>
          </defs>
          <g className="rl2-music__ring">
            <circle cx="24" cy="24" r="22.2" className="rl2-music__line" />
            <circle cx="24" cy="24" r="18" className="rl2-music__line" />
            {BEADS.map((b, i) =>
              b.diamond ? (
                <rect
                  key={i}
                  x={b.x - 0.9}
                  y={b.y - 0.9}
                  width="1.8"
                  height="1.8"
                  transform={`rotate(${b.angle + 45} ${b.x.toFixed(2)} ${b.y.toFixed(2)})`}
                  className="rl2-music__gem"
                />
              ) : (
                <circle key={i} cx={b.x.toFixed(2)} cy={b.y.toFixed(2)} r="0.55" className="rl2-music__gem" />
              ),
            )}
          </g>
          <circle cx="24" cy="24" r="15.6" className="rl2-music__engrave" />
          <g className="rl2-music__harp">
            {STRINGS.map((st, i) => (
              <line
                key={i}
                x1={st.x}
                x2={st.x}
                y1={st.top.toFixed(2)}
                y2={st.bottom.toFixed(2)}
                className="rl2-music__string"
                style={{ animationDelay: `${(i * 0.12).toFixed(2)}s` }}
              />
            ))}
            <path d={NECK} className="rl2-music__neck" />
            <path d="M19.6 33.8 21.6 33.8 33.4 16.6 32.2 15.6z" className="rl2-music__gold" />
            <path d="M16.5 16.4h1.8v16.4h-1.8z" className="rl2-music__gold" />
            <path d="M15.6 14.1h3.6l-.5 2.4h-2.6z" className="rl2-music__gold" />
            <path d="M15.4 32.6h4l.6 1.3h-5.2z" className="rl2-music__gold" />
            <path d="M14.6 34.2h7.4v1.5h-7.4z" className="rl2-music__gold" />
            <path d="M16.3 31.4c-1.8-.2-2.6 1.4-1.6 2.2.6.4 1.3 0 1.1-.6" className="rl2-music__scroll" />
          </g>
          <path d="M14.8 14.6 33.2 33.4" pathLength={1} className="rl2-music__mute" />
        </svg>
      </button>
    </div>
  );
}
