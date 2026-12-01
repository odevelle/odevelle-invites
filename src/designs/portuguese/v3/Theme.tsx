import type { CSSProperties } from "react";
import type { ThemeProps } from "../../theme";
import { appearanceVars } from "../../shared/appearance";
import { portugueseV3 } from "./definition";
import { Experience } from "./Experience";
import { countdownSerif, didone, fontFamilies } from "./fonts";
import { Hero } from "./hero/Hero";
import { ceremonies, chapters, countdown, dayMonthYear, fullNames, longCalendarDate, monogram, plateDate, transport, weddingDay } from "./model";
import { Ceremonies } from "./sections/Ceremonies";
import { Countdown } from "./sections/Countdown";
import { Finale } from "./sections/Finale";
import { OurStory } from "./sections/OurStory";
import { PorcelainDate } from "./sections/PorcelainDate";
import { Rsvp } from "./sections/Rsvp";
import { Transport } from "./sections/Transport";
import "./theme.css";

/*
 * Portuguese v3 (released): the Portuguese Heritage design. One continuous portrait page
 * in the PSD's order: the window film and hero, the date on porcelain, the countdown,
 * our story, the ceremonies staircase, transport, RSVP and the closing balcony.
 *
 * Everything couple-specific comes from the invitation record (names, parents, verse,
 * story, events, transport, RSVP note and deadline, closing words); the theme only
 * decides how it looks. Server-rendered; the client islands are the film, the countdown
 * clock, the RSVP form and the reveal shell.
 */

export default function PortugueseHeritageTheme({ invitation, options, appearance, features }: ThemeProps) {
  const o = portugueseV3.optionsSchema.parse(options);
  const { content } = invitation;
  const day = weddingDay(invitation);
  const plates = plateDate(invitation, day);
  const names = fullNames(invitation);
  const initials = monogram(invitation);
  const clock = features.countdown ? countdown(invitation) : undefined;
  const events = features.schedule ? ceremonies(invitation) : [];
  const story = features.story ? chapters(invitation, features.gallery ? (invitation.media.hero ? [invitation.media.hero, ...invitation.media.gallery] : invitation.media.gallery) : []) : [];
  const legs = transport(invitation, features.maps);
  const vars = {
    ...appearanceVars(appearance, fontFamilies),
    "--pt3-countdown-font": countdownSerif.style.fontFamily,
  } as CSSProperties;

  return (
    <div className={`pt3-root ${didone.className}`} style={vars}>
      <Experience>
        <main className="pt3">
          <Hero
            film={o.intro === "video"}
            scripture={content.scripture}
            names={names}
            parents={content.hosts.map((h) => h.parents)}
            invitationLine={content.invitationLine ?? content.eyebrow}
            dateLine={day ? longCalendarDate(invitation, day) : undefined}
            locationLine={content.locationLine}
          />
          {plates && day && <PorcelainDate {...plates} iso={day} />}
          {clock && <Countdown target={clock.target} dayEnds={clock.dayEnds} />}
          {story.length > 0 && <OurStory title={content.story?.title ?? "Our Story"} chapters={story} monogram={initials} />}
          {events.length > 0 && <Ceremonies items={events} subtitle={invitation.occasion === "wedding" ? "Let the Goan traditions begin!" : undefined} />}
          {legs.length > 0 && <Transport legs={legs} />}
          {features.rsvp && (
            <Rsvp
              note={content.rsvpNote}
              deadline={content.rsvpDeadline ? dayMonthYear(invitation.locale, content.rsvpDeadline) : undefined}
              form={invitation.rsvp && { slug: invitation.slug, hostsLine: invitation.hostsLine, rsvp: invitation.rsvp }}
            />
          )}
          <Finale
            monogram={initials}
            dateLine={day ? dayMonthYear(invitation.locale, day) : undefined}
            coupleLine={invitation.hostsLine}
            closing={content.closingMessage}
            fullNames={names.join(" & ")}
          />
        </main>
      </Experience>
    </div>
  );
}
