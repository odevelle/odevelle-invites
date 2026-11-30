"use client";

import { useEffect, useRef, useState } from "react";

/*
 * The hero lace, stitched into place.
 *
 * The finished lace is plain server-rendered <img>s (see HeroLace). This
 * island hides them, draws the same pixels into a WebGL canvas while a
 * "stitch order" map (scripts/design-assets/hero-lace.mjs) is revealed along
 * the curves of the embroidery, with a faint champagne glow at the needle,
 * then shows the <img>s again and drops the canvas and its GPU context.
 *
 * State lives on the band element as `data-lace`, which theme.css reads:
 *   (absent)   no JS yet: CSS shows the lace after a few seconds regardless
 *   armed      hydrated, waiting for the hero to be revealed
 *   stitching  the canvas is drawing
 *   done       the <img>s are back; ambient motion may start
 *   fallback   no WebGL (or it failed): CSS wipes the <img>s in instead
 * Reduced motion never reaches this: CSS shows the lace from the start.
 */

export type LaceStitchProps = {
  /** URL of the band's stitch-order map (grey: 0 = first stitch, 255 = last). */
  stitchSrc: string;
  /** Delay after the hero is revealed, and length of the stitching, in ms. */
  delay: number;
  duration: number;
};

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/*
 * Device-pixel space throughout: the textures are drawn at exactly the band's
 * on-screen size, so one texel is one pixel and the result matches the <img>.
 * Canvas x is offset from the band's left edge; beyond the band (wide screens)
 * the lace is mirrored, as the CSS copies are.
 */
const FRAGMENT = `
precision mediump float;
uniform sampler2D uLace;
uniform sampler2D uStitch;
uniform vec2 uSize;     // band size, device px
uniform float uOffset;  // canvas x of the band's left edge, device px
uniform float uT;       // 0 → 1
const float SOFT = 0.075;
const vec3 CHAMPAGNE = vec3(1.0, 0.9, 0.74);
void main() {
  float x = gl_FragCoord.x - uOffset;
  if (x < 0.0) x = -x;
  else if (x > uSize.x) x = 2.0 * uSize.x - x;
  vec2 uv = vec2(x / uSize.x, 1.0 - gl_FragCoord.y / uSize.y);
  vec4 lace = texture2D(uLace, uv);          // premultiplied
  float order = texture2D(uStitch, uv).r;
  float front = uT * (1.0 + SOFT);
  float shown = smoothstep(order, order + SOFT, front);
  float needle = shown * (1.0 - shown) * 4.0;
  vec3 rgb = mix(lace.rgb, CHAMPAGNE * lace.a, 0.32 * needle);
  gl_FragColor = vec4(rgb, lace.a) * shown;
}
`;

const easeInk = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2) * 0.35 + t * 0.65;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** The image redrawn at exactly w×h device pixels (the browser's own high-quality scaling). */
function scaled(img: CanvasImageSource, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  return c;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const s = gl.createShader(type);
  if (!s) throw new Error("shader");
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}

function texture(gl: WebGLRenderingContext, unit: number, source: TexImageSource) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));

export function LaceStitch({ stitchSrc, delay, duration }: LaceStitchProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canvas, setCanvas] = useState(true);

  useEffect(() => {
    const cv = canvasRef.current;
    const band = cv?.closest<HTMLElement>(".rl2-hlace");
    if (!cv || !band) return;
    const setState = (s: string) => band.setAttribute("data-lace", s);

    // Reduced motion (CSS already shows the lace), or JS so late that CSS's safety net has shown it.
    const source = band.querySelector<HTMLImageElement>(".rl2-hlace__src");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !source || getComputedStyle(source).opacity !== "0") {
      setState("done");
      setCanvas(false);
      return;
    }
    setState("armed");

    let cancelled = false;
    let raf = 0;
    let gl: WebGLRenderingContext | null = null;
    const finish = (state: "done" | "fallback") => {
      if (cancelled) return;
      setState(state);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      gl = null;
      setCanvas(false);
    };

    const run = async () => {
      try {
        // Same pixels as the <img> (its chosen srcset candidate), plus the order map.
        const [laceImg, stitchImg] = await Promise.all([source.decode().then(() => source), loadImage(stitchSrc)]);
        if (cancelled) return;

        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const rect = band.getBoundingClientRect();
        const bw = Math.round(rect.width * dpr);
        const bh = Math.round(rect.height * dpr);
        // Wide screens show mirrored copies either side; cover only what's on screen.
        const mirrored = getComputedStyle(band.querySelector(".rl2-mirror") ?? band).display !== "none";
        const left = mirrored ? Math.max(-rect.width, -rect.left) : 0;
        const right = mirrored ? Math.min(2 * rect.width, window.innerWidth - rect.left) : rect.width;
        const cw = Math.max(1, Math.round((right - left) * dpr));

        cv.width = cw;
        cv.height = bh;
        cv.style.left = `${left}px`;
        cv.style.width = `${cw / dpr}px`;

        gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
        if (!gl) throw new Error("no webgl");
        const program = gl.createProgram();
        if (!program) throw new Error("program");
        gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
        gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("link");
        gl.useProgram(program);

        const quad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(program, "aPos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        texture(gl, 0, scaled(laceImg, bw, bh));
        texture(gl, 1, scaled(stitchImg, bw, bh));
        gl.uniform1i(gl.getUniformLocation(program, "uLace"), 0);
        gl.uniform1i(gl.getUniformLocation(program, "uStitch"), 1);
        gl.uniform2f(gl.getUniformLocation(program, "uSize"), bw, bh);
        gl.uniform1f(gl.getUniformLocation(program, "uOffset"), Math.round(-left * dpr));
        const uT = gl.getUniformLocation(program, "uT");
        gl.viewport(0, 0, cw, bh);
        gl.clearColor(0, 0, 0, 0);

        const draw = (t: number) => {
          if (!gl) return;
          gl.uniform1f(uT, t);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
        draw(0);
        setState("stitching");

        let start = 0;
        const tick = (now: number) => {
          if (cancelled || !gl) return;
          if (gl.isContextLost()) return finish("fallback");
          start ||= now + delay;
          const p = Math.min(1, Math.max(0, (now - start) / duration));
          draw(easeInk(p));
          if (p < 1) raf = requestAnimationFrame(tick);
          else {
            // Show the <img>s under the finished canvas, then let the canvas go.
            setState("done");
            void nextFrame().then(nextFrame).then(() => finish("done"));
          }
        };
        raf = requestAnimationFrame(tick);
      } catch {
        finish("fallback");
      }
    };

    // Start when the hero is revealed: the reveal group is marked `data-shown`
    // once the intro has opened and the hero is on screen (see Experience).
    const group = band.closest("[data-reveal-group]");
    let observer: MutationObserver | undefined;
    if (!group || group.hasAttribute("data-shown")) void run();
    else {
      observer = new MutationObserver(() => {
        if (!group.hasAttribute("data-shown")) return;
        observer?.disconnect();
        void run();
      });
      observer.observe(group, { attributes: true, attributeFilter: ["data-shown"] });
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      cancelAnimationFrame(raf);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [stitchSrc, delay, duration]);

  return canvas ? <canvas ref={canvasRef} className="rl2-hlace__canvas" aria-hidden="true" /> : null;
}
