import Image from "next/image";
import type { CSSProperties } from "react";
import { asset, placement, type Asset } from "../assets";
import { Art, box, centred, delay, sizesFor, u } from "../layout";
import type { Ceremony, DoorKey } from "../model";

/*
 * Section 06, Our Ceremonies: the PSD's serpentine azulejo staircase joining a doorway per
 * ceremony (artboard 5, y 2413–5178).
 *
 * Geometry. The PSD's six doors and five flights, scaled by STAIR_SCALE about the column's
 * centre: the brief's ceremony texts (description + venue) are about twice the PSD's dummy
 * copy, and the PSD leaves only ~140–250 px beside each flight. Scaling the flights
 * uniformly keeps their proportions and tiles undistorted; doors keep their PSD size and
 * sit where the scaled flights meet. More than six ceremonies continue the rhythm (each
 * pair of steps repeats the PSD's 3rd→5th door spacing); fewer simply stop.
 *
 * Motion (theme.css, "ceremonies"), as one journey down the stairs:
 *  - the staircase is architecture: always whole and in place. A soft champagne light, clipped
 *    to the tiles, travels down each flight step by step with the scroll (CSS scroll-driven
 *    animation along the flight's curve; none without support or with reduced motion);
 *  - each doorway is its fixed frame (flowers and lamps included) with the doors as separate
 *    leaves (asset pipeline, "door layers"). As it nears mid-screen the leaves swing on their
 *    hinges in perspective (the curtains gather to the sides), a warm light rises in the
 *    doorway, and the painted open state settles in. Scroll-linked, so it is right at any
 *    scroll position, reverses with the scroll and never re-triggers; without scroll-driven
 *    animations it plays once when the ceremony is shown. A tap closes or reopens a door;
 *  - the words follow: title, date and time, description, venue.
 * Reduced motion or no script: doors open, staircase still, words in place.
 */

const ORIGIN = 2413;
const SCALE = 1.3;
const CX = 365;
/** Scaling moves the first doorway down; lift the whole staircase back under the heading. */
const LIFT = 96;

/** The PSD's doorways (section coords), in order, and which text side each uses. */
const PSD_DOORS: { x: number; y: number; w: number; h: number }[] = [
  { x: 407, y: 141, w: 218, h: 288 },
  { x: 97, y: 504, w: 206, h: 282 },
  { x: 451, y: 903, w: 189, h: 267 },
  { x: 55, y: 1265, w: 231, h: 344 },
  { x: 376, y: 1744, w: 267, h: 303 },
  { x: 74, y: 2183, w: 261, h: 346 },
];
/** Where the PSD starts each ceremony's title (section y), nudged where the longer copy needs room. */
const PSD_TEXT_TOP = [235, 668, 1046, 1505, 1930, 2316];
const FLIGHT = { w: 439, h: 349 };

const DOOR_ASSET: Record<DoorKey, { closed: string; open?: string; label: string }> = {
  doce: { closed: "doce-door-closed", open: "doce-door-open", label: "carved wooden doors" },
  roce: { closed: "roce-palm-door", open: "roce-palm-open", label: "palm-leaf doors" },
  jevon: { closed: "jevon-door-closed", open: "jevon-door-open", label: "green double doors" },
  nuptials: { closed: "nuptials-door-closed", open: "nuptials-door-open", label: "church doors" },
  reception: { closed: "reception-door-closed", open: "reception-door-open", label: "reception doors" },
  portonem: { closed: "portonem-curtain-closed", open: "portonem-curtain-open", label: "ceremonial curtains" },
};

const scaleX = (x: number) => CX + (x - 360) * SCALE;

type Slot = { door: { x: number; y: number; w: number; h: number }; textTop: number; side: "left" | "right" };

/** Slot i of the staircase (any i): its door box in the scaled layout, its text top and the text's side. */
function slot(i: number): Slot {
  if (i < PSD_DOORS.length) {
    const d = PSD_DOORS[i];
    const bottom = (d.y + d.h) * SCALE;
    const cx = scaleX(d.x + d.w / 2);
    return { door: { x: cx - d.w / 2, y: bottom - d.h - LIFT, w: d.w, h: d.h }, textTop: PSD_TEXT_TOP[i] * SCALE - LIFT, side: i % 2 ? "right" : "left" };
  }
  // Beyond the PSD: repeat the last two steps' spacing.
  const back = slot(i - 2);
  const period = (PSD_DOORS[5].y + PSD_DOORS[5].h - (PSD_DOORS[3].y + PSD_DOORS[3].h)) * SCALE;
  const model = PSD_DOORS[i % 2 ? 5 : 4];
  return { ...back, door: { ...back.door, y: back.door.y + period, w: model.w, h: model.h }, textTop: back.textTop + period };
}

/** Flight i joins door i to door i+1: the PSD's five, then alternating. */
function flight(i: number) {
  const psd = asset("azulejo-staircase").placements;
  const base = psd[i % 2 === 0 ? (i < psd.length ? i : 4) : i < psd.length ? i : 3];
  const shift = i < psd.length ? 0 : Math.ceil((i - psd.length + 1) / 2) * (PSD_DOORS[5].y + PSD_DOORS[5].h - (PSD_DOORS[3].y + PSD_DOORS[3].h));
  return { x: scaleX(base.x), y: (base.y - ORIGIN + shift) * SCALE - LIFT, w: FLIGHT.w * SCALE, h: FLIGHT.h * SCALE, mirrored: !!base.mirrored };
}

export function Ceremonies({ items, title = "Our Ceremonies", subtitle }: { items: Ceremony[]; title?: string; subtitle?: string }) {
  const stairs = asset("azulejo-staircase");
  const strip = asset("decor-azulejo-tile-strip");
  const last = slot(items.length - 1);
  const height = Math.max(last.door.y + last.door.h, last.textTop + 420) + 150;
  const stripAt = placement(strip, "after-ceremonies");

  return (
    <section data-section="events" className="pt3-sec pt3-ceremonies" aria-labelledby="pt3-ceremonies-title" style={{ height: u(height) }}>
      <div data-reveal-group>
        <h2 id="pt3-ceremonies-title" className="pt3-title" style={centred(360, 22, 560)} data-reveal="rise">
          {title}
        </h2>
        {subtitle && (
          <p className="pt3-ceremonies__subtitle" style={{ ...centred(360, 86, 560), ...delay(140) }} data-reveal="rise">
            {subtitle}
          </p>
        )}
      </div>

      {items.slice(0, -1).map((_, i) => {
        const f = flight(i);
        return (
          <div key={`f${i}`} className="pt3-flight" style={box(f.x, f.y, f.w, f.h)} aria-hidden="true">
            <Image src={stairs.src} width={stairs.width} height={stairs.height} alt="" sizes={sizesFor(f.w)} loading="lazy" draggable={false} className="pt3-art__img" style={f.mirrored ? { scale: "-1 1" } : undefined} />
            {/* The travelling light, masked to the tiles (the mask loads as the flight nears). */}
            <div className="pt3-flight__light" data-lazy-bg style={{ "--stair-src": `url("${stairs.src}")`, ...(f.mirrored && { scale: "-1 1" }) } as CSSProperties}>
              <span className="pt3-flight__spot" />
            </div>
          </div>
        );
      })}

      <ol className="pt3-ceremonies__list">
        {items.map((c, i) => {
          const s = slot(i);
          const door = DOOR_ASSET[c.door];
          const textX = s.side === "left" ? 46 : 354;
          return (
            <li key={c.id} className={`pt3-ceremony pt3-ceremony--${s.side}`} data-reveal-group>
              <Door kind={c.door} at={s.door} closed={asset(door.closed)} open={door.open ? asset(door.open) : undefined} title={c.title} label={door.label} />
              <article className={`pt3-ceremony__text pt3-ceremony__text--${s.side}`} style={box(textX, s.textTop, 320)}>
                <h3 className="pt3-ceremony__title" data-reveal="rise" style={delay(120)}>
                  <CeremonyTitle text={c.title} />
                </h3>
                <p className="pt3-ceremony__when" data-reveal="rise" style={delay(220)}>
                  {c.dateLabel}
                  <br />
                  <span className="pt3-label pt3-ceremony__time">{c.timeLabel}</span>
                </p>
                {c.description && (
                  <p className="pt3-body pt3-ceremony__desc" data-reveal="rise" style={delay(320)}>
                    {c.description}
                  </p>
                )}
                {c.venue.length > 0 && (
                  <p className="pt3-ceremony__venue" data-reveal="rise" style={delay(420)}>
                    <span className="pt3-sr">Venue: </span>
                    {c.venue.map((v, k) => (
                      <span key={k} className="pt3-ceremony__venue-line">
                        {v}
                        {k < c.venue.length - 1 ? "," : ""}
                      </span>
                    ))}
                  </p>
                )}
                {c.mapHref && (
                  <a className="pt3-link" href={c.mapHref} target="_blank" rel="noopener noreferrer" data-reveal="rise" style={delay(500)}>
                    Directions<span className="pt3-sr"> to {c.venue[0] ?? c.title} (opens Google Maps)</span>
                  </a>
                )}
              </article>
            </li>
          );
        })}
      </ol>

      <Art asset={strip} at={{ ...stripAt, y: height - stripAt.h }} className="pt3-strip" />
    </section>
  );
}

/** "Second Day / Portonem" breaks after the slash, so the two names read as two deliberate lines. */
function CeremonyTitle({ text }: { text: string }) {
  const parts = text.split(/\s+\/\s+/);
  if (parts.length < 2) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) => (
        <span key={i} className="pt3-block">
          {p}
          {i < parts.length - 1 && <span className="pt3-ceremony__slash"> /</span>}
        </span>
      ))}
    </>
  );
}

/** A box in percentages of the doorway image (fractions in). */
const pct = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` });

function Door({ kind, at, closed, open, title, label }: { kind: DoorKey; at: { x: number; y: number; w: number; h: number }; closed: Asset; open?: Asset; title: string; label: string }) {
  const L = open?.layers;
  if (!open || !L) {
    // A doorway without an open state: the closed art alone.
    return (
      <div className="pt3-door pt3-door--still" data-door={kind} style={box(at.x, at.y, at.w, at.h)}>
        <Image src={closed.src} width={closed.width} height={closed.height} alt="" sizes={sizesFor(at.w)} loading="lazy" draggable={false} className="pt3-door__frame" />
      </div>
    );
  }
  const lb = L.leavesBox;
  const leftW = L.seam - lb.x;
  const rightW = lb.x + lb.w - L.seam;
  const curtain = kind === "portonem";
  // The doors image is shared by both leaves (each shows its half) and masks the interior and the shading.
  const leavesVars = { "--leaves-src": `url("${L.leaves}")` } as CSSProperties;
  const leaf = (side: "left" | "right") => {
    const w = side === "left" ? leftW : rightW;
    const imgStyle: CSSProperties = { width: `${(lb.w / w) * 100}%`, [side]: 0 };
    return (
      <div className={`pt3-door__leaf pt3-door__leaf--${side}`} style={pct({ x: side === "left" ? lb.x : L.seam, y: lb.y, w, h: lb.h })}>
        {/* Plain img: the same small file is the mask for the interior and the shade (one download). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={L.leaves} width={L.leavesWidth} height={L.leavesHeight} alt="" loading="lazy" decoding="async" draggable={false} className="pt3-door__leaf-img" style={imgStyle} />
        <span className="pt3-door__shade" style={{ maskSize: `${(lb.w / w) * 100}% 100%`, WebkitMaskSize: `${(lb.w / w) * 100}% 100%`, maskPosition: side === "left" ? "0 0" : "100% 0", WebkitMaskPosition: side === "left" ? "0 0" : "100% 0" }} />
      </div>
    );
  };
  return (
    <div
      className="pt3-door"
      data-door={kind}
      data-openable=""
      data-motion={curtain ? "curtain" : "hinge"}
      data-swap={open.swap ? "" : undefined}
      style={{ ...box(at.x, at.y, at.w, at.h), ...leavesVars }}
    >
      <span className="pt3-door__glow" aria-hidden="true" />
      {/* What lies beyond: a warm light rising in the doorway (theme.css, per ceremony). */}
      <span className="pt3-door__interior" aria-hidden="true" style={pct(lb)} />
      <Image src={L.frame} width={closed.width} height={closed.height} alt="" sizes={sizesFor(at.w)} loading="lazy" draggable={false} className="pt3-door__frame" />
      <Image src={open.src} width={open.width} height={open.height} alt="" sizes={sizesFor(at.w)} loading="lazy" draggable={false} className="pt3-door__open" />
      {leaf("left")}
      {leaf("right")}
      <button type="button" className="pt3-door__toggle" data-door-toggle aria-pressed="false">
        <span className="pt3-sr">
          Open or close the {label} ({title})
        </span>
      </button>
    </div>
  );
}
