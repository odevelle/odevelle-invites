import { z } from "zod";
import { httpsUrl, isoDate, isoDateTime, richText, text, uuid } from "./primitives";

/*
 * Invitation copy (`invitations.content`). Design-neutral: every design reads
 * the same fields and decides how to present them. Design-specific choices
 * live in `design_options`, not here.
 *
 * Strict objects: unknown keys are rejected, so schema drift surfaces as a
 * validation error instead of silently-ignored data.
 */

const host = z.strictObject({
  /** How the name appears on the invitation, e.g. "Charlotte". */
  displayName: text(80),
  /** Optional full name for formal lines and RSVP emails. */
  fullName: text(160).optional(),
  /**
   * Parents' names, shown under the host's name by designs that feature them
   * (e.g. Royal Luxury). One line each: ["Mr Joseph D'Souza", "Mrs Clara D'Souza"],
   * or a single line: ["Mr & Mrs D'Souza"].
   */
  parents: z.array(text(120)).min(1).max(2).optional(),
});

const scripture = z.strictObject({
  text: text(400),
  reference: text(80),
});

/** One milestone of the couple's story, e.g. "First Meet", 16 August 2021. */
const storyChapter = z.strictObject({
  title: text(80),
  /** When it happened (a calendar date, shown as written). */
  date: isoDate.optional(),
  body: text(700),
});

/**
 * The story: free text (`body`), and/or dated chapters for designs that lay the
 * story out as milestones (Portuguese v3: one porcelain frame per chapter, photos
 * from the gallery in order). At least one of the two.
 */
const story = z
  .strictObject({
    title: text(120).optional(),
    body: richText.optional(),
    chapters: z.array(storyChapter).min(1).max(6).optional(),
  })
  .refine((s) => s.body || s.chapters, { message: "A story needs a body or chapters", path: ["body"] });

/** A guest coach or shuttle, e.g. the groom's side bus to the church. */
const transportLeg = z.strictObject({
  /** "Groom's Side", "Bride's Side", "Hotel shuttle". */
  title: text(80),
  /** Whose guests it carries, e.g. "Ryan Fernandes". */
  forName: text(120).optional(),
  /** Pick-up point, e.g. "Near St. Anthony Chapel". */
  pickup: text(160),
  /** Area or address of the pick-up point, e.g. "Aquem, Goa". */
  address: text(300).optional(),
  departsAt: isoDateTime,
  /** A checked Google Maps link; designs show directions only when it is given. */
  mapUrl: httpsUrl.optional(),
  note: text(300).optional(),
});

/** Exclusive only (enforced by entitlements): bespoke sections with free headings. */
const customSection = z.strictObject({
  key: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(40),
  title: text(120),
  body: richText,
});

export const invitationContent = z.strictObject({
  /** Couple, celebrant(s) or hosting family. 1 for a birthday, 2 for most weddings. */
  hosts: z.array(host).min(1).max(4),
  /** Short line above the names, e.g. "Together with their families". */
  eyebrow: text(120).optional(),
  /** Line under the names, e.g. "request the honour of your presence". */
  invitationLine: text(200).optional(),
  /** Where, in a few words, shown with the main date by designs that give a place: "Goa, India". */
  locationLine: text(120).optional(),
  intro: richText.optional(),
  story: story.optional(),
  /** Used by designs that feature a verse (e.g. Portuguese). */
  scripture: scripture.optional(),
  closingMessage: text(500).optional(),
  /** Shown beside the RSVP form, e.g. "Kindly reply by 1 May". */
  rsvpNote: text(300).optional(),
  /**
   * Last day to reply (inclusive, in the invitation's time zone). Replies close at the end
   * of that day, or earlier if the events would close them first (see rsvp/rules.ts).
   */
  rsvpDeadline: isoDate.optional(),
  /**
   * Replaces an event's displayed time, by event id: "Following the Roce ceremony",
   * "6:30 PM onwards". The event still needs a real start time (ordering, calendars).
   */
  eventTimeLabels: z.record(uuid, text(80)).optional(),
  /** Guest transport (coaches, shuttles), in the order shown. */
  transport: z.array(transportLeg).min(1).max(6).optional(),
  customSections: z.array(customSection).max(8).optional(),
});

export type InvitationContent = z.infer<typeof invitationContent>;
