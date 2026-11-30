#!/usr/bin/env node
/*
 * Splits the Royal Luxury v2 hero plate (hero.webp, the Photoshop composite)
 * into layers the hero animates separately:
 *
 *   hero-paper.webp              the plate without its lace: deckle-edged ivory
 *                                paper on burgundy, emboss slightly deepened
 *   hero-lace-top.webp           the top lace band, RGBA
 *   hero-lace-bottom.webp        the bottom lace band, RGBA
 *   hero-lace/top-stitch.webp    per pixel, when the stitching reaches it (0–255),
 *   hero-lace/bottom-stitch.webp measured along the lace itself, so the reveal
 *                                follows the curves of the embroidery
 *   hero-lace/top-sheen.webp     alpha = the lit threads, where highlights may
 *   hero-lace/bottom-sheen.webp  travel (not the lace's shadow or gaps)
 *   src/designs/royal-luxury/v2/hero-lace.generated.ts   the bands' boxes
 *
 *   node scripts/design-assets/hero-lace.mjs
 *
 * Paper + lace layers composite back to hero.webp exactly where nothing moves
 * (the lace colours are un-mixed against the new paper), so the finished hero
 * is the designer's composite, pixel for pixel, apart from the deeper emboss.
 *
 * The paper and lace files have colour, so colourway.mjs recolours them with
 * the rest. The stitch and sheen maps are colour-free: every colourway uses
 * Cherry red's (they live in a subfolder that colourway.mjs doesn't copy).
 * Run this before colourway.mjs.
 */
import path from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DIR = path.join(ROOT, "public/designs/royal-luxury/v2");
const MAPS = path.join(DIR, "hero-lace");

/**
 * Bands, in plate pixels. `seed`: the edge the stitching starts from (top runs
 * left to right, bottom right to left, so the two answer each other).
 * `flower`: the lace medallion, which blooms from its heart when the stitching
 * reaches it, and breathes on the finished page.
 */
const BANDS = {
  top: { rows: [0, 470], seed: "left", flower: { cx: 527, cy: 232, r: 108 } },
  bottom: { rows: [840, 1290], seed: "right", flower: { cx: 192, cy: 1068, r: 116 } },
};

/* --------------------------------------------------------------- helpers */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Separable box blur (edges reflected), radius r. */
function boxBlur(src, w, h, r) {
  if (r < 1) return Float32Array.from(src);
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const n = 2 * r + 1;
  const reflect = (i, len) => (i < 0 ? -i - 1 : i >= len ? 2 * len - i - 1 : i);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[row + reflect(k, w)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / n;
      acc += src[row + reflect(x + r + 1, w)] - src[row + reflect(x - r, w)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[reflect(k, h) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / n;
      acc += tmp[reflect(y + r + 1, h) * w + x] - tmp[reflect(y - r, h) * w + x];
    }
  }
  return out;
}

/** Gaussian blur (three box passes). */
function blur(src, w, h, sigma) {
  if (sigma <= 0) return Float32Array.from(src);
  const r = Math.max(1, Math.round(Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2 - 0.5));
  return boxBlur(boxBlur(boxBlur(src, w, h, r), w, h, r), w, h, r);
}

/** Masked average at several scales: fills holes in `mask` from what's around them. */
function normalisedBlur(values, mask, w, h, sigmas) {
  const out = new Float32Array(w * h).fill(NaN);
  for (const s of sigmas) {
    const num = blur(values.map((v, i) => v * mask[i]), w, h, s);
    const den = blur(mask, w, h, s);
    for (let i = 0; i < out.length; i++) if (Number.isNaN(out[i]) && den[i] > 0.02) out[i] = num[i] / den[i];
  }
  const mean = values.reduce((a, v, i) => a + v * mask[i], 0) / Math.max(1, mask.reduce((a, v) => a + v, 0));
  return out.map((v) => (Number.isNaN(v) ? mean : v));
}

/** Binary dilation by a square of radius r. */
function dilate(mask, w, h, r) {
  const b = boxBlur(mask, w, h, r);
  return b.map((v) => (v > 1e-4 ? 1 : 0));
}

/** 1-D running max/min (edges reflected) then a gaussian, for the deckle curves. */
function smoothCurve(ys, win, sigma, pick) {
  const n = ys.length;
  const at = (i) => ys[i < 0 ? -i - 1 : i >= n ? 2 * n - i - 1 : i];
  const picked = ys.map((_, i) => {
    let v = at(i);
    for (let k = -win; k <= win; k++) v = pick(v, at(i + k));
    return v;
  });
  const out = new Float32Array(n);
  const r = Math.ceil(sigma * 3);
  for (let i = 0; i < n; i++) {
    let acc = 0;
    let wsum = 0;
    for (let k = -r; k <= r; k++) {
      const wt = Math.exp(-(k * k) / (2 * sigma * sigma));
      const j = i + k;
      acc += wt * picked[j < 0 ? -j - 1 : j >= n ? 2 * n - j - 1 : j];
      wsum += wt;
    }
    out[i] = acc / wsum;
  }
  return out;
}

/** Geodesic distance from `seeds` with per-pixel `cost` (8-connected Dijkstra). */
function geodesic(cost, seeds, w, h) {
  const dist = new Float64Array(w * h).fill(Infinity);
  const heap = [];
  const push = (d, i) => {
    heap.push([d, i]);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1;
        const r = l + 1;
        let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  for (const i of seeds) {
    dist[i] = 0;
    push(0, i);
  }
  const steps = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
  ];
  while (heap.length) {
    const [d, i] = pop();
    if (d > dist[i]) continue;
    const x = i % w;
    const y = (i / w) | 0;
    for (const [dx, dy, len] of steps) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      const nd = d + len * 0.5 * (cost[i] + cost[j]);
      if (nd < dist[j]) {
        dist[j] = nd;
        push(nd, j);
      }
    }
  }
  return dist;
}

const percentile = (arr, p) => {
  const s = Float64Array.from(arr).sort();
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};

/* ------------------------------------------------------------------ main */

const { data, info } = await sharp(path.join(DIR, "hero.webp")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const N = W * H;
const ch = (c) => Float32Array.from({ length: N }, (_, i) => data[i * 3 + c]);
const I = [ch(0), ch(1), ch(2)];
const [R, G, B] = I;
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

// 1. Burgundy, and the paper's deckled edges: just below/above the lowest
//    burgundy that shows through the lace in each column.
const burg = new Float32Array(N);
for (let i = 0; i < N; i++) burg[i] = R[i] > 40 && G[i] < 50 && R[i] - G[i] > 35 ? 1 : 0;

const topBurg = Array.from({ length: W }, (_, x) => {
  let yb = 0;
  for (let y = 0; y < 220; y++) if (burg[y * W + x]) yb = y;
  return yb;
});
const bottomBurg = Array.from({ length: W }, (_, x) => {
  let yb = H - 1;
  for (let y = H - 1; y > 1060; y--) if (burg[y * W + x]) yb = y;
  return yb;
});
// A gentle deckle, not every gap: burgundy deeper than this shows through the lace layer instead.
const median = (ys, win) =>
  ys.map((_, i) => {
    const w = [];
    for (let k = -win; k <= win; k++) {
      const j = i + k;
      w.push(ys[j < 0 ? -j - 1 : j >= ys.length ? 2 * ys.length - j - 1 : j]);
    }
    return w.sort((a, b) => a - b)[Math.floor(w.length * 0.45)];
  });
const topEdge = smoothCurve(median(topBurg, 48), 0, 30, Math.max).map((v) => v + 2);
const bottomEdge = smoothCurve(median(bottomBurg.map((v) => -v), 48).map((v) => -v), 0, 30, Math.min).map((v) => v - 2);

/** 1 on paper, 0 on burgundy, with a 1.2px anti-aliased deckle. */
const paperRegion = new Float32Array(N);
const edgeDist = new Float32Array(N); // signed distance to the nearer edge, + inside paper
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const d = Math.min(y - topEdge[x], bottomEdge[x] - y);
    edgeDist[y * W + x] = d;
    paperRegion[y * W + x] = smoothstep(-0.6, 0.6, d);
  }

const inBands = new Float32Array(N);
for (const { rows } of Object.values(BANDS)) for (let y = rows[0]; y < rows[1]; y++) for (let x = 0; x < W; x++) inBands[y * W + x] = 1;

// 2. Lace: white thread anywhere, or anything that isn't plain paper / plain burgundy.
const white = new Float32Array(N);
for (let i = 0; i < N; i++) white[i] = Math.min(R[i], G[i], B[i]) > 232 && R[i] - B[i] < 14 ? 1 : 0;

/** Robust least-squares fit of a smooth 2-D polynomial (degree 4) to `values` where `mask`. */
function polyLight(values, mask) {
  const terms = [];
  for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) terms.push([a, b]);
  const basis = (x, y) => {
    const u = (x / W) * 2 - 1;
    const v = (y / H) * 2 - 1;
    return terms.map(([a, b]) => u ** a * v ** b);
  };
  const samples = [];
  for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (mask[y * W + x]) samples.push([x, y, basis(x, y)]);
  let keep = samples.map(() => true);
  let coef = new Array(terms.length).fill(0);
  for (let iter = 0; iter < 3; iter++) {
    const n = terms.length;
    const A = Array.from({ length: n }, () => new Float64Array(n + 1));
    samples.forEach(([x, y, f], s) => {
      if (!keep[s]) return;
      const t = values[y * W + x];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) A[r][c] += f[r] * f[c];
        A[r][n] += f[r] * t;
      }
    });
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const m = A[r][c] / A[c][c];
        for (let k = c; k <= n; k++) A[r][k] -= m * A[c][k];
      }
    }
    coef = A.map((row, r) => row[n] / row[r]);
    keep = samples.map(([x, y, f]) => Math.abs(f.reduce((acc, v, k) => acc + v * coef[k], 0) - values[y * W + x]) < 9);
  }
  // Never darker or brighter than the paper actually gets: no extrapolated falloff under dense lace.
  const seen = samples.filter((_, s) => keep[s]).map(([x, y]) => values[y * W + x]).sort((a, b) => a - b);
  const lo = seen[Math.floor(seen.length * 0.03)];
  const hi = seen[Math.floor(seen.length * 0.995)];
  const out = new Float32Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) out[y * W + x] = clamp(basis(x, y).reduce((acc, v, k) => acc + v * coef[k], 0), lo, hi);
  return out;
}

/** Thread is white; its shading and shadow count only right next to thread (so the paper's emboss doesn't). */
function detectLace(paperLight, burgLight) {
  const nearThread = dilate(white, W, H, 12);
  const lace = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (!inBands[i]) continue;
    const onPaper = paperRegion[i] > 0.5;
    const ref = onPaper ? paperLight : burgLight;
    const dev = Math.max(Math.abs(R[i] - ref[0][i]), Math.abs(G[i] - ref[1][i]), Math.abs(B[i] - ref[2][i]));
    lace[i] = white[i] || (nearThread[i] && dev > (onPaper ? 17 : 20)) || (!onPaper && !burg[i]) ? 1 : 0;
  }
  return lace;
}

let lace = Float32Array.from(white).map((v, i) => (inBands[i] ? v : 0));
let paperLight;
let burgLight;
for (let pass = 0; pass < 2; pass++) {
  const near = dilate(lace, W, H, pass === 0 ? 10 : 4);
  const paperMask = paperRegion.map((p, i) => (p > 0.99 && !burg[i] && !near[i] ? 1 : 0));
  const burgMask = burg.map((b, i) => (b && paperRegion[i] < 0.01 && !near[i] ? 1 : 0));
  paperLight = I.map((c) => polyLight(c, paperMask));
  burgLight = I.map((c) => normalisedBlur(c, burgMask, W, H, [10, 24, 60]));
  lace = detectLace(paperLight, burgLight);
}

// 3. The paper under the lace: the plate's own paper where it shows, and
//    where the lace hid it, emboss borrowed from clean paper 430px away
//    (same column), re-lit to this spot.
const covered = blur(dilate(lace, W, H, 4), W, H, 2);
const SHIFT = 430;
const paper = I.map((c, k) => {
  const L = paperLight[k];
  const out = new Float32Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const sy = y < H / 2 ? y + SHIFT : y - SHIFT;
      const j = sy * W + x;
      const borrowed = covered[j] < 0.02 ? (c[j] / L[j]) * L[i] : L[i];
      out[i] = c[i] * (1 - covered[i]) + borrowed * covered[i];
    }
  return out;
});

const paperPlain = paper.map((c) => Float32Array.from(c));

// Deeper emboss: a gentle lift of the paper's mid-frequency relief, lit from the top left.
{
  const l = Float32Array.from({ length: N }, (_, i) => lum(paper[0][i], paper[1][i], paper[2][i]));
  const fine = blur(l, W, H, 1.1);
  const coarse = blur(l, W, H, 9);
  const relief = blur(l, W, H, 2.2);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const band = fine[i] - coarse[i];
      const light = -(relief[i + 1] - relief[i - 1] + relief[i + W] - relief[i - W]) * 0.5; // top-left light
      const add = (0.32 * band + 0.55 * light) * paperRegion[i] * smoothstep(2, 10, edgeDist[i]);
      for (let k = 0; k < 3; k++) paper[k][i] += add;
    }
}

// 4. The base plate: paper on burgundy, the card casting a soft shadow on the velvet.
const plate = (paper) => [0, 1, 2].map((k) => {
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = edgeDist[i];
    const shadow = d < 0 ? 1 - 0.32 * Math.exp(d / 4.5) : 1;
    const curl = d > 0 ? 1 - 0.035 * Math.exp(-d / 8) : 1;
    const p = paperRegion[i];
    out[i] = clamp(paper[k][i] * curl * p + burgLight[k][i] * shadow * (1 - p), 0, 255);
  }
  return out;
});
const base = plate(paper);
/** Without the deeper emboss: what the lace is told apart from. */
const basePlain = plate(paperPlain);

// 5. Lace alpha: everything that differs from the base, closed and feathered;
//    colours un-mixed so paper + lace == the original composite.
let alpha = new Float32Array(N);
for (let i = 0; i < N; i++) {
  if (!inBands[i]) continue;
  const d = Math.max(Math.abs(R[i] - basePlain[0][i]), Math.abs(G[i] - basePlain[1][i]), Math.abs(B[i] - basePlain[2][i]));
  alpha[i] = Math.max(smoothstep(6, 26, d), lace[i]);
}
alpha = blur(dilate(alpha.map((a) => (a > 0.5 ? 1 : 0)), W, H, 1), W, H, 0.8).map((v, i) => Math.max(v, alpha[i]) * inBands[i]);

const fg = [0, 1, 2].map((k) =>
  Float32Array.from({ length: N }, (_, i) => (alpha[i] > 0.003 ? clamp((I[k][i] - (1 - alpha[i]) * base[k][i]) / alpha[i], 0, 255) : 255)),
);

// Report how exactly the layers recompose the plate.
{
  let max = 0;
  let sum = 0;
  for (let i = 0; i < N; i++)
    for (let k = 0; k < 3; k++) {
      const e = Math.abs(fg[k][i] * alpha[i] + base[k][i] * (1 - alpha[i]) - I[k][i]);
      if (inBands[i]) {
        max = Math.max(max, e);
        sum += e;
      }
    }
  console.log(`recomposition in the lace bands: mean ${(sum / (3 * inBands.reduce((a, v) => a + v, 0))).toFixed(2)}, max ${max.toFixed(1)} (0–255)`);
}

// 6. Sheen: bright, neutral thread only.
const sheen = blur(
  Float32Array.from({ length: N }, (_, i) => smoothstep(222, 248, Math.min(R[i], G[i], B[i])) * smoothstep(20, 10, R[i] - B[i]) * smoothstep(0.6, 0.95, alpha[i])),
  W,
  H,
  0.6,
);

/* ---------------------------------------------------------------- output */

mkdirSync(MAPS, { recursive: true });
const u8 = (arr) => Uint8Array.from(arr, (v) => clamp(Math.round(v), 0, 255));
const webp = { quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true };

{
  const rgb = new Uint8Array(N * 3);
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = clamp(Math.round(base[k][i]), 0, 255);
  await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 88, effort: 6, smartSubsample: true }).toFile(path.join(DIR, "hero-paper.webp"));
}

const report = {};
for (const [name, band] of Object.entries(BANDS)) {
  // Crop to the rows that actually hold lace.
  let y0 = band.rows[1];
  let y1 = band.rows[0];
  for (let y = band.rows[0]; y < band.rows[1]; y++)
    for (let x = 0; x < W; x++)
      if (alpha[y * W + x] > 0.01) {
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  y0 = Math.max(0, y0 - 2);
  y1 = Math.min(H, y1 + 3);
  const h = y1 - y0;

  const rgba = new Uint8Array(W * h * 4);
  const sheenA = new Uint8Array(W * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < W; x++) {
      const i = (y + y0) * W + x;
      const o = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) rgba[o + k] = clamp(Math.round(fg[k][i]), 0, 255);
      rgba[o + 3] = clamp(Math.round(alpha[i] * 255), 0, 255);
      sheenA[o] = sheenA[o + 1] = sheenA[o + 2] = 255;
      sheenA[o + 3] = clamp(Math.round(sheen[i] * 255), 0, 255);
    }
  await sharp(rgba, { raw: { width: W, height: h, channels: 4 } }).webp(webp).toFile(path.join(DIR, `hero-lace-${name}.webp`));
  await sharp(sheenA, { raw: { width: W, height: h, channels: 4 } }).webp({ quality: 60, alphaQuality: 70, effort: 6 }).toFile(path.join(MAPS, `${name}-sheen.webp`));

  // Stitch order: geodesic distance through the lace from the band's seed edge.
  const a = alpha.subarray(y0 * W, y1 * W);
  const strong = dilate(Float32Array.from(a, (v) => (v > 0.35 ? 1 : 0)), W, h, 2);
  const cost = Float32Array.from(strong, (s) => (s ? 1 : 14));
  const seedX = band.seed === "left" ? [0, 1, 2] : [W - 3, W - 2, W - 1];
  const seeds = [];
  for (let y = 0; y < h; y++) for (const x of seedX) if (a[y * W + x] > 0.35) seeds.push(y * W + x);
  const dist = geodesic(cost, seeds, W, h);
  const laceDist = [];
  for (let i = 0; i < dist.length; i++) if (a[i] > 0.05 && Number.isFinite(dist[i])) laceDist.push(dist[i]);
  const far = percentile(laceDist, 0.995);
  const order = Float32Array.from(dist, (d) => clamp((Number.isFinite(d) ? d : far) / far, 0, 1));
  // The medallion blooms from its heart: petals open outward from when the stitching first touches it.
  {
    const { cx, cy, r } = band.flower;
    let touch = 1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < W; x++) if (Math.hypot(x - cx, y + y0 - cy) < r && a[y * W + x] > 0.35) touch = Math.min(touch, order[y * W + x]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - cx, y + y0 - cy) / r;
        const wgt = smoothstep(1.15, 0.8, d);
        const i = y * W + x;
        order[i] = order[i] * (1 - wgt) + (touch + 0.06 + 0.24 * d) * wgt;
      }
  }
  const t = blur(order.map((v) => clamp(v, 0, 1) * 255), W, h, 1.2);
  await sharp(u8(t), { raw: { width: W, height: h, channels: 1 } }).webp({ lossless: true, effort: 6 }).toFile(path.join(MAPS, `${name}-stitch.webp`));

  report[name] = { y: y0, h, flower: band.flower };
}

// The bands' boxes, for the theme (plate px).
writeFileSync(
  path.join(ROOT, "src/designs/royal-luxury/v2/hero-lace.generated.ts"),
  `// Generated by scripts/design-assets/hero-lace.mjs. Do not edit.\n` +
    `// Where each lace band sits on the 720×${H} hero plate, and its medallion.\n\n` +
    `export const heroLaceBands = {\n` +
    Object.entries(report)
      .map(([k, b]) => `  ${k}: { y: ${b.y}, h: ${b.h}, flower: { cx: ${b.flower.cx}, cy: ${b.flower.cy}, r: ${b.flower.r} } },\n`)
      .join("") +
    `} as const;\n`,
);
console.log("bands (plate px):", JSON.stringify(report));
