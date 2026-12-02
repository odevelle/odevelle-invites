#!/usr/bin/env node
/*
 * Builds the web assets for the Portuguese Heritage theme (portuguese v3) from
 * the designer's handoff.
 *
 *   node scripts/design-assets/portuguese-v3.mjs              # every step
 *   node scripts/design-assets/portuguese-v3.mjs psd art      # selected steps
 *   node scripts/design-assets/portuguese-v3.mjs art --only=doce-door-open,roce-palm-open
 *                                                             # rebuild just these art files
 *
 * Input:  design-sources/portuguese/handoff/ (not in git: too large, never served)
 *           Port-Goa - Invite.psd   the design (artboards 1, 5 and 6 are the page)
 *           *.png / *.webp / *.jpg  the 27 decorative originals, at 3–6× the PSD's scale
 *           portuguese-intro.mp4    the 24 s intro (720×1280, 30 fps)
 * Output: public/designs/portuguese/v3/  (committed) semantic, kebab-case WebP masters + videos
 *         src/designs/portuguese/v3/asset-manifest.json  (committed) every asset: original file,
 *           new name, size, alpha, state/pair, and each placement in PSD artboard units
 *         design-sources/portuguese/psd/  (step "psd") layer exports + artboard references
 *
 * Needs: ag-psd (devDependency) and ffmpeg on PATH (`brew install ffmpeg`) for the "video" step.
 *
 * Sources of truth:
 *  - Placement (position, size, rotation, mirroring) comes from the PSD layers.
 *  - Pixels come from the handoff originals wherever one exists (the PSD holds them at
 *    ~1/4 of their resolution, too soft for 3× phones), re-oriented and resized to
 *    the PSD placement. Only the story's tile borders and the countdown's white panel
 *    exist solely in the PSD.
 *  - Mirrored copies of the same art (garlands, corners, staircase flights, palms) are
 *    one file, flipped in CSS: one download each.
 */
import path from "node:path";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
const HANDOFF = path.join(ROOT, "design-sources/portuguese/handoff");
const PSD_FILE = path.join(HANDOFF, "Port-Goa - Invite.psd");
const PSD_OUT = path.join(ROOT, "design-sources/portuguese/psd");
const OUT = path.join(ROOT, "public/designs/portuguese/v3");
const MANIFEST = path.join(ROOT, "src/designs/portuguese/v3/asset-manifest.json");

/** Master resolution, in output pixels per PSD pixel (PSD = 720 wide; covers 3× phones and 2× desktop). */
const K = 2.5;

/** Artboard origins in the PSD canvas. */
const ARTBOARDS = {
  hero: { x: 2460, y: 0, w: 720, h: 1280 },
  main: { x: 2460, y: 1277, w: 720, h: 5178 },
  closing: { x: 3280, y: 0, w: 720, h: 2993 },
};

/* --------------------------------------------------------------- step: psd */

async function stepPsd() {
  const { readPsd, initializeCanvas } = await import("ag-psd");
  initializeCanvas(
    () => {
      throw new Error("no canvas");
    },
    (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  );
  rmSync(PSD_OUT, { recursive: true, force: true });
  mkdirSync(path.join(PSD_OUT, "layers"), { recursive: true });
  mkdirSync(path.join(PSD_OUT, "references"), { recursive: true });
  const psd = readPsd(readFileSync(PSD_FILE), { useImageData: true, skipThumbnail: true });
  const raw = (img) => sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), { raw: { width: img.width, height: img.height, channels: 4 } });
  const meta = [];
  let i = 0;
  async function walk(layers, parent) {
    for (const l of layers ?? []) {
      const p = parent ? `${parent} / ${l.name}` : l.name;
      const rec = { i, path: p, name: l.name, hidden: !!l.hidden, left: l.left ?? 0, top: l.top ?? 0, w: (l.right ?? 0) - (l.left ?? 0), h: (l.bottom ?? 0) - (l.top ?? 0), blend: l.blendMode, opacity: l.opacity, text: l.text?.text };
      if (l.mask) rec.mask = { left: l.mask.left, top: l.mask.top, right: l.mask.right, bottom: l.mask.bottom, defaultColor: l.mask.defaultColor };
      if (l.imageData && rec.w > 0 && rec.h > 0) {
        rec.file = `layers/${String(i).padStart(3, "0")}.png`;
        await raw(l.imageData).png().toFile(path.join(PSD_OUT, rec.file));
      }
      if (l.mask?.imageData) {
        rec.maskFile = `layers/${String(i).padStart(3, "0")}-mask.png`;
        await raw(l.mask.imageData).png().toFile(path.join(PSD_OUT, rec.maskFile));
      }
      meta.push(rec);
      i++;
      if (l.children) await walk(l.children, p);
    }
  }
  await walk(psd.children, "");
  writeFileSync(path.join(PSD_OUT, "layers.json"), JSON.stringify({ width: psd.width, height: psd.height, layers: meta }, null, 1));
  const composite = await raw(psd.imageData).png().toBuffer();
  for (const [key, a] of Object.entries(ARTBOARDS)) {
    await sharp(composite, { limitInputPixels: false }).extract({ left: a.x, top: a.y, width: a.w, height: a.h }).png().toFile(path.join(PSD_OUT, `references/${key}.png`));
  }
  console.log(`psd: ${meta.length} layers, references for ${Object.keys(ARTBOARDS).join(", ")}`);
}

/* ------------------------------------------------------- PSD layer helpers */

let psdMeta;
function layer(i, expectedName) {
  psdMeta ??= JSON.parse(readFileSync(path.join(PSD_OUT, "layers.json"), "utf8"));
  const l = psdMeta.layers.find((x) => x.i === i);
  if (!l || l.name.trim() !== expectedName.trim()) throw new Error(`PSD layer ${i} should be "${expectedName}", found "${l?.name}" — the PSD changed; update the table.`);
  return l;
}

/** Bounding box of the "on" pixels: alpha > 24, or (keyWhite) darker than near-white. */
async function onBox(input, keyWhite = false) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const on = keyWhite ? data[i + 3] > 24 && Math.min(data[i], data[i + 1], data[i + 2]) < 238 : data[i + 3] > 24;
      if (on) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** A PSD layer's visible box, in its artboard's coordinates. */
async function placementOf(i, name, artboard, extra = {}) {
  const l = layer(i, name);
  const b = await onBox(path.join(PSD_OUT, l.file), l.blend === "darken");
  const a = ARTBOARDS[artboard];
  const p = { psdLayer: name, artboard, x: l.left + b.left - a.x, y: l.top + b.top - a.y, w: b.width, h: b.height, ...extra };
  if (l.opacity !== undefined && l.opacity < 0.999) p.opacity = +l.opacity.toFixed(2);
  return p;
}

/**
 * White → alpha ("colour to alpha"): the inverse of compositing over white, so ink
 * drawn on white paper sits on the page colour as it would with the PSD's Darken blend.
 */
async function whiteToAlpha(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const a0 = data[i + 3] / 255;
    const m = Math.min(data[i], data[i + 1], data[i + 2]);
    const a = 1 - m / 255;
    // Paper grain in the "white" leaves faint alpha everywhere: drop it (it bloats the file and greys the page).
    if (a <= 0.05) {
      data[i + 3] = 0;
      continue;
    }
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(Math.max(0, Math.min(255, (data[i + c] - 255 * (1 - a)) / a)));
    data[i + 3] = Math.round(a * a0 * 255);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

/** Flood-fills the see-through interior of an outline (from its centre) with porcelain white. */
async function fillInterior(rgba, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = [Math.floor(h / 2) * w + Math.floor(w / 2)];
  while (stack.length) {
    const p = stack.pop();
    if (seen[p]) continue;
    seen[p] = 1;
    if (rgba[p * 4 + 3] > 200) continue; // the outline stops the fill
    const a = rgba[p * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) rgba[p * 4 + c] = Math.round(rgba[p * 4 + c] * a + 255 * (1 - a));
    rgba[p * 4 + 3] = 255;
    const x = p % w, y = (p - x) / w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  return rgba;
}

const webp = (s, file, quality = 88) => s.webp({ quality, alphaQuality: 95, effort: 5, smartSubsample: true }).toFile(file);

/* ---------------------------------------------------------- the asset table */

/*
 * One entry per output file. `from` is a handoff original ("psd:<i>" for a PSD-only
 * layer); `orient` re-orients it as placed in the PSD (flip first, then rotate);
 * `fit: "fill"` reproduces a non-uniform stretch the PSD applied (staircase, tile strip).
 * `placements` lists every PSD layer that shows it; `mirrored` placements are CSS-flipped.
 */
const H = (f) => ({ handoff: f });
const ASSETS = [
  // Section 03: the date on porcelain
  { id: "porcelain-cobalt-scalloped-plate", file: "porcelain/porcelain-cobalt-scalloped-plate.webp", from: H("Scalloped Cobalt Blue Floral Plate.png"), section: "date", category: "porcelain", description: "Scalloped white porcelain plate with a cobalt blue floral rim", place: [[86, "Scalloped Cobalt Blue Floral Plate", "main", { role: "day" }], [87, "Scalloped Cobalt Blue Floral Plate copy", "main", { role: "month" }], [88, "Scalloped Cobalt Blue Floral Plate copy 2", "main", { role: "year" }]] },
  // Section 04: countdown
  { id: "countdown-blue-beaded-frame", file: "countdown/countdown-blue-beaded-frame.webp", from: H("Ornate Blue Beaded Frame.png"), section: "countdown", category: "frame", description: "Ornate cobalt bead-embroidered baroque frame with crystal fleurons", place: [[16, "Ornate Blue Beaded Frame", "main"]] },
  { id: "countdown-frame-panel", file: "countdown/countdown-frame-panel.webp", from: { psd: 14 }, psdName: "Layer 3", section: "countdown", category: "frame", description: "White panel behind the countdown, inside the beaded frame", place: [[14, "Layer 3", "main"]] },
  // Section 05: our story
  { id: "decor-pink-bougainvillea", file: "decorations/decor-pink-bougainvillea.webp", from: H("Beaded Bougainvillea Cascading Garland.png"), section: "story, rsvp", category: "botanical", description: "Cascading garland of bead-embroidered pink bougainvillea", place: [[36, "Beaded Bougainvillea Cascading Garland", "main", { role: "story-right" }], [38, "Beaded Bougainvillea Cascading Garland copy", "main", { role: "story-left", mirrored: true }], [135, "Beaded Bougainvillea Cascading Garland", "closing", { role: "rsvp-right" }], [136, "Beaded Bougainvillea Cascading Garland copy 2", "closing", { role: "rsvp-left", mirrored: true }]] },
  { id: "story-azulejo-border-top-left", file: "story/story-azulejo-border-top-left.webp", from: { psd: 30, keyWhite: true }, section: "story", category: "azulejo", description: "Left azulejo tile column with a blue flourish, upper half", place: [[30, "Layer 4", "main"]] },
  { id: "story-azulejo-border-top-right", file: "story/story-azulejo-border-top-right.webp", from: { psd: 31, keyWhite: true }, section: "story", category: "azulejo", description: "Right azulejo tile column with a blue flourish, upper half", place: [[31, "Layer 4 copy", "main"]] },
  { id: "story-azulejo-border-bottom-left", file: "story/story-azulejo-border-bottom-left.webp", from: { psd: 32, keyWhite: true }, section: "story", category: "azulejo", description: "Left azulejo tile column with a corner flourish, lower half", place: [[32, "Layer 4 copy 2", "main"]] },
  { id: "story-azulejo-border-bottom-right", file: "story/story-azulejo-border-bottom-right.webp", from: { psd: 33, keyWhite: true }, section: "story", category: "azulejo", description: "Right azulejo tile column with a corner flourish, lower half", place: [[33, "Layer 4 copy 3", "main"]] },
  { id: "porcelain-blue-floral-oval-frame", file: "story/porcelain-blue-floral-oval-frame.webp", from: H("Blue Floral Scalloped Porcelain Plate.png"), orient: { rot: 270 }, section: "story", category: "porcelain", description: "Upright oval scalloped porcelain platter with blue floral rim (first chapter photo frame)", place: [[37, "Blue Floral Scalloped Porcelain Plate", "main", { opening: { psdLayer: "Shape 2 copy", x: 120, y: 1105, w: 220, h: 343, shape: "ellipse" } }]] },
  // 2026-12-02: the designer's upright oval replaces the PSD's round plate; placed as an oval like its neighbours, at the round plate's height (PSD centre y 1675.5), moved right to 20 u from the tile column (inner edge 672) so the chapter's words have room.
  { id: "porcelain-antique-gold-plate-frame", file: "story/porcelain-antique-gold-plate-frame.webp", from: H("Gold Filigree Oval Porcelain Plate.png"), section: "story", category: "porcelain", description: "Upright oval porcelain platter with antique gold filigree (second chapter photo frame)", place: [[39, "Ornate Gold Filigree Porcelain Plate", "main", { x: 352, y: 1465, w: 300, h: 421, opening: { measured: "inner gold rim of the oval", x: 402, y: 1522, w: 194, h: 298, shape: "ellipse" } }]] },
  { id: "porcelain-pink-rococo-oval-frame", file: "story/porcelain-pink-rococo-oval-frame.webp", from: H("Ornate Pink Rococo Porcelain Plate.png"), orient: { rot: 90 }, section: "story", category: "porcelain", description: "Upright oval pink rococo porcelain platter with pearl beading (third chapter photo frame)", place: [[44, "Ornate Pink Rococo Porcelain Plate", "main", { opening: { psdLayer: "Shape 2", x: 122, y: 1914, w: 208, h: 301, shape: "ellipse" } }]] },
  { id: "decor-azulejo-tile-strip", file: "decorations/decor-azulejo-tile-strip.webp", from: H("Portuguese Azulejo Tile Strip.png"), orient: { rot: 270 }, fit: "fill", section: "story, ceremonies", category: "azulejo", description: "Horizontal band of hand-painted blue and yellow azulejo tiles", place: [[83, "Portuguese Azulejo Tile Strip", "main", { role: "after-story" }], [84, "Portuguese Azulejo Tile Strip copy", "main", { role: "after-ceremonies" }]] },
  // Section 06: ceremonies
  { id: "doce-door-closed", file: "ceremonies/doce/ceremony-doce-door-closed.webp", from: H("WhatsApp Image 2026-11-28 at 3.00.41 AM.png"), section: "ceremonies", category: "architecture", state: "closed", pairedAssetId: "doce-door-open", description: "Carved wooden Portuguese double door in a terracotta arch, with potted bougainvillea", place: [[51, "WhatsApp Image 2026-11-28 at 3.00.41 AM", "main", { ceremony: 1 }]] },
  { id: "doce-door-open", file: "ceremonies/doce/ceremony-doce-door-open.webp", from: { handoff: "ceremony-doce-door-open.png", cropAs: "WhatsApp Image 2026-11-28 at 3.00.41 AM.png" }, doorway: { x: 0.21, w: 0.56, top: 0.19, spring: 0.37, bottom: 0.885 }, openOf: "doce-door-closed", openingBox: { x: 0.2, y: 0.17, w: 0.6, h: 0.73 }, section: "ceremonies", category: "architecture", state: "open", pairedAssetId: "doce-door-closed", description: "The carved wooden doors swung open (only the door opening; laid over the closed state)", place: [] },
  { id: "roce-palm-door", file: "ceremonies/roce/ceremony-roce-palm-door.webp", from: H("WhatsApp Image 2026-11-28 at 2.49.32 AM.png"), section: "ceremonies", category: "architecture", state: "closed", pairedAssetId: "roce-palm-open", description: "Woven palm-leaf doorway with coconut shells, earthen pots, baskets and flowers", place: [[76, "WhatsApp Image 2026-11-28 at 2.49.32 AM", "main", { ceremony: 2 }]] },
  { id: "roce-palm-open", file: "ceremonies/roce/ceremony-roce-palm-open.webp", from: { handoff: "ceremony-roce-palm-open.png", cropAs: "WhatsApp Image 2026-11-28 at 2.49.32 AM.png" }, doorway: { x: 0.245, w: 0.51, top: 0.29, spring: 0.4, bottom: 0.93 }, openOf: "roce-palm-door", swap: true, fillBox: { x: 0.2, y: 0.1, w: 0.6, h: 0.86 }, section: "ceremonies", category: "architecture", state: "open", pairedAssetId: "roce-palm-door", description: "The woven palm-leaf doors swung open (the whole doorway; replaces the closed state)", place: [] },
  { id: "jevon-door-closed", file: "ceremonies/jevon/ceremony-jevon-door-closed.webp", from: H("file_0000000071b08208b3ae4647bbbc67e1 (1).webp"), section: "ceremonies", category: "architecture", state: "closed", pairedAssetId: "jevon-door-open", description: "Green Portuguese arched double door with glass panels and white flowers, closed", place: [[78, "file_0000000071b08208b3ae4647bbbc67e1 (1).webp", "main", { ceremony: 3 }]] },
  { id: "jevon-door-open", file: "ceremonies/jevon/ceremony-jevon-door-open.webp", from: { handoff: "file_00000000d6a882089335a881aff49c48.png", cropAs: "file_0000000071b08208b3ae4647bbbc67e1 (1).webp" }, doorway: { x: 0.095, w: 0.71, top: 0.075, spring: 0.33, bottom: 0.985 }, seam: 0.472, openOf: "jevon-door-closed", openingBox: { x: 0, y: 0, w: 1, h: 1 }, section: "ceremonies", category: "architecture", state: "open", pairedAssetId: "jevon-door-closed", description: "The green double door swung open (only the door opening; laid over the closed state)", place: [] },
  { id: "nuptials-door-closed", file: "ceremonies/nuptials/ceremony-nuptials-door-closed.webp", from: H("file_00000000ea2882088e8b727f36ce11fa.png"), section: "ceremonies", category: "architecture", state: "closed", pairedAssetId: "nuptials-door-open", description: "Baroque church doorway with a cross, blue azulejo panels and white flowers; blue doors closed", place: [[79, "file_00000000ea2882088e8b727f36ce11fa", "main", { ceremony: 4 }]] },
  { id: "nuptials-door-open", file: "ceremonies/nuptials/ceremony-nuptials-door-open.webp", from: { handoff: "file_00000000922482088f0c67fc5ae0defb (1).png", cropAs: "file_00000000ea2882088e8b727f36ce11fa.png" }, doorway: { x: 0.25, w: 0.495, top: 0.36, spring: 0.52, bottom: 0.975 }, doorShapeOnly: true, openOf: "nuptials-door-closed", openingBox: { x: 0.24, y: 0.4, w: 0.52, h: 0.585 }, section: "ceremonies", category: "architecture", state: "open", pairedAssetId: "nuptials-door-closed", description: "The church's blue doors open (only the door opening; laid over the closed state)", place: [] },
  { id: "reception-door-closed", file: "ceremonies/reception/ceremony-reception-door-closed.webp", from: H("file_000000003f4482088d46580754f5cf78.png"), section: "ceremonies", category: "architecture", state: "closed", pairedAssetId: "reception-door-open", description: "White colonnaded reception entrance with floral arch, candles and amber glass doors, closed", place: [[80, "file_000000003f4482088d46580754f5cf78", "main", { ceremony: 5 }]] },
  { id: "reception-door-open", file: "ceremonies/reception/ceremony-reception-door-open.webp", from: { handoff: "file_0000000035408208898a0982fd0f5320.png", cropAs: "file_000000003f4482088d46580754f5cf78.png" }, doorway: { x: 0.335, w: 0.3, top: 0.32, spring: 0.43, bottom: 0.775 }, openOf: "reception-door-closed", openingBox: { x: 0.32, y: 0.28, w: 0.36, h: 0.45 }, section: "ceremonies", category: "architecture", state: "open", pairedAssetId: "reception-door-closed", description: "The reception doors open onto a chandelier-lit hall (only the door opening; laid over the closed state)", place: [] },
  { id: "portonem-curtain-closed", file: "ceremonies/portonem/ceremony-portonem-curtain-closed.webp", from: H("file_00000000802c820885a593bf536ba743.png"), section: "ceremonies", category: "textile", state: "closed", pairedAssetId: "portonem-curtain-open", description: "Wooden ceremonial frame with red drapes, white sheer curtain, lights and red-and-white roses, drawn", place: [[82, "file_00000000802c820885a593bf536ba743", "main", { ceremony: 6 }]] },
  { id: "portonem-curtain-open", file: "ceremonies/portonem/ceremony-portonem-curtain-open.webp", from: { handoff: "file_000000005a688211a756987d9c2fd1ce.png", cropAs: "file_00000000802c820885a593bf536ba743.png" }, doorway: { x: 0.235, w: 0.52, top: 0.31, spring: 0.31, bottom: 0.99 }, openOf: "portonem-curtain-closed", openingBox: { x: 0.15, y: 0.17, w: 0.7, h: 0.82 }, section: "ceremonies", category: "textile", state: "open", pairedAssetId: "portonem-curtain-closed", description: "The white sheer curtains tied back (only the opening; laid over the drawn state)", place: [] },
  { id: "azulejo-staircase", file: "ceremonies/staircase/ceremony-azulejo-staircase.webp", from: H("Portuguese Azulejo Curved Staircase (1).png"), fit: "fill", section: "ceremonies", category: "architecture", description: "Curved white staircase with blue azulejo risers and a painted cityscape on its side", place: [[72, "First  STairs copy", "main", { flight: 1 }], [77, "Second STairs", "main", { flight: 2, mirrored: true }], [73, "Third  STairs copy 2", "main", { flight: 3 }], [74, "Forth\\  STairs copy 3", "main", { flight: 4, mirrored: true }], [81, "Fifth  STairs copy 3", "main", { flight: 5 }]] },
  // Section 07: transport
  { id: "decor-azulejo-corner", file: "decorations/decor-azulejo-corner.webp", from: H("Portuguese Azulejo Corner Ornament.png"), section: "transport", category: "azulejo", description: "Cobalt azulejo corner bracket painted with tulips and blossoms", place: [[115, "Portuguese Azulejo Corner Ornament", "closing", { role: "left" }], [116, "Portuguese Azulejo Corner Ornament copy", "closing", { role: "right", mirrored: true }]] },
  { id: "transport-azulejo-tile-frame", file: "transport/transport-azulejo-tile-frame.webp", from: H("Ornate Blue Portuguese Tile Frame.png"), section: "transport", category: "azulejo", description: "Rectangular frame of blue and white scrollwork azulejo tiles", place: [[138, "Ornate Blue Portuguese Tile Frame copy", "closing", { role: "groom" }], [141, "Ornate Blue Portuguese Tile Frame", "closing", { role: "bride" }]] },
  { id: "transport-blue-bedford-coach", file: "transport/transport-blue-bedford-coach.webp", from: H("Blue and Ivory Beaded Bedford Coach.png"), section: "transport", category: "transport", description: "Bead-embroidered blue and ivory vintage Bedford coach with a roof rack", place: [[140, "Blue and Ivory Beaded Bedford Coach (1)", "closing", { role: "groom" }]] },
  { id: "transport-vintage-leyland-bus", file: "transport/transport-vintage-leyland-bus.webp", from: H("Intricate Beaded Vintage Leyland Bus.png"), section: "transport", category: "transport", description: "Bead-embroidered ivory and brown vintage Leyland bus with luggage on the roof", place: [[144, "Intricate Beaded Vintage Leyland Bus", "closing", { role: "bride" }]] },
  // Section 08: RSVP
  { id: "rsvp-portuguese-floral-frame", file: "rsvp/rsvp-portuguese-floral-frame.webp", from: { handoff: "main-frame.jpg", keyWhite: true }, section: "rsvp", category: "frame", description: "Pale blue hand-drawn floral outline frame", place: [[132, "84c36d52e8329a40a6a7742191df0cda", "closing"]] },
  { id: "rsvp-porcelain-lily-vase", file: "rsvp/rsvp-porcelain-lily-vase.webp", from: H("vaz.png"), section: "rsvp", category: "porcelain", description: "Blue and white porcelain jug of white lilies", place: [[133, "2c713528858699cdb536fdf49c09ded9", "closing"]] },
  // Section 09: finale
  { id: "finale-coconut-palm", file: "finale/finale-coconut-palm.webp", from: H("Beaded Emerald Palm Tree.png"), maskFrom: 124, section: "finale", category: "botanical", description: "Bead-embroidered coconut palm leaning outwards", place: [[124, "Beaded Emerald Palm Tree", "closing", { role: "left" }], [125, "Beaded Emerald Palm Tree copy", "closing", { role: "right", mirrored: true }]] },
  { id: "finale-portuguese-balcony-couple", file: "finale/finale-portuguese-balcony-couple.webp", from: H("Beaded Portuguese Balcony Wedding Couple.png"), section: "finale", category: "architecture", informative: true, description: "Bead-embroidered Portuguese balcony with cobalt railings, azulejo panel, terracotta roof, lanterns and flower baskets; a bride and groom embrace in the doorway", place: [[126, "Beaded Portuguese Balcony Wedding Couple", "closing"]] },
  { id: "finale-monogram-plaque", file: "finale/finale-monogram-plaque.webp", from: H("40510d2bee160563d7f0a35259f48560.png"), fillInterior: true, section: "finale", category: "azulejo", description: "Quatrefoil azulejo plaque with blue outline and fleurons (holds the monogram)", place: [[129, "40510d2bee160563d7f0a35259f48560", "closing"]] },
];

/** Re-oriented original, cropped to its visible box. */
async function orientedOriginal(entry) {
  const src = path.join(HANDOFF, entry.from.handoff);
  let input = entry.from.keyWhite ? await whiteToAlpha(src) : await sharp(src).ensureAlpha().png().toBuffer();
  // `cropAs`: an open state drawn on the same canvas as its closed original takes the closed one's
  // crop, so the two stay registered (their own visible boxes differ where the doors swing).
  const b = await onBox(entry.from.cropAs ? await sharp(path.join(HANDOFF, entry.from.cropAs)).ensureAlpha().png().toBuffer() : input);
  let s = sharp(input).extract(b);
  if (entry.orient?.flip) s = s.flop();
  input = await s.png().toBuffer();
  if (entry.orient?.rot) input = await sharp(input).rotate(entry.orient.rot).png().toBuffer();
  return input;
}

/**
 * The open state, laid over the closed one inside the door opening only (`box`, fractions of
 * the image, read off the art), with a feathered edge: the frame and flowers outside stay
 * exactly the closed image. Where the open art is see-through (between the leaves) but the
 * closed art is opaque, the page colour fills in, so the closed leaves can't show through.
 */
const PAGE = [252, 252, 227];
async function openOverlay(openBuf, closedBuf, w, h, box) {
  const o = await sharp(openBuf).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  const c = await sharp(closedBuf).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  const [x0, x1, y0, y1] = [box.x * w, (box.x + box.w) * w, box.y * h, (box.y + box.h) * h].map(Math.round);
  const mask = Buffer.alloc(w * h);
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) mask[y * w + x] = 255;
  const feather = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).blur(Math.max(2, w / 80)).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(w * h * 4);
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    const ao = o[i + 3] / 255, ab = c[i + 3] / 255; // open over page colour (where closed is opaque)
    const a = ao + ab * (1 - ao);
    for (let k = 0; k < 3; k++) out[i + k] = a > 0 ? Math.round((o[i + k] * ao + PAGE[k] * ab * (1 - ao)) / a) : 0;
    out[i + 3] = Math.round(a * feather[p]);
  }
  return { buf: sharp(out, { raw: { width: w, height: h, channels: 4 } }), box };
}

/**
 * A whole-doorway open state, at the closed file's size, with its doorway (`box`, fractions of the
 * image) filled with the page colour where the closed doors were, as the overlaid doors are: the
 * staircase behind never shows through. Outside the box the outline stays its own.
 */
async function swapFill(openBuf, closedBuf, w, h, box) {
  const o = await sharp(openBuf).resize(w, h, { fit: "fill", kernel: "lanczos3" }).ensureAlpha().raw().toBuffer();
  const c = await sharp(closedBuf).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  const [x0, x1, y0, y1] = [box.x * w, (box.x + box.w) * w, box.y * h, (box.y + box.h) * h].map(Math.round);
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++)
    for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
      const i = (y * w + x) * 4;
      const ao = o[i + 3] / 255, ab = c[i + 3] / 255;
      const a = ao + ab * (1 - ao);
      if (a <= ao) continue;
      for (let k = 0; k < 3; k++) o[i + k] = Math.round((o[i + k] * ao + PAGE[k] * ab * (1 - ao)) / a);
      o[i + 3] = Math.round(a * 255);
    }
  return o;
}

/* ------------------------------------------------------ door layers (hinged doors) */

/** Square max (dilate) or min (erode) filter of radius r on a 0/1 mask, separable. */
function morph(m, w, h, r, dilate) {
  const pass = (src, horizontal) => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = dilate ? 0 : 1;
        for (let k = -r; k <= r; k++) {
          const xx = horizontal ? x + k : x, yy = horizontal ? y : y + k;
          const s = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : src[yy * w + xx];
          if (dilate ? s : !s) { v = dilate ? 1 : 0; break; }
        }
        out[y * w + x] = v;
      }
    return out;
  };
  return pass(pass(m, true), false);
}

/** Keeps the largest 4-connected component of a 0/1 mask. */
function largest(m, w, h) {
  const label = new Int32Array(w * h);
  let best = 0, bestSize = 0, n = 0;
  const stack = [];
  for (let p = 0; p < w * h; p++) {
    if (!m[p] || label[p]) continue;
    n++;
    let size = 0;
    stack.push(p);
    label[p] = n;
    while (stack.length) {
      const q = stack.pop();
      size++;
      const x = q % w, y = (q / w) | 0;
      for (const [xx, yy] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const r = yy * w + xx;
        if (m[r] && !label[r]) { label[r] = n; stack.push(r); }
      }
    }
    if (size > bestSize) { bestSize = size; best = n; }
  }
  const out = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) out[p] = label[p] === best ? 1 : 0;
  return out;
}

/** Fills the holes of a 0/1 mask (background not reachable from the image border). */
function fillHoles(m, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (!m[y * w + x]) stack.push(y * w + x);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) if (!m[y * w + x]) stack.push(y * w + x);
  while (stack.length) {
    const q = stack.pop();
    if (seen[q] || m[q]) continue;
    seen[q] = 1;
    const x = q % w, y = (q / w) | 0;
    if (x > 0) stack.push(q - 1);
    if (x < w - 1) stack.push(q + 1);
    if (y > 0) stack.push(q - w);
    if (y < h - 1) stack.push(q + w);
  }
  const out = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) out[p] = m[p] || !seen[p] ? 1 : 0;
  return out;
}

/**
 * Splits a closed doorway into its fixed architecture and its moving doors, so the doors can
 * swing on their hinges in CSS (perspective rotation) instead of crossfading:
 *  - the doorway: where the closed and open art differ inside `box` (the doors themselves:
 *    closed leaves against the open state's see-through opening or swung leaves), closed up,
 *    holes filled, largest piece kept;
 *  - `frame`: the closed art with the doorway cut out (architecture, flowers, steps);
 *  - `leaves`: the closed doors alone, cropped to the doorway (split at `seam` in CSS);
 *  - the open overlay, without the page colour in its opening: the doorway's interior layer
 *    shows through it.
 * frame + leaves recompose the closed art exactly (complementary alpha).
 */
async function doorLayers(entry, closedBuf, openBuf, w, h) {
  const c = await sharp(closedBuf).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  const o = await sharp(openBuf).resize(w, h, { fit: "fill", kernel: "lanczos3" }).ensureAlpha().raw().toBuffer();
  // The doorway's shape, measured off the closed art: a rectangle with an elliptical arch on top
  // (`spring` = where the arch meets the sides; equal to `top` for a square opening).
  const D = entry.doorway;
  const shape = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = y / h;
    if (fy < D.top || fy > D.bottom) continue;
    const half = fy >= D.spring ? D.w / 2 : (D.w / 2) * Math.sqrt(Math.max(0, 1 - ((D.spring - fy) / (D.spring - D.top)) ** 2));
    const cx = D.x + D.w / 2;
    for (let x = Math.max(0, Math.floor((cx - half) * w)); x < Math.min(w, Math.ceil((cx + half) * w)); x++) shape[y * w + x] = 1;
  }
  // Inside it, the doors are what differs between the closed and open art (the two share a
  // canvas): flowers, tassels and lamps hanging in front look the same in both and stay with
  // the frame, so they never swing with the doors.
  const T = entry.doorThreshold ?? 110;
  let m = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    if (!shape[p]) continue;
    const i = p * 4;
    if (c[i + 3] < 128) continue;
    const d = o[i + 3] < 128 ? 999 : Math.abs(c[i] - o[i]) + Math.abs(c[i + 1] - o[i + 1]) + Math.abs(c[i + 2] - o[i + 2]);
    if (d > T || entry.doorShapeOnly) m[p] = 1;
  }
  const r = Math.max(2, Math.round(w / 60));
  m = morph(morph(m, w, h, r, true), w, h, r, false);
  m = fillHoles(m, w, h);
  for (let p = 0; p < w * h; p++) m[p] &= shape[p];
  m = largest(m, w, h);

  const soft = await sharp(Buffer.from(m.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } }).blur(0.6).extractChannel(0).raw().toBuffer();
  const frame = Buffer.from(c);
  const leaves = Buffer.from(c);
  let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
  for (let p = 0; p < w * h; p++) {
    const a = c[p * 4 + 3], k = soft[p] / 255;
    frame[p * 4 + 3] = Math.round(a * (1 - k));
    leaves[p * 4 + 3] = Math.round(a * k);
    if (m[p]) {
      const x = p % w, y = (p / w) | 0;
      if (x < bx0) bx0 = x;
      if (x > bx1) bx1 = x;
      if (y < by0) by0 = y;
      if (y > by1) by1 = y;
    }
  }
  bx0 = Math.max(0, bx0 - 2); by0 = Math.max(0, by0 - 2); bx1 = Math.min(w - 1, bx1 + 2); by1 = Math.min(h - 1, by1 + 2);
  const lw = bx1 - bx0 + 1, lh = by1 - by0 + 1;
  // The seam between the two leaves: the doorway's centre line (`seam` overrides, as a fraction of the image).
  const seam = entry.seam ?? D.x + D.w / 2;
  return {
    frame: sharp(frame, { raw: { width: w, height: h, channels: 4 } }),
    leaves: sharp(leaves, { raw: { width: w, height: h, channels: 4 } }).extract({ left: bx0, top: by0, width: lw, height: lh }),
    leavesBox: { x: +(bx0 / w).toFixed(4), y: +(by0 / h).toFixed(4), w: +(lw / w).toFixed(4), h: +(lh / h).toFixed(4) },
    seam: +seam.toFixed(4),
    mask: m,
  };
}

/** The open state over the doorway, its opening left see-through (no page colour), feathered at `box`. */
async function openClear(openBuf, w, h, box) {
  const o = await sharp(openBuf).resize(w, h, { fit: "fill", kernel: "lanczos3" }).ensureAlpha().raw().toBuffer();
  const [x0, x1, y0, y1] = [box.x * w, (box.x + box.w) * w, box.y * h, (box.y + box.h) * h].map(Math.round);
  const mask = Buffer.alloc(w * h);
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) mask[y * w + x] = 255;
  const feather = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).blur(Math.max(2, w / 80)).extractChannel(0).raw().toBuffer();
  for (let p = 0; p < w * h; p++) o[p * 4 + 3] = Math.round((o[p * 4 + 3] * feather[p]) / 255);
  return sharp(o, { raw: { width: w, height: h, channels: 4 } });
}

async function stepArt() {
  // `--only=id,id`: rebuild just those files; every other entry keeps its file and manifest record.
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice(7).split(",")) : null;
  if (!only) for (const dir of new Set(ASSETS.map((a) => a.file.split("/")[0]))) rmSync(path.join(OUT, dir), { recursive: true, force: true });
  const manifest = [];
  const built = new Map();
  for (const entry of ASSETS) {
    const keep = only && !only.has(entry.id) && previous.find((p) => p.id === entry.id);
    // Kept: only what a rebuilt open state needs from its closed partner (pixels and size).
    if (keep && !ASSETS.some((e) => only.has(e.id) && e.openOf === entry.id)) {
      manifest.push({ ...keep, ...(entry.pairedAssetId && { pairedAssetId: entry.pairedAssetId }) });
      continue;
    }
    const placements = [];
    for (const [i, name, artboard, extra] of entry.place) placements.push(await placementOf(i, name, artboard, extra));
    const ref = placements[0] ?? manifest.find((m) => m.id === entry.openOf)?.placements[0];
    const outFile = path.join(OUT, entry.file);
    mkdirSync(path.dirname(outFile), { recursive: true });

    let input;
    if (entry.from.psd !== undefined) {
      const l = psdMeta.layers.find((x) => x.i === entry.from.psd);
      const file = path.join(PSD_OUT, l.file);
      input = entry.from.keyWhite ? await whiteToAlpha(file) : await sharp(file).png().toBuffer();
      input = await sharp(input).extract(await onBox(input)).png().toBuffer();
    } else input = await orientedOriginal(entry);

    const meta = await sharp(input).metadata();
    // Output size: the PSD placement's aspect (or the original's), K× the PSD size, never upscaled.
    const aspect = entry.fit === "fill" ? ref.w / ref.h : meta.width / meta.height;
    const refW = Math.max(ref.w, ...placements.map((p) => p.w));
    let w = Math.min(Math.round(refW * K), entry.fit === "fill" ? Math.round(Math.max(meta.width, meta.height * aspect)) : meta.width);
    let h = Math.round(w / aspect);
    let extraMeta = {};
    let s = sharp(input).resize(w, h, { fit: "fill", kernel: "lanczos3" });

    if (entry.maskFrom !== undefined) {
      // Bake the PSD layer mask (it trims the palm where it would show past the balcony).
      const l = psdMeta.layers.find((x) => x.i === entry.maskFrom);
      const lb = await onBox(path.join(PSD_OUT, l.file));
      const vis = { x: l.left + lb.left, y: l.top + lb.top };
      const m = l.mask;
      const scale = w / lb.width;
      const maskImg = await sharp(path.join(PSD_OUT, l.maskFile)).extractChannel(0).resize(Math.round((m.right - m.left) * scale), Math.round((m.bottom - m.top) * scale)).raw().toBuffer({ resolveWithObject: true });
      const rgba = await s.ensureAlpha().raw().toBuffer();
      const ox = Math.round((m.left - vis.x) * scale), oy = Math.round((m.top - vis.y) * scale);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const mx = x - ox, my = y - oy;
          const v = mx >= 0 && my >= 0 && mx < maskImg.info.width && my < maskImg.info.height ? maskImg.data[my * maskImg.info.width + mx] : m.defaultColor;
          const i = (y * w + x) * 4 + 3;
          rgba[i] = Math.round((rgba[i] * v) / 255);
        }
      s = sharp(rgba, { raw: { width: w, height: h, channels: 4 } });
    }

    if (entry.fillInterior) {
      // The handoff's plaque is an outline; the PSD shows it glazed white inside (it carries the monogram).
      s = sharp(await fillInterior(await s.ensureAlpha().raw().toBuffer(), w, h), { raw: { width: w, height: h, channels: 4 } });
    }

    if (entry.openOf && entry.swap) {
      // A whole-doorway open state (redrawn, so its outline differs a little from the closed
      // one's): the same canvas and size as the closed file; the closed art fades out beneath it.
      const closed = built.get(entry.openOf);
      w = closed.w;
      h = closed.h;
      s = sharp(await swapFill(input, closed.input, w, h, entry.fillBox), { raw: { width: w, height: h, channels: 4 } });
      extraMeta = { openingBox: { x: 0, y: 0, w: 1, h: 1 }, swap: true };
    } else if (entry.openOf) {
      const closed = built.get(entry.openOf);
      w = closed.w;
      h = closed.h;
      const o = await openOverlay(input, closed.input, w, h, entry.openingBox);
      s = o.buf;
      extraMeta = { openingBox: o.box };
    }

    if (keep) {
      built.set(entry.id, { input, w, h, file: entry.file });
      manifest.push({ ...keep, ...(entry.pairedAssetId && { pairedAssetId: entry.pairedAssetId }) });
      continue;
    }
    if (entry.openOf) {
      // Hinged doors: the frame, the leaves, and the open state with a see-through opening.
      const closed = built.get(entry.openOf);
      const L = await doorLayers(entry, closed.input, input, w, h);
      const base = (suffix) => `${path.dirname(closed.file)}/${path.basename(closed.file).replace(/-(closed|door)\.webp$/, "")}-${suffix}.webp`;
      const frameFile = base("frame");
      const leavesFile = base("leaves");
      await webp(L.frame, path.join(OUT, frameFile));
      await webp(L.leaves, path.join(OUT, leavesFile));
      if (!entry.swap) s = await openClear(input, w, h, entry.openingBox);
      const lm = await sharp(path.join(OUT, leavesFile)).metadata();
      extraMeta = {
        ...extraMeta,
        layers: { frame: frameFile, leaves: leavesFile, leavesWidth: lm.width, leavesHeight: lm.height, leavesBox: L.leavesBox, seam: L.seam },
      };
      console.log(`art: ${frameFile.padEnd(62)} + leaves ${lm.width}×${lm.height} at ${JSON.stringify(L.leavesBox)} seam ${L.seam}`);
    }
    await webp(s, outFile);
    built.set(entry.id, { input, w, h, file: entry.file });
    const fileMeta = await sharp(outFile).metadata();
    manifest.push({
      id: entry.id,
      originalFilename: entry.from.handoff ?? `Port-Goa - Invite.psd › ${psdMeta.layers.find((x) => x.i === entry.from.psd).path}`,
      filename: path.basename(entry.file),
      path: entry.file,
      description: entry.description,
      section: entry.section,
      category: entry.category,
      width: fileMeta.width,
      height: fileMeta.height,
      bytes: statSync(outFile).size,
      transparent: !!fileMeta.hasAlpha,
      ...(entry.state && { state: entry.state }),
      ...(entry.pairedAssetId && { pairedAssetId: entry.pairedAssetId }),
      decorative: !entry.informative,
      ...(entry.orient && { orientation: entry.orient }),
      ...extraMeta,
      placements,
    });
    console.log(`art: ${entry.file.padEnd(62)} ${fileMeta.width}×${fileMeta.height}  ${(statSync(outFile).size / 1024).toFixed(0)} KB`);
  }
  return manifest;
}

/* ------------------------------------------------------------- step: video */

/*
 * The intro: the original's first 15 s (shutters → curtains → through the window →
 * villa and palms → the birds bring the name frame, settled by ~11.5 s).
 * The loop: 15–24 s of the settled scene, its last 2 s cross-dissolved into 13–15 s,
 * so loop end → loop start, and intro end → loop start, are both continuous.
 */
/*
 * The film's colour grade, applied once to the whole continuous stream (so the intro, the loop,
 * the loop's cross-dissolved seam and both posters are graded identically), then a 1.5×
 * Lanczos upscale to 1080 × 1920 with a light luma-only sharpen for the bead edges.
 *  - eq + curves: a little contrast and exposure; mids lifted, shadows held, highlights rolled
 *    off below clipping (the nameplate and sky stay detailed).
 *  - huesaturation, per colour range only, so the white curtains stay neutral:
 *    blue +0.18 and slightly deeper (shutters, tiles, birds); cyan −0.5 saturation, +0.26
 *    intensity (the sky: lighter, so the words over it read; asked for on 2026-12-02);
 *    yellow +0.13, nudged warmer (the gold architecture); red/magenta +0.22 (bougainvillea and
 *    geraniums); green +0.14 (palms and garden).
 * Measured on reference frames: shutter saturation 0.73 → 0.78; the sky behind the verse
 * saturation 0.65 → 0.39 and contrast with the cobalt ink 5.2 → 6.9 (behind the invitation
 * lines 8.0); curtains still white (saturation 0.10).
 */
const GRADE = [
  "eq=contrast=1.06:brightness=0.006:saturation=1.04",
  "curves=master='0/0 0.15/0.135 0.5/0.512 0.8/0.826 0.94/0.948 1/1'",
  "huesaturation=colors=b:saturation=0.18:intensity=-0.015:strength=1.3",
  // The sky: paler and airier (not more saturated), so the cobalt words over it read clearly.
  "huesaturation=colors=c:saturation=-0.5:intensity=0.26:strength=1.7",
  "huesaturation=colors=y:saturation=0.13:hue=-4:strength=1.2",
  "huesaturation=colors=r+m:saturation=0.22:strength=1.3",
  "huesaturation=colors=g:saturation=0.14:strength=1.2",
  "scale=1080:1920:flags=lanczos+accurate_rnd+full_chroma_int",
  "unsharp=5:5:0.28:5:5:0",
].join(",");
const FILM = { width: 1080, height: 1920 };

function stepVideo() {
  const src = path.join(HANDOFF, "portuguese-intro.mp4");
  const dir = path.join(OUT, "videos");
  mkdirSync(dir, { recursive: true });
  mkdirSync(path.join(OUT, "hero"), { recursive: true });
  const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
  // One continuous encode (intro, then the loop body, then its cross-dissolved tail) with a
  // keyframe forced at 15 s, split there without re-encoding: both sides of the hand-off come
  // from the same encode, so the switch is as smooth as ordinary playback.
  const full = path.join(PSD_OUT, "tmp-full.mp4");
  ff([
    "-i", src,
    "-filter_complex",
    `[0:v]split[s1][s2];[s1]trim=start=0:end=22,setpts=PTS-STARTPTS[a];[0:v]trim=start=22:end=24,setpts=PTS-STARTPTS[t];[s2]trim=start=13:end=15,setpts=PTS-STARTPTS[b];[t][b]blend=all_expr='A*(1-T/2)+B*(T/2)'[x];[a][x]concat=n=2:v=1,${GRADE}[out]`,
    "-map", "[out]",
    // CRF 28 at 1080p: indistinguishable from lossless at 2× zoom on the beadwork; ~4.6 MB for 15 s.
    "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", "28",
    "-force_key_frames", "0,15", "-x264-params", "keyint=900:min-keyint=1:scenecut=0", "-an",
    full,
  ]);
  ff(["-i", full, "-frames:v", "450", "-c", "copy", "-movflags", "+faststart", path.join(dir, "hero-intro-15s.mp4")]);
  ff(["-ss", "15", "-i", full, "-c", "copy", "-movflags", "+faststart", path.join(dir, "hero-ambient-loop.mp4")]);
  rmSync(full);
  // Posters, from the graded films: the intro's first frame (shutters closed) and the loop's
  // first frame (the settled hero), so the stills match the films exactly.
  const tmp = path.join(PSD_OUT, "tmp-frame.png");
  ff(["-i", path.join(dir, "hero-intro-15s.mp4"), "-frames:v", "1", tmp]);
  return (async () => {
    await webp(sharp(tmp), path.join(OUT, "hero/hero-intro-poster.webp"), 82);
    ff(["-i", path.join(dir, "hero-ambient-loop.mp4"), "-frames:v", "1", tmp]);
    await webp(sharp(tmp), path.join(OUT, "hero/hero-video-poster.webp"), 82);
    rmSync(tmp);
    const v = (id, file, description, extra = {}) => ({ id, originalFilename: "portuguese-intro.mp4", filename: path.basename(file), path: file, description, section: "hero", category: file.endsWith(".mp4") ? "video" : "poster", width: FILM.width, height: FILM.height, bytes: statSync(path.join(OUT, file)).size, transparent: false, decorative: true, ...extra, placements: [{ artboard: "hero", x: 0, y: 0, w: 720, h: 1280 }] });
    return [
      v("hero-intro-15s", "videos/hero-intro-15s.mp4", "Intro: blue shutters open, curtains part, through the window to the beaded villa; two birds bring the name frame (0–15 s of the original, colour-graded, 1080 × 1920, H.264)", { durationSeconds: 15, plays: "once" }),
      v("hero-ambient-loop", "videos/hero-ambient-loop.mp4", "The settled hero scene breathing (palms, curtains, birds), 9 s, seamless loop; continues from the intro's last frame", { durationSeconds: 9, plays: "loop", pairedAssetId: "hero-intro-15s" }),
      v("hero-intro-poster", "hero/hero-intro-poster.webp", "First frame of the intro: closed blue shutters (poster while the intro loads)"),
      v("hero-video-poster", "hero/hero-video-poster.webp", "The settled hero scene: sky, curtains, birds and name frame, villa and palms (static fallback and reduced-motion hero)"),
    ];
  })();
}

/* -------------------------------------------------------------------- run */

const steps = process.argv.slice(2);
const want = (s) => !steps.length || steps.includes(s);

if (want("psd")) await stepPsd();
if (!existsSync(path.join(PSD_OUT, "layers.json"))) throw new Error('Run the "psd" step first.');
psdMeta = JSON.parse(readFileSync(path.join(PSD_OUT, "layers.json"), "utf8"));

const previous = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")).assets : [];
let art = previous.filter((a) => a.category !== "video" && a.category !== "poster");
let video = previous.filter((a) => a.category === "video" || a.category === "poster");
if (want("art")) art = await stepArt();
if (want("video")) video = await stepVideo();

if (want("art") || want("video")) {
  const assets = [...video, ...art];
  writeFileSync(
    MANIFEST,
    JSON.stringify(
      {
        theme: "portuguese",
        version: 3,
        generatedBy: "scripts/design-assets/portuguese-v3.mjs",
        basePath: "/designs/portuguese/v3/",
        units: "PSD pixels; each artboard is 720 wide (hero 720×1280, main 720×5178, closing 720×2993)",
        originals: "design-sources/portuguese/handoff/ (git-ignored, kept unmodified)",
        assets,
      },
      null,
      1,
    ) + "\n",
  );
  console.log(`manifest: ${assets.length} assets → ${path.relative(ROOT, MANIFEST)}`);
}
