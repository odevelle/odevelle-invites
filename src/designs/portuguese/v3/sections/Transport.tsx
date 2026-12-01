import Image from "next/image";
import { asset, placement } from "../assets";
import { Art, box, centred, delay, sizesFor, u } from "../layout";
import type { TransportLeg } from "../model";

/*
 * Section 07, Transport (artboard 6, y 0–850): azulejo corner brackets, then one row per
 * coach, alternating sides as in the PSD (Bedford in the groom's frame, Leyland in the
 * bride's). Each coach drives into its tile frame from the outer side and eases to a
 * stop inside it (theme.css "coach"); it never crosses the screen.
 */

const ROW = 314;
const FIRST_FRAME_Y = 241;
const COACHES = ["transport-blue-bedford-coach", "transport-vintage-leyland-bus"] as const;

export function Transport({ legs }: { legs: TransportLeg[] }) {
  const corner = asset("decor-azulejo-corner");
  const frame = asset("transport-azulejo-tile-frame");
  const frames = [placement(frame, "groom"), placement(frame, "bride")];
  const height = FIRST_FRAME_Y + legs.length * ROW + 30;

  return (
    <section data-section="transport" className="pt3-sec pt3-transport" aria-labelledby="pt3-transport-title" style={{ height: u(height) }}>
      <div data-reveal-group>
        <Art asset={corner} at={placement(corner, "left")} data-reveal="from-left" />
        <Art asset={corner} at={placement(corner, "right")} data-reveal="from-right" />
        <h2 id="pt3-transport-title" className="pt3-italic pt3-title" style={{ ...centred(360, 92, 400), ...delay(200) }} data-reveal="rise">
          Transport
        </h2>
      </div>

      <ul className="pt3-transport__legs">
        {legs.map((leg, i) => {
          const side = i % 2; // 0: frame left, words right
          const f = { ...frames[side], y: frames[side].y + Math.floor(i / 2) * ROW * 2 };
          const coach = asset(COACHES[side]);
          const c = placement(coach);
          const window = { x: f.x - 24, y: f.y - 24, w: f.w + 48, h: f.h + 48 };
          const textX = side ? 34 : 392;
          return (
            <li key={i} className={`pt3-leg pt3-leg--${side ? "right" : "left"}`} data-reveal-group>
              <Art asset={frame} at={f} data-reveal="fade" />
              <div className="pt3-coach-window" style={box(window.x, window.y, window.w, window.h)} aria-hidden="true">
                <div className={`pt3-coach pt3-coach--from-${side ? "right" : "left"}`} style={{ ...box(c.x - window.x, c.y - frames[side].y + f.y - window.y, c.w, c.h), ...delay(250) }} data-reveal="coach">
                  <Image src={coach.src} width={coach.width} height={coach.height} alt="" sizes={sizesFor(c.w)} loading="lazy" draggable={false} className="pt3-art__img" />
                </div>
              </div>
              <div className={`pt3-leg__text pt3-leg__text--${side ? "right" : "left"}`} style={box(textX, f.y + 2, side ? 270 : 296)}>
                <h3 className="pt3-italic pt3-leg__title" data-reveal="rise" style={delay(450)}>
                  {leg.title}
                </h3>
                {leg.forName && (
                  <p className="pt3-plain pt3-leg__for" data-reveal="rise" style={delay(520)}>
                    {leg.forName}
                  </p>
                )}
                <p className="pt3-italic pt3-leg__body" data-reveal="rise" style={delay(600)}>
                  <span className="pt3-sr">Pick-up: </span>
                  {leg.lines.map((l, k) => (
                    <span key={k} className="pt3-block">
                      {l}
                      {k < leg.lines.length - 1 ? "," : ""}
                    </span>
                  ))}
                </p>
                <p className="pt3-italic pt3-leg__body pt3-leg__when" data-reveal="rise" style={delay(700)}>
                  <span className="pt3-block">Departure</span>
                  <span className="pt3-block pt3-plain">{leg.departure.date}</span>
                  <span className="pt3-block pt3-plain">{leg.departure.time}</span>
                </p>
                {leg.note && <p className="pt3-italic pt3-leg__note">{leg.note}</p>}
                {leg.mapHref && (
                  <a className="pt3-link" href={leg.mapHref} target="_blank" rel="noopener noreferrer">
                    Directions<span className="pt3-sr"> to the pick-up point (opens Google Maps)</span>
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
