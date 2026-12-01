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
 * Motion (theme.css, "ceremonies"): as a ceremony comes into view its doorway rises in,
 * then the title, the date and words; the flight below unfolds with the scroll (CSS scroll-
 * driven animation, or a timed reveal where unsupported); doors with an open state then
 * swing open from the seam (the open art is laid over the closed one inside the opening,
 * so the frame never moves). A tap closes or reopens them.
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
  doce: { closed: "doce-door-closed", label: "carved wooden doorway" },
  roce: { closed: "roce-palm-door", label: "palm-leaf doorway" },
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
        <h2 id="pt3-ceremonies-title" className="pt3-italic pt3-title" style={centred(360, 22, 560)} data-reveal="rise">
          {title}
        </h2>
        {subtitle && (
          <p className="pt3-italic pt3-ceremonies__subtitle" style={{ ...centred(360, 86, 560), ...delay(140) }} data-reveal="rise">
            {subtitle}
          </p>
        )}
      </div>

      {items.slice(0, -1).map((_, i) => {
        const f = flight(i);
        return (
          <div key={`f${i}`} className="pt3-flight" style={box(f.x, f.y, f.w, f.h)} data-reveal="stair" aria-hidden="true">
            <Image src={stairs.src} width={stairs.width} height={stairs.height} alt="" sizes={sizesFor(f.w)} loading="lazy" draggable={false} className="pt3-art__img" style={f.mirrored ? { scale: "-1 1" } : undefined} />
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
              <Door kind={c.door} at={s.door} closed={asset(door.closed)} open={door.open ? asset(door.open) : undefined} title={c.title} label={door.label} still={!door.open} />
              <article className={`pt3-ceremony__text pt3-ceremony__text--${s.side}`} style={box(textX, s.textTop, 320)}>
                <h3 className="pt3-italic pt3-ceremony__title" data-reveal="rise" style={delay(200)}>
                  {c.title}
                </h3>
                <p className="pt3-plain pt3-ceremony__when" data-reveal="rise" style={delay(340)}>
                  {c.dateLabel}
                  <br />
                  <span className="pt3-ceremony__time">{c.timeLabel}</span>
                </p>
                {c.description && (
                  <p className="pt3-italic pt3-ceremony__desc" data-reveal="rise" style={delay(460)}>
                    {c.description}
                  </p>
                )}
                {c.venue.length > 0 && (
                  <p className="pt3-italic pt3-ceremony__venue" data-reveal="rise" style={delay(560)}>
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
                  <a className="pt3-link" href={c.mapHref} target="_blank" rel="noopener noreferrer" data-reveal="rise" style={delay(640)}>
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

function Door({ kind, at, closed, open, title, label, still }: { kind: DoorKey; at: { x: number; y: number; w: number; h: number }; closed: Asset; open?: Asset; title: string; label: string; still: boolean }) {
  const ob = open?.openingBox;
  const seam = ob && ({ "--seam-t": `${ob.y * 100}%`, "--seam-b": `${(1 - ob.y - ob.h) * 100}%`, "--seam-x": `${(ob.x + ob.w / 2) * 100}%` } as CSSProperties);
  return (
    <div
      className={`pt3-door${still ? " pt3-door--still" : ""}`}
      data-door={kind}
      data-openable={open ? "" : undefined}
      style={{ ...box(at.x, at.y, at.w, at.h), ...seam }}
      data-reveal="door"
    >
      <Image src={closed.src} width={closed.width} height={closed.height} alt="" sizes={sizesFor(at.w)} loading="lazy" draggable={false} className="pt3-door__closed" />
      {open && (
        <>
          <Image src={open.src} width={open.width} height={open.height} alt="" sizes={sizesFor(at.w)} loading="lazy" draggable={false} className="pt3-door__open" />
          <button type="button" className="pt3-door__toggle" data-door-toggle aria-pressed="false">
            <span className="pt3-sr">
              Open or close the {label} ({title})
            </span>
          </button>
        </>
      )}
    </div>
  );
}
