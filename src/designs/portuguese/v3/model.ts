import type { RichText } from "@/invitation/schema/primitives";
import type { EventKind } from "@/invitation/schema/events";
import type { InvitationView, MediaView } from "@/invitation/view";

/*
 * What Portuguese v3 shows, derived from the shared invitation contract. Pure functions:
 * no React, easy to test. Wording follows the brief: "Sunday, 14 February 2027", "3:30 PM".
 */

/* ---------------------------------------------------------------- dates */

const partsOf = (fmt: Intl.DateTimeFormat, d: Date) => Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));

/** "Sunday, 14 February 2027" for an instant, in the invitation's time zone. */
export function longDate(inv: Pick<InvitationView, "locale" | "timeZone">, iso: string): string {
  const p = partsOf(new Intl.DateTimeFormat(inv.locale, { timeZone: inv.timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" }), new Date(iso));
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

/** "Sunday, 14 February 2027" for a calendar date (shown as written). */
export const longCalendarDate = (inv: Pick<InvitationView, "locale">, isoDate: string) => longDate({ locale: inv.locale, timeZone: "UTC" }, `${isoDate}T12:00:00Z`);

/** "16 August 2021" for a calendar date. */
export function dayMonthYear(locale: string, isoDate: string): string {
  const p = partsOf(new Intl.DateTimeFormat(locale, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }), new Date(`${isoDate}T12:00:00Z`));
  return `${p.day} ${p.month} ${p.year}`;
}

/** "3:30 PM" in the invitation's time zone. */
export function clockTime(inv: Pick<InvitationView, "timeZone">, iso: string): string {
  const p = partsOf(new Intl.DateTimeFormat("en-US", { timeZone: inv.timeZone, hour: "numeric", minute: "2-digit", hour12: true }), new Date(iso));
  return `${p.hour}:${p.minute} ${String(p.dayPeriod).toUpperCase()}`;
}

/** The calendar date of an instant in a time zone ("2027-02-14"). */
export function calendarDateIn(timeZone: string, iso: string): string {
  const p = partsOf(new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }), new Date(iso));
  return `${p.year}-${p.month}-${p.day}`;
}

/** The instant a calendar day ends (next midnight) in a time zone. */
export function endOfDay(isoDate: string, timeZone: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const midnight = Date.UTC(y, m - 1, d + 1);
  const offset = (at: number) => {
    const p = partsOf(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }), new Date(at));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at / 1000) * 1000;
  };
  let t = midnight - offset(midnight);
  t = midnight - offset(t);
  return new Date(t).toISOString();
}

/* ----------------------------------------------------------- the wedding */

const CEREMONY_KINDS: readonly EventKind[] = ["ceremony", "civil-ceremony"];

/** The main ceremony (the nuptials), else the first event. */
export const mainEvent = (inv: InvitationView) => inv.events.find((e) => CEREMONY_KINDS.includes(e.kind)) ?? inv.events[0];

/** The day: the primary date, else the main event's date in the invitation's zone. */
export function weddingDay(inv: InvitationView): string | undefined {
  const main = mainEvent(inv);
  return inv.date?.iso ?? (main ? calendarDateIn(inv.timeZone, main.startsAt) : undefined);
}

/** The three plates: "14", "FEBRUARY", "2027". */
export function plateDate(inv: InvitationView, day: string | undefined) {
  if (!day) return undefined;
  const d = new Date(`${day}T12:00:00Z`);
  const month = new Intl.DateTimeFormat(inv.locale, { timeZone: "UTC", month: "long" }).format(d).toUpperCase();
  return { day: String(d.getUTCDate()), month, year: String(d.getUTCFullYear()) };
}

/** Countdown: to the main ceremony; "today" until that day ends in the invitation's zone. */
export function countdown(inv: InvitationView) {
  const main = mainEvent(inv);
  const target = main?.startsAt ?? inv.countdownTarget;
  if (!target) return undefined;
  return { target, dayEnds: endOfDay(calendarDateIn(inv.timeZone, target), inv.timeZone) };
}

/** "Natasha Dsouza", "Ryan Fernandes": full names where given. */
export const fullNames = (inv: InvitationView) => inv.content.hosts.map((h) => h.fullName ?? h.displayName);

/** "N & R". */
export const monogram = (inv: InvitationView) =>
  inv.content.hosts
    .slice(0, 2)
    .map((h) => [...h.displayName.trim()][0]?.toUpperCase() ?? "")
    .join(" & ");

/* --------------------------------------------------------------- story */

export type Chapter = { title: string; date?: string; body: string; photo?: MediaView };

const plain = (blocks: RichText) => blocks.map((p) => p.children.map((r) => r.text).join("")).join("\n\n");

/** Up to three chapters (the PSD's three porcelain frames); photos from the gallery, in order. */
export function chapters(inv: InvitationView, photos: MediaView[]): Chapter[] {
  const story = inv.content.story;
  if (!story) return [];
  const list = story.chapters ?? (story.body ? [{ title: story.title ?? "Our Story", body: plain(story.body) }] : []);
  return list.slice(0, 3).map((c, i) => ({
    title: c.title,
    date: "date" in c && c.date ? dayMonthYear(inv.locale, c.date) : undefined,
    body: c.body,
    photo: photos[i],
  }));
}

/* ----------------------------------------------------------- ceremonies */

/** The six doorways of the PSD's staircase, in its order. */
export const DOORS = ["doce", "roce", "jevon", "nuptials", "reception", "portonem"] as const;
export type DoorKey = (typeof DOORS)[number];

const PREFERRED_DOOR: Partial<Record<EventKind, DoorKey>> = {
  roce: "roce",
  ceremony: "nuptials",
  "civil-ceremony": "nuptials",
  reception: "reception",
};

export type Ceremony = {
  id: string;
  title: string;
  dateLabel: string;
  timeLabel: string;
  description?: string;
  venue: string[];
  mapHref?: string;
  door: DoorKey;
};

/**
 * Every event, in order, each at a doorway: Roce, the church and the reception go to
 * their own doors; the others take the remaining doors in the PSD's order (Doce's
 * wooden door, Jevon's green door, Portonem's curtains). Past six, doors repeat.
 */
export function ceremonies(inv: InvitationView): Ceremony[] {
  const taken = new Set<DoorKey>();
  const wanted = inv.events.map((e) => {
    const d = PREFERRED_DOOR[e.kind];
    if (d && !taken.has(d)) {
      taken.add(d);
      return d;
    }
    return undefined;
  });
  const free = DOORS.filter((d) => !taken.has(d));
  let next = 0;
  return inv.events.map((e, i) => ({
    id: e.id,
    title: e.title,
    dateLabel: longDate(inv, e.startsAt),
    timeLabel: e.timeLabelIsCustom ? e.timeLabel : clockTime(inv, e.startsAt),
    description: e.notes,
    venue: [e.venueName, e.address].filter((s): s is string => !!s),
    mapHref: e.mapHref,
    door: wanted[i] ?? free[next++ % Math.max(1, free.length)] ?? DOORS[i % DOORS.length],
  }));
}

/* ------------------------------------------------------------- transport */

export type TransportLeg = { title: string; forName?: string; lines: string[]; departure: { date: string; time: string }; mapHref?: string; note?: string };

export function transport(inv: InvitationView, maps: boolean): TransportLeg[] {
  return (inv.content.transport ?? []).map((t) => ({
    title: t.title,
    forName: t.forName,
    lines: [t.pickup, t.address].filter((s): s is string => !!s),
    departure: { date: dayMonthYear(inv.locale, calendarDateIn(inv.timeZone, t.departsAt)), time: clockTime(inv, t.departsAt) },
    mapHref: maps ? t.mapUrl : undefined,
    note: t.note,
  }));
}
