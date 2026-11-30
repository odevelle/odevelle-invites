import type { ReactNode } from "react";
import type { RsvpView } from "@/invitation/view";
import { RsvpForm } from "../../../shared/rsvp/RsvpForm";
import type { RsvpFormClasses } from "../../../shared/rsvp/parts";
import { delay } from "../psd";

/*
 * The reply card: the shared RsvpForm set on a sheet of ivory stationery with
 * an antique-gold double rule, Baroque corner flourishes, fleurons at the top
 * and bottom centre and the couple's monogram in a laurel medallion. After a
 * reply, the couple's initials are pressed into a wax seal.
 *
 * Entrance (theme.css, "rsvp card"): the paper fades in, the gold rule is
 * traced from the top fleuron round both sides to the bottom one, the corners
 * and medallion draw themselves, then the words and each field follow in turn
 * and a light passes over the button. Without motion everything is simply there.
 */

/** "Rafael & Isabel" → "R & I". */
export const initials = (hostsLine: string) =>
  hostsLine
    .split(/\s*(?:&|,| and )\s*/)
    .filter(Boolean)
    .map((name) => [...name.trim()][0]?.toUpperCase() ?? "")
    .join(" & ");

const formClasses: Partial<RsvpFormClasses> = {
  form: "rl2-form",
  field: "rl2-form__field",
  label: "rl2-form__label",
  hint: "rl2-form__hint",
  input: "rl2-form__input",
  textarea: "rl2-form__input rl2-form__textarea",
  select: "rl2-form__input rl2-form__select",
  group: "rl2-form__group",
  legend: "rl2-form__label rl2-form__legend",
  choices: "rl2-form__choices",
  choice: "rl2-form__choice",
  choiceInput: "rl2-form__choice-input",
  error: "rl2-form__error",
  alert: "rl2-form__alert",
  privacy: "rl2-form__privacy",
  submit: "rl2-form__submit",
  status: "rl2-form__status",
  statusTitle: "rl2-form__status-title",
  again: "rl2-form__again",
};

/* Rule timing (ms after the section reveals): top → corners → sides → corners → bottom. */
const T = { top: 150, topCorners: 450, sides: 550, bottomCorners: 1050, bottom: 1150, monogram: 250, words: 450 };

export function RsvpCard({ slug, hostsLine, rsvp, note }: { slug: string; hostsLine: string; rsvp: RsvpView; note?: string }) {
  const letters = initials(hostsLine);
  return (
    <div className="rl2-rsvp-card" data-reveal="rise" style={delay(0)}>
      <Foil />
      <div className="rl2-rsvp-frame" aria-hidden="true">
        <span className="rl2-rule rl2-rule--top rl2-rule--l" data-reveal="draw-x" style={delay(T.top)} />
        <span className="rl2-rule rl2-rule--top rl2-rule--r" data-reveal="draw-x" style={delay(T.top)} />
        <span className="rl2-rule rl2-rule--side rl2-rule--l" data-reveal="draw-y" style={delay(T.sides)} />
        <span className="rl2-rule rl2-rule--side rl2-rule--r" data-reveal="draw-y" style={delay(T.sides)} />
        <span className="rl2-rule rl2-rule--bottom rl2-rule--l" data-reveal="draw-x" style={delay(T.bottom)} />
        <span className="rl2-rule rl2-rule--bottom rl2-rule--r" data-reveal="draw-x" style={delay(T.bottom)} />
        <Corner at="tl" ms={T.topCorners} />
        <Corner at="tr" ms={T.topCorners} />
        <Corner at="bl" ms={T.bottomCorners} />
        <Corner at="br" ms={T.bottomCorners} />
        <Fleuron at="top" ms={T.top - 100} />
        <Fleuron at="bottom" ms={T.bottom + 250} />
      </div>

      <header className="rl2-rsvp-card__head">
        <div className="rl2-mono" aria-hidden="true">
          <Medallion ms={T.monogram} />
          <span className="rl2-mono__letters" data-reveal="settle" style={delay(T.monogram + 300)}>
            {letters}
          </span>
        </div>
        <p className="rl2-rsvp-card__title" data-reveal="lift" style={delay(T.words)}>
          Kindly RSVP
        </p>
        <Divider ms={T.words + 120} />
        <p className="rl2-rsvp-card__lede" data-reveal="lift" style={delay(T.words + 240)}>
          Please let us know if you’ll be joining us
        </p>
        {note && (
          <p className="rl2-rsvp-card__note" data-reveal="lift" style={delay(T.words + 340)}>
            {note}
          </p>
        )}
      </header>

      <RsvpForm slug={slug} hostsLine={hostsLine} rsvp={rsvp} classes={formClasses} seal={<WaxSeal letters={letters} />} />

      <p className="rl2-rsvp-card__foot" data-reveal="lift" style={delay(1300)}>
        Thank you for responding
      </p>
    </div>
  );
}

/** The gold-foil gradient every ornament strokes and fills with (each shape gets its own sweep of it). */
function Foil() {
  return (
    <svg className="rl2-foil-defs" aria-hidden="true" focusable="false" width="0" height="0">
      <defs>
        <linearGradient id="rl2-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a6a35" />
          <stop offset="0.38" stopColor="#c4a165" />
          <stop offset="0.52" stopColor="#ecd7a4" />
          <stop offset="0.68" stopColor="#b48f55" />
          <stop offset="1" stopColor="#8a6a35" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/*
 * One corner, drawn top-left in a 80×80 box whose origin sits on the outer
 * rule (the inner rule runs at y = 5). The inner rule turns in a notched arc;
 * a scrolling tendril with leaves runs along each edge (one half, mirrored
 * across the diagonal) and a palmette points in along the diagonal.
 */
const CORNER_HALF = (
  <>
    <path className="rl2-orn__line" pathLength={1} d="M21 19C26 12.5 34 9.5 44 10c10 1 16 5 14 11-1.5 4-7 4-7.5.5-.3-2.5 2-3.7 3.5-2.3" />
    <path className="rl2-orn__line" pathLength={1} d="M57.5 13c5.5-2.6 11.5-3.2 17-2.6" />
    <path className="rl2-orn__fill" d="M28 11c3 4.5 8 6 12 5.5-3-3-7-5-12-5.5z" />
    <path className="rl2-orn__fill" d="M23.5 12.8c2-4.4 5.8-6 9-5.7-2 2.8-5 4.8-9 5.7z" />
    <circle className="rl2-orn__fill" cx="77.6" cy="10.3" r="1.2" />
  </>
);

function Corner({ at, ms }: { at: "tl" | "tr" | "bl" | "br"; ms: number }) {
  return (
    <svg className={`rl2-orn rl2-corner rl2-corner--${at}`} viewBox="0 0 80 80" data-reveal="trace" style={delay(ms)}>
      <path className="rl2-orn__line rl2-orn__hair" pathLength={1} d="M22.4 5A17.4 17.4 0 0 1 5 22.4" />
      {CORNER_HALF}
      <g transform="matrix(0 1 1 0 0 0)">{CORNER_HALF}</g>
      <path className="rl2-orn__fill" d="M20 20c5 3 12 9 15 15-6-3-12-10-15-15z" />
      <circle className="rl2-orn__fill" cx="38.4" cy="38.4" r="1.8" />
      <circle className="rl2-orn__fill" cx="43" cy="43" r="1.1" />
    </svg>
  );
}

/** A fleuron on the rule at the top or bottom centre: a diamond between two scrolls. */
const FLEURON_HALF = (
  <>
    <path className="rl2-orn__line" pathLength={1} d="M53 12c-6-6-14-6-16-1-1.5 4 3 6.5 5.5 3.5 1.5-1.7 0-3.7-1.7-2.9" />
    <path className="rl2-orn__line" pathLength={1} d="M53 12c-8 5-22 6-34 1-6-2.5-12-2-17-1" />
    <path className="rl2-orn__fill" d="M31 15.5c-3 4-8 5-12 4 3-2.7 7-4 12-4z" />
  </>
);

function Fleuron({ at, ms }: { at: "top" | "bottom"; ms: number }) {
  return (
    <svg className={`rl2-orn rl2-fleuron rl2-fleuron--${at}`} viewBox="0 0 120 24" data-reveal="trace" style={delay(ms)}>
      {FLEURON_HALF}
      <g transform="matrix(-1 0 0 1 120 0)">{FLEURON_HALF}</g>
      <path className="rl2-orn__line" pathLength={1} d="M60 4l6 8-6 8-6-8z" />
      <path className="rl2-orn__fill" d="M60 8.5l2.6 3.5-2.6 3.5-2.6-3.5z" />
    </svg>
  );
}

/** Leaves along a laurel stem (a cubic Bézier), alternating sides, smaller towards the tip. */
function laurel(p0: number[], p1: number[], p2: number[], p3: number[], count: number) {
  const at = (t: number, i: number) =>
    (1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * p1[i] + 3 * (1 - t) * t ** 2 * p2[i] + t ** 3 * p3[i];
  const slope = (t: number, i: number) =>
    3 * (1 - t) ** 2 * (p1[i] - p0[i]) + 6 * (1 - t) * t * (p2[i] - p1[i]) + 3 * t ** 2 * (p3[i] - p2[i]);
  return Array.from({ length: count }, (_, k) => {
    const t = 0.12 + (k / (count - 1)) * 0.82;
    const side = k % 2 ? 1 : -1;
    // Each leaf springs from the stem, angled towards the tip, its base on the stem.
    const dir = Math.atan2(slope(t, 1), slope(t, 0)) + (side * 48 * Math.PI) / 180;
    const size = 1 - t * 0.4;
    const rx = 7 * size;
    const x = at(t, 0) + Math.cos(dir) * rx * 0.85;
    const y = at(t, 1) + Math.sin(dir) * rx * 0.85;
    return { x, y, rotate: (dir * 180) / Math.PI, rx, ry: 2.5 * size };
  });
}

const STEM = [[46, 106], [22, 92], [17, 50], [34, 22]] as const;
const LEAVES = laurel([...STEM[0]], [...STEM[1]], [...STEM[2]], [...STEM[3]], 8);
const SPRIG = (
  <>
    <path className="rl2-orn__line" pathLength={1} d={`M${STEM[0]}C${STEM[1]} ${STEM[2]} ${STEM[3]}`} />
    {LEAVES.map((l, i) => (
      <ellipse
        key={i}
        className="rl2-orn__fill"
        cx={l.x.toFixed(2)}
        cy={l.y.toFixed(2)}
        rx={l.rx.toFixed(2)}
        ry={l.ry.toFixed(2)}
        transform={`rotate(${l.rotate.toFixed(1)} ${l.x.toFixed(2)} ${l.y.toFixed(2)})`}
      />
    ))}
  </>
);

/** The monogram's oval medallion: a double gold ring, pearls at the poles, laurel either side. */
function Medallion({ ms }: { ms: number }) {
  return (
    <svg className="rl2-orn rl2-mono__frame" viewBox="0 0 200 130" data-reveal="trace" style={delay(ms)}>
      <ellipse className="rl2-orn__line" pathLength={1} cx="100" cy="65" rx="58" ry="50" />
      <ellipse className="rl2-orn__line rl2-orn__hair" pathLength={1} cx="100" cy="65" rx="53" ry="45" />
      <circle className="rl2-orn__fill" cx="100" cy="12" r="2.4" />
      <circle className="rl2-orn__fill" cx="100" cy="118" r="2.4" />
      <circle className="rl2-orn__fill" cx="100" cy="5.5" r="1.3" />
      <circle className="rl2-orn__fill" cx="100" cy="124.5" r="1.3" />
      {SPRIG}
      <g transform="matrix(-1 0 0 1 200 0)">{SPRIG}</g>
    </svg>
  );
}

function Divider({ ms }: { ms: number }) {
  return (
    <svg className="rl2-orn rl2-rsvp-card__divider" viewBox="0 0 160 14" aria-hidden="true" data-reveal="trace" style={delay(ms)}>
      <path className="rl2-orn__line rl2-orn__hair" pathLength={1} d="M2 7h56M102 7h56" />
      <path className="rl2-orn__line" pathLength={1} d="M70 7c-3-4-8-4-9 0 1 3 4 3 5 1" />
      <path className="rl2-orn__line" pathLength={1} d="M90 7c3-4 8-4 9 0-1 3-4 3-5 1" />
      <path className="rl2-orn__fill" d="M80 1.5l5 5.5-5 5.5-5-5.5z" />
    </svg>
  );
}

/** A disc of wax with a soft, irregular edge (fixed, so server and client agree). */
const WAX_EDGE = (() => {
  const n = 28;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = 47 + Math.sin(i * 2.7) * 1.6 + Math.cos(i * 1.3) * 1.2;
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  });
  const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const f = (p: number[]) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
  let d = `M${f(mid(pts[n - 1], pts[0]))}`;
  pts.forEach((p, i) => (d += `Q${f(p)} ${f(mid(p, pts[(i + 1) % n]))}`));
  return `${d}Z`;
})();

function WaxSeal({ letters }: { letters: string }): ReactNode {
  return (
    <div className="rl2-seal" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <defs>
          <radialGradient id="rl2-wax" cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" className="rl2-seal__hi" />
            <stop offset="0.55" className="rl2-seal__mid" />
            <stop offset="1" className="rl2-seal__lo" />
          </radialGradient>
        </defs>
        <path d={WAX_EDGE} fill="url(#rl2-wax)" />
        <circle cx="50" cy="50" r="34" className="rl2-seal__press" />
        <circle cx="50" cy="50" r="30.5" className="rl2-seal__ring" />
      </svg>
      <span className="rl2-seal__letters">{letters}</span>
      <span className="rl2-seal__glint" />
    </div>
  );
}
