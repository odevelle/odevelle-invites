import Image from "next/image";
import type { CSSProperties } from "react";
import { asset, placement, type Placement } from "../assets";
import { Art, box, centred, delay, sizesFor, u } from "../layout";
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
/**
 * Breathing room added below each chapter's frame (PSD units), so one chapter doesn't
 * crowd the next or the tile strip. The layout is the PSD's; each chapter just moves down
 * by the room above it. Three of them make 456 = two whole periods of the side columns'
 * tile repeat (228), so the taller columns stay seamless.
 */
const AIR = [152, 152, 152];
/** The top column pieces: rows 306–534 repeat seamlessly (a 228 PSD px tile period). */
const COLUMN = { top: 306, bottom: 74 };

/** The tile columns' inner edges (PSD x), and the space kept from them and from each plate. */
const TILES = { left: 37, right: 672 };
const GAP_TILES = 20;
const GAP_PLATE = 30;
const FRAMES = ["porcelain-blue-floral-oval-frame", "porcelain-antique-gold-plate-frame", "porcelain-pink-rococo-oval-frame"];

/**
 * A chapter's words take the room beside its plate, between the plate and the tile column,
 * centred on the plate's height, always left-aligned (one reading edge, whichever side the
 * plate is on).
 */
function textBox(at: Placement) {
  const plateOnLeft = at.x + at.w / 2 < 360;
  const x = plateOnLeft ? at.x + at.w + GAP_PLATE : TILES.left + GAP_TILES;
  const right = plateOnLeft ? TILES.right - GAP_TILES : at.x - GAP_PLATE;
  return { x, w: right - x, centreY: at.y + at.h / 2 - ORIGIN };
}

export function OurStory({ title, chapters, monogram }: { title: string; chapters: Chapter[]; monogram: string }) {
  const n = Math.min(3, chapters.length);
  const shift = (3 - n) * ROW;
  const extra = AIR.slice(0, n).reduce((a, b) => a + b, 0);
  const height = HEIGHT - shift + extra;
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
  // The upper columns run down to where the lower pieces begin: cut short with fewer
  // chapters, extended by repeating their tile band when the album is taller.
  const topVisible = Math.max(0, bl.at.y - shift + extra - tl.at.y + 4);

  return (
    <section data-section="story" className="pt3-sec pt3-story" aria-labelledby="pt3-story-title" style={{ height: u(height) }} data-ambient-scope>
      <div className="pt3-story__columns" aria-hidden="true">
        {[tl, tr].map((b, i) =>
          topVisible > BORDER_TOP_H ? (
            // Top slice once, the tile band repeated, foot under the lower piece (theme.css).
            <div
              key={i}
              className="pt3-story__column"
              data-lazy-bg
              style={{ ...box(b.at.x, b.at.y - ORIGIN, b.at.w, topVisible), "--src": `url("${b.a.src}")`, "--top": COLUMN.top, "--bottom": COLUMN.bottom } as CSSProperties}
            />
          ) : (
            <div key={i} className="pt3-clip" style={box(b.at.x, b.at.y - ORIGIN, b.at.w, topVisible)}>
              <Art asset={b.a} at={{ ...b.at, x: 0, y: 0 }} />
            </div>
          ),
        )}
        {[bl, br].map((b, i) => (
          <Art key={i} asset={b.a} at={{ ...b.at, y: b.at.y - shift + extra }} origin={ORIGIN} />
        ))}
      </div>

      <div data-reveal-group>
        {(["story-left", "story-right"] as const).map((role, i) => (
          <div key={role} className="pt3-parallax pt3-parallax--garland">
            <Art asset={garland} at={placement(garland, role)} origin={ORIGIN} className={`pt3-garland pt3-garland--${i ? "b" : "a"}`} data-reveal="garland" style={delay(i * 180)} />
          </div>
        ))}
        <h2 id="pt3-story-title" className="pt3-title" style={{ ...centred(360, 106, 420), ...delay(300) }} data-reveal="rise">
          {title}
        </h2>
      </div>

      <ol className="pt3-story__chapters">
        {chapters.slice(0, 3).map((c, i) => {
          const frame = asset(FRAMES[i]);
          const dy = AIR.slice(0, i).reduce((a, b) => a + b, 0);
          const psd = placement(frame);
          const at = { ...psd, y: psd.y + dy, opening: psd.opening && { ...psd.opening, y: psd.opening.y + dy } };
          const t = textBox(at);
          return (
            <li key={i} className="pt3-chapter" data-reveal-group>
              <Art asset={frame} at={at} origin={ORIGIN} className="pt3-porcelain" data-reveal="plate" />
              <Photo opening={at.opening!} chapter={c} monogram={monogram} />
              <div className="pt3-chapter__text" style={box(t.x, t.centreY, t.w)}>
                <h3 className="pt3-chapter__title" data-reveal="rise" style={delay(260)}>
                  {c.title}
                </h3>
                {c.date && (
                  <p className="pt3-label pt3-chapter__date" data-reveal="rise" style={delay(360)}>
                    {c.date}
                  </p>
                )}
                <p className="pt3-body pt3-chapter__body" data-reveal="rise" style={delay(460)}>
                  {c.body}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <Art asset={strip} at={{ ...stripAt, y: stripAt.y - shift + extra }} origin={ORIGIN} className="pt3-strip" />
    </section>
  );
}

function Photo({ opening, chapter, monogram }: { opening: NonNullable<Placement["opening"]>; chapter: Chapter; monogram: string }) {
  const style: CSSProperties = { ...box(opening.x, opening.y - ORIGIN, opening.w, opening.h), ...delay(220) };
  // The photo covers the oval, so it is drawn wider than the oval whenever it is less tall and
  // narrow than it (a 4:5 portrait in a ~2:3 oval): ask for that drawn width, so phones get
  // enough pixels, at a higher quality than the default (faces at small sizes show compression).
  const p = chapter.photo;
  const drawnW = p?.width && p.height ? Math.max(opening.w, (opening.h * p.width) / p.height) : opening.w;
  return (
    <div className="pt3-photo" style={style} data-reveal="photo">
      {chapter.photo ? (
        <Image
          src={chapter.photo.url}
          alt={chapter.photo.alt}
          fill
          sizes={sizesFor(drawnW)}
          quality={90}
          className="pt3-photo__img"
          placeholder={chapter.photo.blurDataUrl ? "blur" : "empty"}
          blurDataURL={chapter.photo.blurDataUrl}
        />
      ) : (
        // Replaceable placeholder: porcelain-white with the couple's monogram, until photos are added.
        <span className="pt3-photo__placeholder" aria-hidden="true">
          <span className="pt3-script">{monogram}</span>
        </span>
      )}
    </div>
  );
}
