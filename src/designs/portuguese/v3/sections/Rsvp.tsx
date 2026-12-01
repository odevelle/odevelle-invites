import Image from "next/image";
import type { CSSProperties } from "react";
import type { RsvpView } from "@/invitation/view";
import { RsvpForm } from "../../../shared/rsvp/RsvpForm";
import { asset, placement } from "../assets";
import { Art, sizesFor, u } from "../layout";
import { rsvpClasses } from "../rsvp";

/*
 * Section 08, RSVP (artboard 6, y 850–1960): the pale blue floral outline frame, a
 * cascade of beaded bougainvillea at each side and the porcelain jug of lilies, now
 * holding the shared RSVP form (styled as stationery in rsvp.ts / theme.css).
 *
 * The PSD's frame holds only the heading; a form is far taller, so the frame is a
 * nine-slice border (its floral corners and crest keep their shape, the side vines
 * stretch) around content that flows. The garlands anchor to the frame's top, the jug
 * to its bottom-right corner, all in PSD units, so they keep the PSD's relationships
 * whatever the form's height.
 */

const FRAME = { x: 22, y: 951, w: 668 };
const SECTION_Y = 850;

export function Rsvp({ note, deadline, form }: { note?: string; deadline?: string; form?: { slug: string; hostsLine: string; rsvp: RsvpView } }) {
  const frameArt = asset("rsvp-portuguese-floral-frame");
  const garland = asset("decor-pink-bougainvillea");
  const vase = asset("rsvp-porcelain-lily-vase");
  const right = placement(garland, "rsvp-right");
  const left = placement(garland, "rsvp-left");
  const v = placement(vase);
  // Frame-relative positions.
  const rel = <T extends { x: number; y: number }>(p: T): T => ({ ...p, x: p.x - FRAME.x, y: p.y - FRAME.y });
  const style = { "--frame-src": `url("${frameArt.src}")`, marginLeft: u(FRAME.x), width: u(FRAME.w), marginTop: u(FRAME.y - SECTION_Y) } as CSSProperties;

  return (
    <section data-section="rsvp" className="pt3-rsvp" aria-labelledby="pt3-rsvp-title" data-ambient-scope>
      <div className="pt3-rsvp__frame" style={style} data-reveal-group data-lazy-bg>
        <div className="pt3-rsvp__decor" aria-hidden="true">
          <Art asset={garland} at={rel(right)} className="pt3-garland pt3-garland--b" data-reveal="garland" />
          <Art asset={garland} at={rel(left)} className="pt3-garland pt3-garland--a" data-reveal="garland" style={{ "--pt3-d": "200ms" } as CSSProperties} />
          <div className="pt3-art pt3-rsvp__vase" style={{ right: u(FRAME.x + FRAME.w - (v.x + v.w)), bottom: u(FRAME.y + 960 - (v.y + v.h)), width: u(v.w), height: u(v.h) }} data-reveal="rise">
            <Image src={vase.src} width={vase.width} height={vase.height} alt="" sizes={sizesFor(v.w)} loading="lazy" draggable={false} className="pt3-art__img" />
          </div>
        </div>

        <div className="pt3-rsvp__content">
          <h2 id="pt3-rsvp-title" className="pt3-italic pt3-title pt3-rsvp__title" data-reveal="rise">
            RSVP
          </h2>
          {note && (
            <p className="pt3-italic pt3-rsvp__note" data-reveal="rise" style={{ "--pt3-d": "120ms" } as CSSProperties}>
              {note}
            </p>
          )}
          {deadline && (
            <p className="pt3-italic pt3-rsvp__deadline" data-reveal="rise" style={{ "--pt3-d": "200ms" } as CSSProperties}>
              Kindly respond by {deadline}.
            </p>
          )}
          <div className="pt3-rsvp__form" data-reveal="rise" style={{ "--pt3-d": "300ms" } as CSSProperties}>
            {form ? <RsvpForm slug={form.slug} hostsLine={form.hostsLine} rsvp={form.rsvp} classes={rsvpClasses} /> : <p className="pt3-italic pt3-rsvp__note">Replies will open soon.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
