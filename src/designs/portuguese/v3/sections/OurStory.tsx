import Image from "next/image";
import type { CSSProperties } from "react";
import { asset, placement, type Placement } from "../assets";
import { Art, box, centred, delay, u } from "../layout";
import type { Chapter } from "../model";

/*
 * Section 05, Our Story (artboard 5, y 775–2413): a family album in porcelain. Bougainvillea
 * garlands hang over azulejo side columns; each chapter's photograph sits in a porcelain
 * frame's opening (blue floral oval, antique gold round, pink rococo oval), alternating
 * sides with the words, as in the PSD. Up to three chapters; with fewer, the album is
 * shorter and the columns are trimmed to fit.
 *
 * Motion: the garlands sway on their own slow breeze (and drift a little with the scroll),
 * frames are set down in turn, photographs settle from a slight zoom.
 */

const ORIGIN = 775;
const HEIGHT = 1638;
/** Vertical space one chapter takes (PSD: frame tops 1045 → 1486 → 1858). */
const ROW = 412;
const BORDER_TOP_H = 608;

type Slot = { frame: string; textX: number; textY: number; textW: number; align: "left" | "right" };
const SLOTS: Slot[] = [
  { frame: "porcelain-blue-floral-oval-frame", textX: 398, textY: 330, textW: 250, align: "left" },
  { frame: "porcelain-antique-gold-plate-frame", textX: 40, textY: 756, textW: 234, align: "right" },
  { frame: "porcelain-pink-rococo-oval-frame", textX: 388, textY: 1118, textW: 248, align: "left" },
];

export function OurStory({ title, chapters, monogram }: { title: string; chapters: Chapter[]; monogram: string }) {
  const n = Math.min(3, chapters.length);
  const shift = (3 - n) * ROW;
  const height = HEIGHT - shift;
  const garland = asset("decor-pink-bougainvillea");
  const strip = asset("decor-azulejo-tile-strip");
  const stripAt = placement(strip, "after-story");
  const border = (id: string) => {
    const a = asset(id);
    return { a, at: placement(a) };
  };
  const tl = border("story-azulejo-border-top-left");
  const tr = border("story-azulejo-border-top-right");
  const bl = border("story-azulejo-border-bottom-left");
  const br = border("story-azulejo-border-bottom-right");
  // With fewer chapters the upper columns are cut short where the lower ones begin.
  const topVisible = Math.max(0, Math.min(BORDER_TOP_H, bl.at.y - shift - tl.at.y + 4));

  return (
    <section data-section="story" className="pt3-sec pt3-story" aria-labelledby="pt3-story-title" style={{ height: u(height) }} data-ambient-scope>
      <div className="pt3-story__columns" aria-hidden="true">
        {[tl, tr].map((b, i) => (
          <div key={i} className="pt3-clip" style={box(b.at.x, b.at.y - ORIGIN, b.at.w, topVisible)}>
            <Art asset={b.a} at={{ ...b.at, x: 0, y: 0 }} />
          </div>
        ))}
        {[bl, br].map((b, i) => (
          <Art key={i} asset={b.a} at={{ ...b.at, y: b.at.y - shift }} origin={ORIGIN} />
        ))}
      </div>

      <div data-reveal-group>
        {(["story-left", "story-right"] as const).map((role, i) => (
          <div key={role} className="pt3-parallax pt3-parallax--garland">
            <Art asset={garland} at={placement(garland, role)} origin={ORIGIN} className={`pt3-garland pt3-garland--${i ? "b" : "a"}`} data-reveal="garland" style={delay(i * 180)} />
          </div>
        ))}
        <h2 id="pt3-story-title" className="pt3-italic pt3-title" style={{ ...centred(360, 106, 420), ...delay(300) }} data-reveal="rise">
          {title}
        </h2>
      </div>

      <ol className="pt3-story__chapters">
        {chapters.slice(0, 3).map((c, i) => {
          const slot = SLOTS[i];
          const frame = asset(slot.frame);
          const at = placement(frame);
          return (
            <li key={i} className="pt3-chapter" data-reveal-group>
              <Art asset={frame} at={at} origin={ORIGIN} className="pt3-porcelain" data-reveal="plate" />
              <Photo opening={at.opening!} chapter={c} monogram={monogram} />
              <div className={`pt3-chapter__text pt3-chapter__text--${slot.align}`} style={box(slot.textX, slot.textY, slot.textW)}>
                <h3 className="pt3-italic pt3-chapter__title" data-reveal="rise" style={delay(260)}>
                  {c.title}
                </h3>
                {c.date && (
                  <p className="pt3-plain pt3-chapter__date" data-reveal="rise" style={delay(360)}>
                    {c.date}
                  </p>
                )}
                <p className="pt3-italic pt3-chapter__body" data-reveal="rise" style={delay(460)}>
                  {c.body}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <Art asset={strip} at={{ ...stripAt, y: stripAt.y - shift }} origin={ORIGIN} className="pt3-strip" />
    </section>
  );
}

function Photo({ opening, chapter, monogram }: { opening: NonNullable<Placement["opening"]>; chapter: Chapter; monogram: string }) {
  const style: CSSProperties = { ...box(opening.x, opening.y - ORIGIN, opening.w, opening.h), ...delay(220) };
  return (
    <div className="pt3-photo" style={style} data-reveal="photo">
      {chapter.photo ? (
        <Image
          src={chapter.photo.url}
          alt={chapter.photo.alt}
          fill
          sizes={`(min-width: 768px) ${opening.w}px, ${(opening.w / 7.2).toFixed(1)}vw`}
          className="pt3-photo__img"
          placeholder={chapter.photo.blurDataUrl ? "blur" : "empty"}
          blurDataURL={chapter.photo.blurDataUrl}
        />
      ) : (
        // Replaceable placeholder: porcelain-white with the couple's monogram, until photos are added.
        <span className="pt3-photo__placeholder" aria-hidden="true">
          <span className="pt3-italic">{monogram}</span>
        </span>
      )}
    </div>
  );
}
