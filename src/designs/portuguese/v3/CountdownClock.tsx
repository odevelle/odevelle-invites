"use client";

import { type CSSProperties, useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { centred } from "./layout";

/*
 * Days / hours / minutes / seconds to the ceremony (an absolute instant, so every guest
 * sees the same moment whatever their time zone). Ticks once a second, only while on
 * screen. Dashes until hydrated: the page is cached, so only the browser knows "now".
 * On the day (until midnight in the wedding's time zone) and afterwards it says so.
 */

const UNITS = [
  { key: "days", label: "Days", cx: 192.5 },
  { key: "hours", label: "Hours", cx: 310.5 },
  { key: "minutes", label: "Minutes", cx: 418 },
  { key: "seconds", label: "Seconds", cx: 535.5 },
] as const;

export function CountdownClock({ target, dayEnds }: { target: string; dayEnds: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useRef(true);
  const now = useRef<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const subscribe = useCallback((onChange: () => void) => {
    const tick = () => {
      now.current = Math.floor(Date.now() / 1000);
      onChange();
    };
    tick();
    const id = window.setInterval(() => visible.current && !document.hidden && tick(), 1000);
    const onVisible = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const seconds = useSyncExternalStore(subscribe, () => now.current, () => null);
  const left = seconds === null ? null : Math.floor(Date.parse(target) / 1000) - seconds;
  const phase = left === null ? "pending" : left > 0 ? "counting" : seconds! < Date.parse(dayEnds) / 1000 ? "today" : "after";

  if (phase === "today" || phase === "after") {
    return (
      <div ref={ref} className="pt3-clock" data-countdown-ready="true" data-phase={phase}>
        <p className="pt3-italic pt3-clock__message" style={centred(360, 216, 520)} role="status">
          {phase === "today" ? "Today is our special day!" : "And so our forever begins."}
        </p>
      </div>
    );
  }

  const parts =
    left === null
      ? null
      : { days: Math.floor(left / 86400), hours: Math.floor((left % 86400) / 3600), minutes: Math.floor((left % 3600) / 60), seconds: left % 60 };

  return (
    <div ref={ref} role="timer" aria-live="off" aria-label="Time until the ceremony" className="pt3-clock" data-countdown-ready={parts ? "true" : "false"} data-reveal-group>
      {UNITS.map((unit, i) => {
        const value = parts?.[unit.key];
        const text = value === undefined ? "—" : unit.key === "days" ? String(value) : String(value).padStart(2, "0");
        return (
          <div key={unit.key} className="pt3-clock__unit" data-reveal="rise" style={{ ...centred(unit.cx, 204, 130), "--pt3-d": `${360 + i * 120}ms` } as CSSProperties}>
            <span className="pt3-clock__value">{text}</span>
            <span className="pt3-clock__label">{unit.label}</span>
          </div>
        );
      })}
    </div>
  );
}
