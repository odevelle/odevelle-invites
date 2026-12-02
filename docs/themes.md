# Invitation themes

How invitation themes are built, versioned and replaced. **Royal Luxury v2** and **Portuguese v3** are the released
final designs; the other themes (and Royal Luxury v1, Portuguese v1/v2) are still **provisional mocks** for building the platform.
This guide covers swapping them for the final designs.

## What a theme is

A theme **version** is one folder: `src/designs/{design-id}/v{n}/`

| File | Contents | Rules |
|---|---|---|
| `definition.ts` | ID, version, `release`, occasions, supported features, **options schema** (layout variants), **appearance schema** (allowed fonts), palette presets, defaults | No React. Used for validation and entitlements. |
| `Theme.tsx` | The theme's React entry (default export, a server component) | Receives `ThemeProps` and nothing else. |
| anything else | Sections, illustrations, client islands, `theme.css`, fonts | Entirely the theme's own. Nothing is shared unless the theme chooses to import it. |

Both are registered in `src/designs/registry.ts` under the same ID and version. A unit test fails if
a definition has no component or a component has no definition.

## The contract every theme receives

```ts
type ThemeProps = {
  invitation: InvitationView; // src/invitation/view.ts: names, dates (already in the invitation's
                              // time zone), events, map links, media URLs, content
  options: unknown;           // validated against this version's options schema; parse it to narrow
  appearance: BaseAppearance; // palette, font keys, type scale (validated)
  features: EffectiveFeatures;// what to show: package ∩ theme ∩ invitation. Never check the package.
};
```

A theme decides **how** things look: layout, components, section order, animation, fonts. It never decides
**what** an invitation contains, and it never reads the package, the database or the request.

Shared helpers in `src/designs/shared/` are optional: `appearanceVars` (palette → CSS variables),
`RichText`, `Countdown` / `useCountdown`. Final themes can use them or write their own.

**RSVP is not optional to build yourself.** When `invitation.rsvp` is present, render the shared form and style it
with the version's own `rsvp.ts`:

```tsx
import { RsvpForm } from "../../shared/rsvp/RsvpForm";
import { rsvpClasses } from "./rsvp"; // Partial<RsvpFormClasses>

{invitation.rsvp && (
  <RsvpForm slug={invitation.slug} hostsLine={invitation.hostsLine} rsvp={invitation.rsvp} classes={rsvpClasses} />
)}
```

The form owns the questions (name, accept/decline, guest count 1–50, meal when the couple set options, message), validation
messages, accessibility, the honeypot, retry de-duplication and the submission. `classes` maps each part
(`src/designs/shared/rsvp/parts.ts`: `form`, `label`, `input`, `select`, `choice`, `submit`,
`status`…) to the theme's own class names or Tailwind; unlisted parts use neutral defaults. A new theme adds styling
only, never RSVP logic. Royal Luxury v2 (`sections/Finale.tsx`, "rsvp form" in `theme.css`) is the reference.

**Testing convention:** mark the main blocks with `data-section="hero|countdown|events|story|gallery|custom|rsvp|music|video"`.
The E2E suite checks behaviour through these markers rather than layout, so it keeps working when the visuals change.

## Versioning rules

1. Invitations are pinned to a `design_id` + `design_version`. Adding a version never changes existing invitations.
2. A `released` version is **frozen**. Any visual change, or any change to its options or appearance schema, ships as `v{n+1}`.
3. A `provisional` version (every current mock) must **never host a customer invitation**. Publishing will refuse
   provisional versions once the dashboard exists.
4. Never import across version folders. Each version is self-contained, so a retired version can be deleted safely.
5. Never rename or reuse a design ID. Display names live in `src/designs/catalogue.ts` and can change freely.

## Replacing a mock with Melina's final design

1. Create `src/designs/{id}/v{next}/` (e.g. `royal-luxury/v2`) with `definition.ts` (`release: "released"`) and `Theme.tsx`.
2. Define the real options schema (layout variants) and appearance schema (the fonts it ships, loaded with
   `next/font` inside the folder). Keep the shape compatible with existing records, or map them in step 4.
3. Register both in `registry.ts`. New invitations use the latest version automatically.
4. Move any test or demo invitations off the provisional version, then delete the mock folder and its registry entries.
5. Run `npm run test:unit` and `npm run test:e2e`.

Nothing else changes: invitation records, slugs, content structure, entitlements, routing and RSVP links all
stay as they are.

## Styling note

The project's Turbopack Tailwind rule processes every `*.css` file as global CSS, so **CSS Modules don't work**
here (class names come out `undefined`). Themes use Tailwind utilities plus a plain `theme.css` whose class
and keyframe names carry a theme+version prefix (`pt2-tiles`, `bc1-fade-up`). Currently every theme's CSS
loads on every invitation page, so keep `theme.css` small. If final themes grow heavy CSS, revisit the Turbopack rule.

## Design sources and generated artwork

Designers' handoffs (layer exports, reference renders, videos) live in `design-sources/{design-id}/`. That folder
is git-ignored: the files are large and must never be served. The pipeline reads the layer exports and their
manifest, not the PSD itself, so the PSD needn't be kept there (Royal Luxury's 173 MB PSD was removed on
2026-11-27; ask the designer for it if a layer ever needs re-exporting). Each released theme has a script in `scripts/design-assets/` that turns the handoff into optimised web
artwork under `public/designs/{design-id}/v{n}/` (committed). Re-run it after a handoff changes:

```bash
node scripts/design-assets/royal-luxury-v2.mjs          # every asset
node scripts/design-assets/royal-luxury-v2.mjs hero     # one step
```

`psd-compositor.mjs` re-renders PSD layers from the handoff manifest (blend modes, masks, clipping). The handoff
doesn't include layer styles or adjustment layers, so each step says which source it trusts: the saved Photoshop
composite (with live-text areas rebuilt), or the layer PNGs colour-fitted to the composite.

## Royal Luxury v2 (released)

Melina's "Cherry Red" design. Source: `design-sources/royal-luxury/`. Code: `src/designs/royal-luxury/v2/`.

- **Layout.** The PSD is one 720px artboard. `--rl2-u` is one PSD pixel (viewport ÷ 720 on phones, 1px from
  720px up), and elements are placed with the PSD's own coordinates (`psd.tsx`, `assets.ts`). Sections are
  full-bleed: wide screens get mirrored paper, repeating lace and net, wider silk and a wider hill, while
  decoration that the PSD crops at the artboard edge shows in full.
- **Data mapping.** Venues come from events with a `venueName` (events at the same venue share one card and a
  combined time). Every event is a moment in the order of the day; the first `dressCode` is the dress code.
  Parents' names come from `hosts[].parents`. No story or video section exists in the design, so those features
  aren't supported; intro, story, scripture and custom-section content isn't shown.
- **Options.** `colourway` (below; default `cherry-red`). `intro`: `envelope-video` | `none`. `timelineTimes`:
  show times in the order of the day (the PSD keeps them hidden).
- **Colourways.** The same template in other ground colours: Cherry red (the PSD) and Sage green so far. Each
  colourway in `colourways.ts` has:
  - an artwork folder with Cherry red's file names (`public/designs/royal-luxury/v2/colourways/<key>/`; Cherry
    red's is the v2 folder itself);
  - a text palette, offered as the design's palette preset of the same key;
  - its own envelope intro, once the designer delivers it. Until then `intro: null`, and the invitation opens
    straight onto the page.

  `node scripts/design-assets/colourway.mjs <key>` writes the folder by moving Cherry red's burgundy to
  `recolour.to`. It moves only dark, burgundy-hued pixels; gold, pearls, peach icons, ivory paper and lace keep
  their colour. The flat CSS grounds are recoloured with the same maths (`recolour.ts`), so they match the
  artwork, and theme.css reads them as `--rl2-ground`, `--rl2-ground-silk` and so on. Any generated file can be
  replaced by one the designer makes. The colourway is a colour choice (`colourOptions`), so Classic
  invitations may pick one along with its preset palette. Preview: `/sites/chloe-shane`.
- **Fonts.** The PSD uses Classic Script MN, a commercial font that needs a webfont licence. Pinyon Script is the
  closest open-licence match, sized from the PSD's measured text; the ampersand is the PSD's own glyph, used as a
  mask. Newsreader (optical sizes) and Aboreto are as designed.
- **Motion.** No animation library: one IntersectionObserver marks reveal targets and CSS animates them. Parallax
  and the timeline's draw-on use CSS scroll-driven animations where supported. Everything respects
  `prefers-reduced-motion` (the intro then skips the video, which is never downloaded).
- **Hero lace.** `scripts/design-assets/hero-lace.mjs` splits the hero composite (`hero.webp`) into a lace-free paper
  plate (`hero-paper.webp`, deckle-edged, emboss slightly deepened), the two lace bands (`hero-lace-top/bottom.webp`)
  and colour-free maps in `hero-lace/`: a stitch order (geodesic distance along the lace, so the reveal follows the
  embroidery's curves and each medallion blooms from its heart) and a sheen mask (lit thread only). It also writes
  `hero-lace.generated.ts` (band boxes). Paper + lace recompose the composite exactly. Re-run it, then
  `colourway.mjs`, if `hero.webp` changes. In the page, `hero/HeroLace.tsx` server-renders the finished lace;
  `hero/LaceStitch.tsx` (a ~2.5s WebGL pass, then the canvas and its context are dropped) stitches it in on first
  view. Without JS, with reduced motion or without WebGL the lace is simply there (or fades in). Afterwards only CSS
  transform/opacity runs: light along the threads, medallions breathing a fraction of a degree, a few motes, a slow
  light across the paper.
- **Intro video.** Paused on a poster image; buffering starts on intent (hover, focus, touch) and playback on tap.
- **Animated pearls (countdown).** `design-sources/royal-luxury/pearls_animated.mp4` was made on a cream background
  with no transparency, so the pipeline keys it (`scripts/design-assets/keyed-video.mjs`): one clean matte from the
  final frame, then per-pixel reveal and glint timings taken from every frame, saved as small transparent "time
  slices" (`public/designs/royal-luxury/v2/pearls/`, listed in `pearls.generated.ts`). CSS replays them over the
  ground colour with the video's timing: no video download, about 120 KB. Re-run `pearlsAnimation` if the video changes.
  The fixture `royal-luxury-reference` uses the PSD's placeholder copy for visual comparison with the design.

## Portuguese v3: Portuguese Heritage (released)

The "Port-Goa - Invite" PSD. Source: `design-sources/portuguese/handoff/` (the PSD, the 27 decorative originals and
`portuguese-intro.mp4`, kept exactly as delivered). Code: `src/designs/portuguese/v3/`. Demo: `/sites/natasha-ryan`.
Portuguese v1/v2 stay as provisional mocks until their fixtures move (`ines-tomas`, `sofia-daniel`).

- **Assets.** `node scripts/design-assets/portuguese-v3.mjs [psd|art|video]` (needs `ag-psd`, a dev dependency, and
  `ffmpeg` on PATH: `brew install ffmpeg`). Step `psd` exports the PSD's layers and artboard references to
  `design-sources/portuguese/psd/`; `art` writes semantic, kebab-case WebP masters to `public/designs/portuguese/v3/`
  (`{section}/{section}-{element}[-{state}].webp`); `video` writes the intro and loop. Placement (position, size,
  rotation, mirroring) comes from the PSD; pixels from the handoff originals (the PSD holds them at about a quarter of
  their resolution). Mirrored copies are one file flipped in CSS. Everything is listed in
  `src/designs/portuguese/v3/asset-manifest.json`: id, original file name, new name, size, alpha, state and pair,
  description, and every PSD placement. Components look assets up by id, so the manifest is the
  original → renamed map.
- **Layout.** Like Royal Luxury v2, `--pt3-u` is one PSD pixel and art is placed with the PSD's own numbers. The
  column is the full width on phones; from 768px it is a centred portrait card sized so the 9:16 hero fits the
  window (440–720px). The PSD's three artboards are stacked in order: hero, then date → ceremonies, then
  transport → finale.
- **Film.** `hero-intro-15s.mp4` is the original's first 15 s (the shutters open, the curtains part, the camera goes
  through the window, the birds bring the name frame, which has unfolded by about 13.3 s). `hero-ambient-loop.mp4`
  is 15–24 s of the settled scene, its last 2 s cross-dissolved into 13–15 s. Both come from one encode with a
  keyframe at 15 s, split without re-encoding, so the hand-off and the loop seam are continuous. Both are colour-graded
  (`GRADE` in the script: per-colour-range saturation so the curtains stay white) and upscaled to 1080 × 1920.
  Like Royal Luxury's envelope, the film waits for a tap: a ring breathes over the closed shutters with "Tap to open"
  (intent buffers, the tap plays; no Skip button). `HeroFilm` primes the loop's decoder during the intro,
  dissolves into it, and pauses off screen. Scrolling on without opening settles the hero on the finished scene with
  every word. The words come in on cue with the film. Reduced motion,
  data saver, a refused autoplay or a slow start: the still scene (the loop's first frame) with every word shown.
  An inline script picks the state before first paint.
- **Ceremonies.** The PSD's staircase is scaled by 1.3 about the column centre, because the brief's ceremony copy is
  about twice the PSD's and the PSD leaves only ~140–250px beside each flight. Flights keep their proportions,
  and doors keep their PSD size. Doors are chosen by event kind (Roce, the church, the reception), with the rest in
  the PSD's order; more than six ceremonies repeat the rhythm. The staircase is always whole (no unfold); a
  champagne light masked to the tiles travels down each flight with the scroll (`pt3-stair-light`, keyframes along the
  flight's curve, screen-blended). Doorways are layered by the pipeline ("door layers" in `stepArt`): each open pair
  shares the closed image's canvas (`cropAs`), the doorway is a measured arched shape (`doorway`) minus whatever
  looks the same in both images (flowers, tassels, lamps stay with the frame), giving `-frame.webp` + `-leaves.webp`
  + an open overlay with a see-through opening. The leaves swing on their hinges in perspective (Portonem's curtains
  gather), a warm per-ceremony interior light rises behind them, and the painted open state settles in: scroll-linked
  (view timeline, `cover 16%–50%`), with an IntersectionObserver/transition fallback; a tap toggles. Reduced motion
  or no script: open and still. The interior is a slot for per-ceremony scene artwork when it exists.
  Rebuild single files with `node scripts/design-assets/portuguese-v3.mjs art --only=<id>,<id>`.
- **Content it reads** (all optional, additive to the shared contract): `story.chapters` (up to three are shown,
  one per porcelain frame, with photos from the gallery in order, or a monogram placeholder), `transport`,
  `locationLine`, `eventTimeLabels` ("Following the Roce ceremony") and `rsvpDeadline` (enforced by the server
  through `rsvpRules`). The bride is the first host: parents' lines sit under each name in the same order.
- **Fonts.** The PSD's Dubiel (Italic and Plain) has no clear web licence (the Italic is marked "All Rights Reserved,
  commercial distribution prohibited"), so Bodoni Moda (OFL), the closest open Didone, stands in at the PSD's
  sizes. Newsreader is used for the countdown, as designed.
- **Not yet in the design.** Lanterns are painted into the balcony (no layer to swing). The RSVP is the shared form
  (no contact number, per-ceremony attendance or transport question yet: see the open items in the handover).
