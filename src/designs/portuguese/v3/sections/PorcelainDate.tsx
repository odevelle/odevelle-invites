import Image from "next/image";
import type { CSSProperties } from "react";
import { asset, placement } from "../assets";
import { box, delay, sizesFor, u } from "../layout";

/*
 * Section 03, the date on three porcelain plates (artboard 5, y 0–380): day, month, year,
 * the middle plate larger. They are set down one after another (theme.css "plate":
 * a short drop with a soft settle, no bounce, no spin).
 */

const HEIGHT = 380;
/** The plate's flat centre is about this share of its diameter: long month names shrink to fit it. */
const WELL = 0.66;
/** Average advance of Bodoni Moda's upright capitals, with the month's tracking, per em. */
const CAP_ADVANCE = 0.74;

export function PorcelainDate({ day, month, year, iso }: { day: string; month: string; year: string; iso: string }) {
  const plate = asset("porcelain-cobalt-scalloped-plate");
  const plates = [
    { at: placement(plate, "day"), text: day, size: 42 },
    { at: placement(plate, "month"), text: month, size: Math.min(32, (placement(plate, "month").w * WELL) / (month.length * CAP_ADVANCE)) },
    { at: placement(plate, "year"), text: year, size: 42 },
  ];
  return (
    <section data-section="date" className="pt3-sec pt3-date" aria-label="The date" style={{ height: u(HEIGHT) }}>
      <time dateTime={iso} className="pt3-date__time" data-reveal-group>
        {plates.map((p, i) => (
          <span key={i} className="pt3-plate" style={{ ...box(p.at.x, p.at.y, p.at.w, p.at.h), ...delay(i * 170) }} data-reveal="plate">
            <Image src={plate.src} width={plate.width} height={plate.height} alt="" sizes={sizesFor(p.at.w)} loading="lazy" draggable={false} className="pt3-plate__img" />
            <span className={`pt3-plate__text${i === 1 ? " pt3-plate__text--month" : ""}`} style={{ "--fs": p.size } as CSSProperties}>
              {p.text}
            </span>
            {i < 2 && <span className="pt3-sr"> </span>}
          </span>
        ))}
      </time>
    </section>
  );
}
