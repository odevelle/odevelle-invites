import type { PublishedInvitation } from "../parse";
import { RSVP_MAX_GUESTS } from "./limits";

/*
 * What an invitation's RSVP form asks, derived from the record alone (pure).
 * The page renders the form from these rules and the server validates every
 * submission against the same rules, recomputed from the database record, so
 * the two can't disagree and nothing the browser sends can widen them.
 */

export type RsvpRules = {
  /**
   * When replies close (ISO instant): the start of the last RSVP event, or the
   * end of the main day. Undefined: never. A time, not a flag, so pages stay
   * cacheable: the form compares it with the visitor's clock and the server
   * re-checks on every submission (isRsvpOpen).
   */
  closesAt?: string;
  /** Guests per reply, including the person replying: always RSVP_MAX_GUESTS. */
  maxPartySize: number;
  /** The couple's meal options. Empty: the form doesn't ask. */
  mealOptions: string[];
};

/** Undefined when the invitation doesn't take replies at all (feature off). */
export function rsvpRules(invitation: PublishedInvitation): RsvpRules | undefined {
  if (!invitation.features.rsvp) return undefined;

  const rsvpEvents = invitation.events.filter((e) => e.rsvpEnabled);
  let closes = closesAt(invitation, rsvpEvents.length ? rsvpEvents : invitation.events);
  // The couple's own deadline (end of that day, their time zone), if it comes first.
  const deadline = invitation.content.rsvpDeadline;
  if (deadline) closes = Math.min(closes, endOfDayIn(deadline, invitation.timeZone));
  return {
    closesAt: Number.isFinite(closes) ? new Date(closes).toISOString() : undefined,
    maxPartySize: RSVP_MAX_GUESTS,
    mealOptions: invitation.rsvpSettings?.mealOptions ?? [],
  };
}

export const isRsvpOpen = (rules: Pick<RsvpRules, "closesAt">, now: Date): boolean =>
  !rules.closesAt || now.getTime() < Date.parse(rules.closesAt);

/** The instant a calendar day ends (next midnight) in an IANA time zone. */
export function endOfDayIn(isoDate: string, timeZone: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const midnightUtc = Date.UTC(y, m - 1, d + 1);
  // Offset of the zone at that moment (twice, in case the guess crosses a DST change).
  let t = midnightUtc - zoneOffset(midnightUtc, timeZone);
  t = midnightUtc - zoneOffset(t, timeZone);
  return t;
}

function zoneOffset(at: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(at))
      .map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(at / 1000) * 1000;
}

function closesAt(invitation: PublishedInvitation, events: { startsAt: string }[]): number {
  if (events.length) return Math.max(...events.map((e) => Date.parse(e.startsAt)));
  // No events: the end of the main day (UTC is close enough for a cut-off). No date: always open.
  if (invitation.primaryDate) return Date.parse(`${invitation.primaryDate}T00:00:00Z`) + 24 * 60 * 60 * 1000;
  return Number.POSITIVE_INFINITY;
}
