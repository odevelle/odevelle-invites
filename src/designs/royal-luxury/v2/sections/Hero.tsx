import type { CSSProperties } from "react";
import type { InvitationView } from "@/invitation/view";
import type { Artwork } from "../assets";
import { HeroLace } from "../hero/HeroLace";
import { dottedDate, heroVenue } from "../model";
import { Amp, Art, box, centred, delay, u } from "../psd";

/*
 * Hero (artboard 03, y 0–1290): lace-edged paper with the names, opened like
 * a piece of bespoke stationery.
 *
 * Layers, bottom to top: burgundy ground → ivory paper (scripts/design-assets/
 * hero-lace.mjs lifts the lace off the designer's composite) with a slow
 * champagne light → the two lace bands, stitched in along their own curves
 * (HeroLace) → a few drifting motes → the lettering. On wide screens paper
 * and lace continue as their mirror image on both sides.
 *
 * Opening (ms after the hero is revealed): paper 0, top lace 250–2850,
 * bottom lace 700–3300, then the lettering from 900 in reading order.
 */

const HEIGHT = 1290;
const NAME_SIZE = 92;
/** At 92u, ~7 characters of Pinyon Script fill each name's half of the card; longer names scale down. */
const nameSize = (name: string): CSSProperties => ({ fontSize: u(NAME_SIZE * Math.max(0.58, Math.min(1, 7 / [...name].length))) });

/** Champagne motes: x, y (PSD units), size, drift length (s), start offset (s). */
const MOTES: readonly [number, number, number, number, number][] = [
  [118, 486, 5, 19, 0],
  [604, 452, 4, 23, 6],
  [662, 640, 6, 21, 11],
  [74, 712, 4, 25, 3],
  [566, 930, 5, 20, 8],
  [210, 866, 3, 24, 14],
  [452, 1016, 4, 22, 2],
  [330, 404, 3, 26, 17],
];

export function Hero({ invitation, art }: { invitation: InvitationView; art: Artwork }) {
  const { content } = invitation;
  const [first, second] = content.hosts;
  const pair = content.hosts.length === 2;
  const date = dottedDate(invitation);
  const venue = heroVenue(invitation);

  return (
    <section data-section="hero" className="rl2-section rl2-hero" aria-label="Invitation">
      <div className="rl2-col" style={{ height: u(HEIGHT) }}>
        <div className="rl2-fill" data-reveal="plate">
          <Art asset={art.hero.paper} y={0} eager />
          <Art asset={art.hero.paper} x={-720} y={0} eager className="rl2-mirror" />
          <Art asset={art.hero.paper} x={720} y={0} eager className="rl2-mirror" />
          <span className="rl2-hero__light" aria-hidden="true" />
        </div>

        <div className="rl2-fill" data-reveal-group>
          <HeroLace name="top" band={art.hero.lace.top} delay={250} duration={2600} />
          <HeroLace name="bottom" band={art.hero.lace.bottom} delay={700} duration={2600} />

          <div className="rl2-hero__motes" aria-hidden="true">
            {MOTES.map(([x, y, s, d, at]) => (
              <span key={`${x}-${y}`} style={{ ...box(x, y, s, s), "--rl2-mote-d": `${d}s`, "--rl2-mote-at": `${-at}s` } as CSSProperties} />
            ))}
          </div>

          <p className="rl2-serif rl2-ink rl2-hero__invite" data-reveal="rise" style={{ ...centred(360, 431, 560), ...delay(900) }}>
            {content.eyebrow ?? (
              <>
                You are invited to celebrate the
                <br />
                wedding of
              </>
            )}
          </p>

          {pair ? (
            <h1 className="rl2-hero__names">
              <span className="rl2-script rl2-ink rl2-hero__name" data-reveal="write" style={{ ...centred(181, 527, 340), ...nameSize(first.displayName), ...delay(1300) }}>
                {first.displayName}
              </span>{" "}
              <Amp className="rl2-ink rl2-hero__amp" data-reveal="fade" style={{ ...box(327, 572, 66, 62), ...delay(1850) }} />{" "}
              <span className="rl2-script rl2-ink rl2-hero__name" data-reveal="write" style={{ ...centred(539, 527, 340), ...nameSize(second.displayName), ...delay(2000) }}>
                {second.displayName}
              </span>
            </h1>
          ) : (
            <h1 className="rl2-script rl2-ink rl2-hero__name" data-reveal="write" style={{ ...centred(360, 532, 700), fontSize: u(content.hosts.length > 2 ? 56 : NAME_SIZE), ...delay(1300) }}>
              {invitation.hostsLine}
            </h1>
          )}

          {pair &&
            [first, second].map(
              (host, i) =>
                host.parents && (
                  <p key={i} className="rl2-serif rl2-ink rl2-hero__parents" data-reveal="rise" style={{ ...centred(i === 0 ? 177 : 529, 650, 320), ...delay(2550 + i * 120) }}>
                    {host.parents.map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </p>
                ),
            )}

          {content.invitationLine && (
            <p className="rl2-serif rl2-ink rl2-hero__line" data-reveal="rise" style={{ ...centred(360, 722, 600), ...delay(2750) }}>
              {content.invitationLine}
            </p>
          )}

          {date && (
            <p className="rl2-serif rl2-ink rl2-hero__date" data-reveal="settle" style={{ ...centred(360, 776, 560), ...delay(2900) }}>
              <time dateTime={invitation.events[0]?.startsAt ?? undefined}>{date}</time>
            </p>
          )}

          {venue && (
            <>
              <span className="rl2-hero__rule" data-reveal="draw-x" aria-hidden="true" style={{ ...centred(360, 866, 168), ...delay(3150) }} />
              <p className="rl2-serif rl2-ink rl2-caps rl2-hero__venue" data-reveal="rise" style={{ ...centred(360, 884, 560), ...delay(3300) }}>
                {venue}
              </p>
            </>
          )}

          <span className="rl2-hero__cue" data-reveal="fade" aria-hidden="true" style={{ ...centred(360, 986, 160), ...delay(3900) }}>
            <span className="rl2-hero__cue-label">Scroll</span>
            <span className="rl2-hero__cue-line" />
          </span>
        </div>
      </div>
    </section>
  );
}
