import Image from "next/image";
import { Fragment } from "react";
import { heroMedia } from "../assets";
import { centred, box, delay, TABLET_PORTRAIT, u } from "../layout";
import { HeroFilm } from "./HeroFilm";

/*
 * Section 02, the hero (PSD artboard 1, 720 × 1280), with section 01's film behind it.
 *
 * Layers, bottom to top: the settled scene as a still (always: the no-JS, reduced-motion
 * and data-saver hero, and what shows under the film), the film (HeroFilm), the words
 * (live text, placed where the PSD sets them: the verse in the sky, the names inside the
 * birds' tile frame, the parents beneath, the invitation between the palms).
 *
 * An inline script picks the state before first paint, so the words never flash in and
 * out while the film loads: "intro" (the closed shutters, waiting for a tap) if motion is
 * welcome, else "still".
 */

export type HeroProps = {
  film: boolean;
  scripture?: { text: string; reference: string };
  /** Full names, in the order written on the invitation. */
  names: string[];
  /** Parents' lines under each name (PSD: left column under the first name). */
  parents: (readonly string[] | undefined)[];
  invitationLine?: string;
  dateLine?: string;
  locationLine?: string;
};

// While waiting for the tap the page is locked at the top (theme.css), so a reload never restores
// mid-page, and the closed window fills the screen, centred: --pt3-cover scales a hero shorter
// than the screen up to its height; --pt3-lift raises a taller one (upright tablets) so the
// window sits mid-screen. The column is the full width on phones and upright tablets, else
// theme.css's portrait card. HeroFilm keeps both current.
const PICK_STATE = `(function(s){var w=!matchMedia("(prefers-reduced-motion: reduce)").matches;s.dataset.film=w?"intro":"still";if(!w)return;if("scrollRestoration"in history){history.scrollRestoration="manual";scrollTo(0,0)}var vw=document.documentElement.clientWidth,vh=innerHeight,c=innerWidth<768||matchMedia(${JSON.stringify(TABLET_PORTRAIT)}).matches?vw:Math.min(vw,Math.max(440,Math.min(vh*0.5625,720))),h=c*16/9;s.style.setProperty("--pt3-cover",String(Math.max(1,vh/h)));s.style.setProperty("--pt3-lift",Math.min(0,(vh-h)/2)+"px")})(document.currentScript.parentElement)`;

export function Hero({ film, scripture, names, parents, invitationLine, dateLine, locationLine }: HeroProps) {
  const [verse, ...rest] = scripture ? splitVerse(scripture.text) : [];
  return (
    <section data-section="hero" className="pt3-hero" aria-labelledby="pt3-names" suppressHydrationWarning>
      {film && <script dangerouslySetInnerHTML={{ __html: PICK_STATE }} />}
      <div className="pt3-hero__stage" style={{ height: u(1280) }}>
        <Image
          src={heroMedia.stillPoster.src}
          width={heroMedia.stillPoster.width}
          height={heroMedia.stillPoster.height}
          alt=""
          loading="eager"
          preload={!film}
          fetchPriority={film ? "auto" : "high"}
          sizes={`${TABLET_PORTRAIT} 100vw, (min-width: 768px) 720px, 100vw`}
          className="pt3-hero__still"
        />
        {film && (
          // The film's first frame (closed shutters): what guests see first, so it is the LCP image.
          <Image
            src={heroMedia.introPoster.src}
            width={heroMedia.introPoster.width}
            height={heroMedia.introPoster.height}
            alt=""
            preload
            fetchPriority="high"
            sizes={`${TABLET_PORTRAIT} 100vw, (min-width: 768px) 720px, 130vw`}
            className="pt3-hero__still pt3-film__poster"
          />
        )}
        {film && <HeroFilm introSrc={heroMedia.introVideo} loopSrc={heroMedia.loopVideo} />}

        <div className="pt3-hero__words">
          {scripture && (
            <figure className="pt3-hero__verse" style={centred(360, 50, 340)} data-cue="quote">
              <blockquote className="pt3-script pt3-hero__quote">
                <p>
                  “{verse}
                  {rest.length > 0 && (
                    <>
                      <br />
                      {rest.join(" ")}
                    </>
                  )}
                  ”
                </p>
              </blockquote>
              <figcaption className="pt3-hero__ref">{scripture.reference}</figcaption>
            </figure>
          )}

          <h1 id="pt3-names" className="pt3-script pt3-hero__names" style={centred(360, names.length > 1 ? 342 : 370, 540)} data-cue="names">
            {names.map((n, i) => (
              <Fragment key={i}>
                {i > 0 && (
                  <>
                    {" "}
                    <br />
                    <span className="pt3-amp">&amp;</span>{" "}
                  </>
                )}
                {n}
              </Fragment>
            ))}
          </h1>

          {parents.slice(0, 2).map(
            (lines, i) =>
              lines && (
                <p key={i} className={`pt3-hero__parents pt3-hero__parents--${i ? "right" : "left"}`} style={box(i ? 384 : 66, 526, 270)} data-cue="rest">
                  {lines.map((l, k) => (
                    <Fragment key={k}>
                      {k > 0 && <br />}
                      {l}
                    </Fragment>
                  ))}
                </p>
              ),
          )}

          <div className="pt3-hero__invite" style={{ ...centred(360, 592, 360), ...delay(150) }} data-cue="rest">
            {invitationLine && <p className="pt3-hero__line">{invitationLine}</p>}
            {dateLine && <p className="pt3-hero__date">{dateLine}</p>}
            {locationLine && <p className="pt3-hero__place">{locationLine}</p>}
          </div>
        </div>

        {film && (
          // Tap to open, as Royal Luxury's seal: a ring breathes over the shutters' seam, with a hint
          // beneath it; the whole window is the button. HeroFilm buffers on intent and plays on tap.
          <button type="button" className="pt3-open" data-film-open aria-label={`Open the invitation from ${names.join(" and ")}`}>
            <span className="pt3-open__halo" aria-hidden="true" style={box(240, 410, 240, 240)}>
              <span className="pt3-open__glint" />
            </span>
            <span className="pt3-open__hint" aria-hidden="true" style={centred(360, 676, 460)}>
              <span className="pt3-open__pill">
                {/* A tap: a point with a widening ripple. */}
                <svg className="pt3-open__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                  <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
                  <circle className="pt3-open__ripple" cx="12" cy="12" r="6.5" />
                  <path d="M5.2 7.5a8.5 8.5 0 0 1 2.3-2.3M18.8 7.5a8.5 8.5 0 0 0-2.3-2.3M5.2 16.5a8.5 8.5 0 0 0 2.3 2.3M18.8 16.5a8.5 8.5 0 0 1-2.3 2.3" opacity="0.6" />
                </svg>
                <span>Tap to open</span>
              </span>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}

/** "Serve one another humbly in love." → ["Serve one another", "humbly in love."]: two balanced lines, as in the PSD. */
function splitVerse(text: string): string[] {
  const words = text.trim().replace(/^[“"]|[”"]$/g, "").split(/\s+/);
  if (words.length < 4) return [words.join(" ")];
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}
