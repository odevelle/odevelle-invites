import { expect, test } from "@playwright/test";
import manifest from "@/designs/portuguese/v3/asset-manifest.json";
import { ceremonies, chapters, clockTime, countdown, endOfDay, fullNames, longCalendarDate, monogram, plateDate, transport, weddingDay } from "@/designs/portuguese/v3/model";
import { fixtureSource } from "@/invitation/fixtures";
import { parsePublishedInvitation } from "@/invitation/parse";
import { endOfDayIn, rsvpRules } from "@/invitation/rsvp/rules";
import { invitationContent } from "@/invitation/schema/content";
import { buildInvitationView } from "@/invitation/view";

/* Portuguese v3 (Portuguese Heritage) with the brief's demonstration couple: what the theme derives. */

async function natasha() {
  const raw = await fixtureSource.getPublishedRecord("natasha-ryan");
  const parsed = parsePublishedInvitation(raw);
  if (!parsed.ok) throw new Error(`natasha-ryan failed to parse: ${parsed.reason}`);
  return { invitation: parsed.invitation, view: buildInvitationView(parsed.invitation, (p) => `/fixtures/${p}`) };
}

test.describe("Portuguese v3 · the couple", () => {
  test("Natasha Dsouza is the bride (first, d.o.), Ryan Fernandes the groom (s.o.)", async () => {
    const { view } = await natasha();
    expect(fullNames(view)).toEqual(["Natasha Dsouza", "Ryan Fernandes"]);
    expect(view.hostsLine).toBe("Natasha & Ryan");
    expect(monogram(view)).toBe("N & R");
    expect(view.content.hosts[0].parents?.every((p) => p.startsWith("d.o."))).toBe(true);
    expect(view.content.hosts[1].parents?.every((p) => p.startsWith("s.o."))).toBe(true);
  });

  test("the wedding is Sunday, 14 February 2027; plates read 14 · FEBRUARY · 2027", async () => {
    const { view } = await natasha();
    const day = weddingDay(view);
    expect(day).toBe("2027-02-14");
    expect(longCalendarDate(view, day!)).toBe("Sunday, 14 February 2027");
    expect(plateDate(view, day)).toEqual({ day: "14", month: "FEBRUARY", year: "2027" });
  });

  test("the countdown runs to the nuptials at 3:30 PM IST, the same instant everywhere", async () => {
    const { view } = await natasha();
    const c = countdown(view)!;
    expect(Date.parse(c.target)).toBe(Date.parse("2027-02-14T15:30:00+05:30"));
    // "Today" lasts until midnight in Goa.
    expect(c.dayEnds).toBe(new Date("2027-02-15T00:00:00+05:30").toISOString());
  });

  test("six ceremonies, each at its own doorway, with the brief's dates and times", async () => {
    const { view } = await natasha();
    const list = ceremonies(view);
    expect(list.map((c) => [c.title, c.door, c.dateLabel, c.timeLabel])).toEqual([
      ["Doce", "doce", "Thursday, 11 February 2027", "4:00 PM"],
      ["Roce", "roce", "Friday, 12 February 2027", "7:30 PM"],
      ["Jevon", "jevon", "Friday, 12 February 2027", "Following the Roce ceremony"],
      ["Nuptials", "nuptials", "Sunday, 14 February 2027", "3:30 PM"],
      ["Reception", "reception", "Sunday, 14 February 2027", "6:30 PM onwards"],
      ["Second Day / Portonem", "portonem", "Monday, 15 February 2027", "7:30 PM"],
    ]);
    expect(list[3].venue).toEqual(["Our Lady of Gloria Church", "Varca, Goa"]);
    expect(list[4].venue).toEqual(["Mushroom Garden", "Guidolim, Chandor, Goa"]);
    // Demo venues: no map links until checked ones are added.
    expect(list.every((c) => !c.mapHref)).toBe(true);
  });

  test("story chapters and transport legs", async () => {
    const { view } = await natasha();
    expect(chapters(view, []).map((c) => [c.title, c.date])).toEqual([
      ["First Meet", "16 August 2021"],
      ["Friendship", undefined],
      ["The Proposal", "20 October 2024"],
    ]);
    // One photo per chapter, in gallery order.
    expect(chapters(view, view.media.gallery).map((c) => c.photo?.url)).toEqual([1, 2, 3].map((n) => `/fixtures/aa9757e1-cb64-4940-b2fb-e1490fa23a4b/gallery/story-${n}.webp`));
    expect(chapters(view, view.media.gallery).every((c) => c.photo?.alt && c.photo.blurDataUrl)).toBe(true);
    expect(transport(view, true).map((t) => [t.title, t.forName, t.lines.join(", "), t.departure.date, t.departure.time])).toEqual([
      ["Groom’s Side", "Ryan Fernandes", "Near St. Anthony Chapel, Aquem, Goa", "14 February 2027", "3:00 PM"],
      ["Bride’s Side", "Natasha Dsouza", "Near O’Cuzenero, Chandor, Goa", "14 February 2027", "2:40 PM"],
    ]);
  });

  test("no PSD placeholder copy survives", async () => {
    const raw = JSON.stringify(await fixtureSource.getPublishedRecord("natasha-ryan"));
    for (const placeholder of ["Groom & Bride", "Father's Name", "Mother's Name", "January 2027", "RVSP", "G B", "18th"]) {
      expect(raw, placeholder).not.toContain(placeholder);
    }
  });
});

test.describe("RSVP deadline (content.rsvpDeadline)", () => {
  test("replies close at the end of 6 February 2027 in Goa", async () => {
    const { invitation } = await natasha();
    expect(rsvpRules(invitation)?.closesAt).toBe(new Date("2027-02-07T00:00:00+05:30").toISOString());
  });

  test("end of day follows the zone, across DST", () => {
    expect(new Date(endOfDayIn("2027-02-06", "Asia/Kolkata")).toISOString()).toBe("2027-02-06T18:30:00.000Z");
    expect(new Date(endOfDayIn("2027-03-27", "Europe/Madrid")).toISOString()).toBe("2027-03-27T23:00:00.000Z");
    expect(new Date(endOfDayIn("2027-03-28", "Europe/Madrid")).toISOString()).toBe("2027-03-28T22:00:00.000Z");
    expect(endOfDay("2027-02-14", "Asia/Kolkata")).toBe("2027-02-14T18:30:00.000Z");
  });

  test("time formatting is the brief's", () => {
    expect(clockTime({ timeZone: "Asia/Kolkata" }, "2027-02-14T15:30:00+05:30")).toBe("3:30 PM");
  });
});

test.describe("content schema additions", () => {
  test("a story needs a body or chapters", () => {
    const base = { hosts: [{ displayName: "A" }] };
    expect(invitationContent.safeParse({ ...base, story: { title: "Ours" } }).success).toBe(false);
    expect(invitationContent.safeParse({ ...base, story: { chapters: [{ title: "Met", body: "Hello" }] } }).success).toBe(true);
  });

  test("event time labels are keyed by event id", () => {
    const base = { hosts: [{ displayName: "A" }] };
    expect(invitationContent.safeParse({ ...base, eventTimeLabels: { "not-a-uuid": "Later" } }).success).toBe(false);
  });
});

test.describe("asset manifest", () => {
  test("every asset has a semantic kebab-case file, its original, size and placements", () => {
    const ids = new Set<string>();
    for (const a of manifest.assets) {
      expect(ids.has(a.id), `duplicate ${a.id}`).toBe(false);
      ids.add(a.id);
      expect(a.filename).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*\.(webp|mp4)$/);
      expect(a.path.endsWith(a.filename)).toBe(true);
      expect(a.originalFilename.length).toBeGreaterThan(0);
      expect(a.width).toBeGreaterThan(0);
      expect(a.height).toBeGreaterThan(0);
    }
    for (const a of manifest.assets) if ("pairedAssetId" in a && a.pairedAssetId) expect(ids.has(a.pairedAssetId as string), `${a.id} → ${a.pairedAssetId}`).toBe(true);
  });

  test("open/closed doorways come in pairs", () => {
    for (const k of ["doce", "jevon", "nuptials", "reception"]) {
      expect(manifest.assets.find((a) => a.id === `${k}-door-closed`)?.pairedAssetId).toBe(`${k}-door-open`);
    }
    expect(manifest.assets.find((a) => a.id === "roce-palm-door")?.pairedAssetId).toBe("roce-palm-open");
    // Each open state is the same size as its closed partner, so the two stay registered.
    for (const a of manifest.assets.filter((x) => "state" in x && x.state === "open")) {
      const closed = manifest.assets.find((x) => x.id === a.pairedAssetId)!;
      expect([a.width, a.height], a.id).toEqual([closed.width, closed.height]);
    }
    expect(manifest.assets.find((a) => a.id === "portonem-curtain-closed")?.pairedAssetId).toBe("portonem-curtain-open");
  });
});
