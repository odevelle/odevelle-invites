"use client";

import Image from "next/image";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import type { Asset } from "../assets";

/*
 * The opening: the envelope video, paused on its first frame (a small poster
 * image; no video data is fetched yet). Intent to tap (hover, focus, touch)
 * starts buffering; a tap breaks the seal: the ring around it opens into a
 * bloom of pearl light that settles before the flaps move (during the video's
 * still first second); then the envelope opening plays untouched. Only
 * once both flaps have swung fully clear does pearl light rise over the open
 * paper: the glow shimmers, flares, and the overlay dissolves into the
 * invitation rendered underneath.
 *
 * Reduced motion: the tap skips the video and fades straight in.
 */

type Phase = "idle" | "opening" | "leaving" | "gone";

export type IntroductionProps = {
  videoSrc: string;
  poster: Asset;
  seal: { x: number; y: number };
  /** Who the invitation is from, for the accessible label. */
  hostsLine: string;
};

type Props = IntroductionProps & {
  /** Called inside the tap (a user gesture), e.g. to start music. */
  onOpen: () => void;
  /** Called when the overlay starts fading out. */
  onReveal: () => void;
};

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/*
 * The video's timeline (4.5 s): the flaps start to part at ~1.4 s, the left
 * flap is clear by ~2.3 s, the right flap by ~3.3 s, then plain paper to the end.
 * No light touches the opening itself: it all happens on the open paper.
 */
/** Both flaps have swung fully clear: pearl light may begin. */
const OPEN_AT = 3.35;
/** The pearl tint is full (a soft, quick rise so the paper never flashes white). */
const PEARL_FULL = 3.75;
/** The shimmer (flare, nacre, dust) is full. */
const GLOW_FULL = 4.2;
/** Cut to the invitation, a moment after the glow peaks (the video ends at 4.5 s). */
const CUT_AT = 4.3;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Ease in and out, so the light swells and settles rather than switching on. */
const smooth = (v: number) => v * v * (3 - 2 * v);
const FADE_MS = 1300;

export function IntroductionScreen({ videoSrc, poster, seal, hostsLine, onOpen, onReveal }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  // Start at the top, whatever the browser restored.
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }, []);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    setPhase("leaving");
    onReveal();
    window.setTimeout(() => setPhase("gone"), FADE_MS);
  }, [onReveal]);

  /** Buffer on intent, so playback starts promptly on tap without loading video for visitors who never open it. */
  const warm = useCallback(() => {
    const v = videoRef.current;
    // Reduced motion never plays the video, so never fetch it.
    if (v && v.preload !== "auto" && !prefersReducedMotion()) {
      v.preload = "auto";
      v.load();
    }
  }, []);

  const open = useCallback(() => {
    if (phase !== "idle") return;
    onOpen();
    setPhase("opening");
    const v = videoRef.current;
    if (!v || prefersReducedMotion()) {
      window.setTimeout(leave, 350);
      return;
    }
    warm();
    // From the very start: the video's still first second is the seal's moment of light.
    v.play().catch(leave);
  }, [phase, onOpen, warm, leave]);

  // Pearl light, locked to the video's own clock (not wall time), so it can
  // never start over a moving flap even if playback stutters. Runs only while the video plays.
  useEffect(() => {
    if (phase !== "opening") return;
    const v = videoRef.current;
    const stage = stageRef.current;
    if (!v || !stage) return;
    let raf = 0;
    let vfc = 0;
    const paint = () => {
      const t = v.currentTime;
      stage.style.setProperty("--pearl", String(smooth(clamp01((t - OPEN_AT) / (PEARL_FULL - OPEN_AT)))));
      stage.style.setProperty("--glow", String(smooth(clamp01((t - OPEN_AT) / (GLOW_FULL - OPEN_AT)))));
      // Cut on the exact frame: "timeupdate" only fires ~4 times a second.
      if (t >= CUT_AT) leave();
    };
    const onFrame = () => {
      paint();
      vfc = v.requestVideoFrameCallback(onFrame);
    };
    const onRaf = () => {
      paint();
      raf = requestAnimationFrame(onRaf);
    };
    if ("requestVideoFrameCallback" in v) vfc = v.requestVideoFrameCallback(onFrame);
    else raf = requestAnimationFrame(onRaf);
    return () => {
      if (vfc) v.cancelVideoFrameCallback(vfc);
      cancelAnimationFrame(raf);
    };
  }, [phase, leave]);

  // Fallbacks for the cut (no frame callbacks, a stall, an error): never strand the guest.
  useEffect(() => {
    if (phase !== "opening") return;
    const v = videoRef.current;
    if (!v) return;
    const check = () => {
      if (v.currentTime >= CUT_AT) leave();
    };
    const safety = window.setTimeout(leave, 10_000);
    v.addEventListener("timeupdate", check);
    v.addEventListener("ended", leave);
    v.addEventListener("error", leave);
    return () => {
      window.clearTimeout(safety);
      v.removeEventListener("timeupdate", check);
      v.removeEventListener("ended", leave);
      v.removeEventListener("error", leave);
    };
  }, [phase, leave]);

  if (phase === "gone") return null;

  const sealStyle = { "--seal-x": seal.x, "--seal-y": seal.y } as CSSProperties;

  return (
    <div className="rl2-intro" data-phase={phase} style={sealStyle}>
      <div ref={stageRef} className="rl2-intro__stage">
        <Image
          src={poster.src}
          width={poster.w}
          height={poster.h}
          alt=""
          fetchPriority="high"
          loading="eager"
          sizes="(orientation: portrait) 100vw, 57vh"
          className="rl2-intro__media"
        />
        <video
          ref={videoRef}
          className="rl2-intro__media rl2-intro__video"
          data-playing={playing ? "" : undefined}
          src={videoSrc}
          width={poster.w}
          height={poster.h}
          muted
          playsInline
          preload="none"
          disablePictureInPicture
          disableRemotePlayback
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
        />
        {/* Pearl light in the opening (driven by --pearl / --glow from the video clock). */}
        <span aria-hidden="true" className="rl2-intro__pearl" />
        <span aria-hidden="true" className="rl2-intro__flare" />
        <span aria-hidden="true" className="rl2-intro__nacre" />
        <span aria-hidden="true" className="rl2-intro__dust" />
        <span aria-hidden="true" className="rl2-intro__wash" />
        <span aria-hidden="true" className="rl2-intro__halo" />
        <span aria-hidden="true" className="rl2-intro__bloom" />
        <button
          type="button"
          className="rl2-intro__tap"
          onClick={open}
          onPointerEnter={warm}
          onPointerDown={warm}
          onFocus={warm}
          disabled={phase !== "idle"}
          aria-label={`Open the invitation from ${hostsLine}`}
        >
          <span aria-hidden="true" className="rl2-intro__hint">
            Tap the seal to open
          </span>
        </button>
      </div>
    </div>
  );
}
