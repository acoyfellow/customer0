import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

type Spike = {
  n: number;
  name: string;
  line: string;
  url: string;
  repo: string;
  verdict: string;
  evidence: string;
  shipped: string;
};

type StyleSpec = {
  screen: "engraving" | "stipple" | "stochastic" | "bars" | "crosshatch";
  frame: "elevation" | "botanical" | "swiss";
  stamp: string;
  contrast: number;
};

const ORBIT_RING_D =
  "M121.02 32.78 A72 72 0 1 1 105.8 8.43 A12 12 0 0 1 94.54 29.62 A48 48 0 1 0 104.68 45.85 A12 12 0 0 1 121.02 32.78 Z";
const ORBIT_DOT_D =
  "M121.39 10.01 a12.6 12.6 0 1 0 25.2 0 a12.6 12.6 0 1 0 -25.2 0 Z";

const STYLES: Record<string, StyleSpec> = {
  bitproof:   { screen: "bars",       frame: "swiss",     stamp: "8B DPLL · WASM",    contrast: 2.1 },
  pop:        { screen: "engraving",  frame: "swiss",     stamp: "$15 ESP32 · 1B",    contrast: 2.1 },
  sundog:     { screen: "stipple",    frame: "elevation", stamp: "19MB LoRA · 18/18", contrast: 2.1 },
  scout:      { screen: "bars",       frame: "swiss",     stamp: "WEBMCP · FUZZ",     contrast: 2.0 },
  train:      { screen: "engraving",  frame: "elevation", stamp: "WEBGPU · 0 GPU",    contrast: 2.0 },
  spore:      { screen: "stochastic", frame: "botanical", stamp: "LINUX 7.X · WASM",  contrast: 2.1 },
  "mcp-trust":{ screen: "crosshatch", frame: "swiss",     stamp: "7/7 BLOCKED · 3MS", contrast: 2.0 },
  amber:      { screen: "stochastic", frame: "botanical", stamp: "PAUSE · RESUME",    contrast: 2.2 },
  blank:      { screen: "engraving",  frame: "elevation", stamp: "1 DO · LEASES",     contrast: 2.3 },
  cloudterm:  { screen: "bars",       frame: "swiss",     stamp: "0MS READ · NO WASM",contrast: 2.0 },
  port:       { screen: "engraving",  frame: "elevation", stamp: "CF INSTALL",        contrast: 2.1 },
  hand:       { screen: "crosshatch", frame: "botanical", stamp: "DOM · CLEF",        contrast: 2.1 },
  marionette: { screen: "engraving",  frame: "elevation", stamp: "NO IFS · NEURAL",   contrast: 2.2 },
  accrete:    { screen: "crosshatch", frame: "swiss",     stamp: "ISOLATE CLI",       contrast: 2.0 },
  radar:      { screen: "stipple",    frame: "elevation", stamp: "537 PAPERS",        contrast: 2.1 },
  tether:     { screen: "crosshatch", frame: "elevation", stamp: "TENSION · DIFF",    contrast: 2.0 },
  teeth:      { screen: "engraving",  frame: "swiss",     stamp: "MUTATION",          contrast: 2.0 },
  ghost:      { screen: "stochastic", frame: "botanical", stamp: "CLICK · F1",        contrast: 2.2 },
  trees:      { screen: "crosshatch", frame: "botanical", stamp: "28/28 IAP",         contrast: 2.1 },
  rail:       { screen: "engraving",  frame: "swiss",     stamp: "4 PUSHES · 0 CI",   contrast: 2.1 },
  "effect-contracts": { screen: "bars", frame: "swiss",     stamp: "300/300 · 0/200",   contrast: 2.1 },
  baro:               { screen: "engraving", frame: "swiss", stamp: "6->6->4 · 1.7 US", contrast: 2.1 },
  firstlight:         { screen: "engraving", frame: "elevation", stamp: "9/9 BLOCKED · ED25519", contrast: 2.1 },
  tsrs:               { screen: "engraving", frame: "swiss", stamp: "OXC 7.1 · 5MS WASM", contrast: 2.1 },
  cosmic:             { screen: "stipple", frame: "botanical", stamp: "2400 NODES · 0.01MS", contrast: 2.1 },
  "cosmic-qr-brain":  { screen: "bars", frame: "swiss", stamp: "607B QR V17 · 371 INT8", contrast: 2.2 },
  "do-brain-xray":    { screen: "stochastic", frame: "botanical", stamp: "48 DO SHARDS · 6 COLOS", contrast: 2.1 },
  "shader-vm":        { screen: "crosshatch", frame: "swiss", stamp: "GLSL INT8 · 256X256", contrast: 2.1 },
  "qr-airgap-handoff":{ screen: "bars", frame: "elevation", stamp: "15 FPS · LT FOUNTAIN", contrast: 2.1 },
  "pixel-stego-app":  { screen: "stipple", frame: "botanical", stamp: "RGB LSB · PNG BOOT", contrast: 2.1 },
  coi:                { screen: "bars", frame: "botanical", stamp: "S0 · 0 TOKENS · <1MS", contrast: 2.1 },
  maxwell:            { screen: "stipple", frame: "elevation", stamp: "591 B · 45.8 US", contrast: 2.1 },
  "cap-os":           { screen: "crosshatch", frame: "elevation", stamp: "699 B · 5 SYSCALLS", contrast: 2.1 },
  "edge-model-catalog": { screen: "bars", frame: "elevation", stamp: "51 MODELS · 397MS", contrast: 2.1 },
  lobe:               { screen: "crosshatch", frame: "elevation", stamp: "19 DOS · 1.3 US · MCP", contrast: 2.1 },
  "s0-voice":         { screen: "stochastic", frame: "swiss", stamp: "53 KB · 1.56MS · $0", contrast: 2.1 },
  "s0-guard":         { screen: "stipple", frame: "elevation", stamp: "17 KB · 0.84MS · 31/31", contrast: 2.1 },
  "s0-seed":          { screen: "stochastic", frame: "swiss", stamp: "82.8 KB · 403 · 0 GPU", contrast: 2.1 },
  "cosm-ui":          { screen: "engraving", frame: "elevation", stamp: "212 KB · 22 US", contrast: 2.1 },
  cosm:               { screen: "bars", frame: "swiss", stamp: "203 B · 1 LINE", contrast: 2.1 },
  prove:              { screen: "crosshatch", frame: "botanical", stamp: "6/6 CAUGHT", contrast: 2.1 },
};

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function estimatePaper(buf: Buffer, W: number, H: number): number {
  let sum = 0;
  let n = 0;
  for (const [bx, by] of [[4, 4], [W - 22, 4], [4, H - 18], [W - 22, H - 18]]) {
    for (let y = by; y < by + 12; y += 2) {
      for (let x = bx; x < bx + 16; x += 2) {
        sum += buf[y * W + x] ?? 255;
        n++;
      }
    }
  }
  return Math.max(210, sum / Math.max(1, n));
}

function inkAt(buf: Buffer, W: number, H: number, x: number, y: number, paper: number, contrast: number): number {
  const ix = Math.max(0, Math.min(W - 1, Math.round(x)));
  const iy = Math.max(0, Math.min(H - 1, Math.round(y)));
  const lum = buf[iy * W + ix] ?? 255;
  const d = Math.max(0, (paper - 10 - lum) / Math.max(40, paper - 16));
  return Math.min(1, Math.pow(d, 0.88) * contrast);
}

function frameMarkup(W: number, H: number, left: string, right: string, style: StyleSpec["frame"]): string {
  const m = 18;
  const out: string[] = [];
  if (style === "elevation") {
    out.push(`<line x1="${m}" y1="${Math.round(H * 0.72)}" x2="${W - m}" y2="${Math.round(H * 0.72)}" stroke="currentColor" stroke-width="0.65" stroke-dasharray="2 4" opacity="0.24"/>`);
    out.push(`<line x1="${m}" y1="${m}" x2="${m}" y2="${H - m}" stroke="currentColor" stroke-width="0.75" opacity="0.36"/>`);
    for (let y = m; y <= H - m; y += 24) {
      const w = (y - m) % 96 === 0 ? 8 : 3.5;
      out.push(`<line x1="${m}" y1="${y}" x2="${m + w}" y2="${y}" stroke="currentColor" stroke-width="0.65" opacity="0.36"/>`);
    }
    out.push(`<line x1="${m}" y1="${H - m}" x2="${W - m}" y2="${H - m}" stroke="currentColor" stroke-width="0.75" opacity="0.32"/>`);
  } else if (style === "botanical") {
    const b = 15;
    out.push(`<path d="M ${m} ${m + b} V ${m} H ${m + b} M ${W - m - b} ${m} H ${W - m} V ${m + b} M ${m} ${H - m - b} V ${H - m} H ${m + b} M ${W - m - b} ${H - m} H ${W - m} V ${H - m - b}" fill="none" stroke="currentColor" stroke-width="0.85" opacity="0.44"/>`);
    out.push(`<line x1="${m + 14}" y1="${H - m - 22}" x2="${m + 86}" y2="${H - m - 22}" stroke="currentColor" stroke-width="0.7" opacity="0.38"/>`);
  } else {
    out.push(`<rect x="${m}" y="${m}" width="${W - m * 2}" height="${H - m * 2}" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.34"/>`);
    for (let x = m + 32; x < W - m - 16; x += 32) {
      out.push(`<line x1="${x}" y1="${m}" x2="${x}" y2="${m + 4.5}" stroke="currentColor" stroke-width="0.7" opacity="0.34"/>`);
      out.push(`<line x1="${x}" y1="${H - m}" x2="${x}" y2="${H - m - 4.5}" stroke="currentColor" stroke-width="0.7" opacity="0.34"/>`);
    }
  }
  out.push(`<g transform="translate(${W - m - 22} ${m + 8}) scale(0.095)"><path fill="currentColor" opacity="0.8" d="${ORBIT_RING_D}"/><path fill="currentColor" d="${ORBIT_DOT_D}"/></g>`);
  out.push(`<text x="${m + 10}" y="${m + 14}" font-family="Obel Mono, ui-monospace, monospace" font-size="8.5" fill="currentColor" opacity="0.54" letter-spacing="0.06em">${left}</text>`);
  out.push(`<text x="${W - m - 10}" y="${H - m - 7}" text-anchor="end" font-family="Obel Mono, ui-monospace, monospace" font-size="8.5" fill="currentColor" opacity="0.46" letter-spacing="0.05em">${right}</text>`);
  return out.join("");
}

function vectorizeEngraving(buf: Buffer, W: number, H: number, paper: number, contrast: number): string {
  const tiers: string[][] = [[], [], []];
  const rowStep = 4;
  const colStep = 3;
  const pad = 22;
  for (let y = pad; y < H - pad; y += rowStep) {
    let curTier = -1;
    let startX = 0;
    const flush = (endX: number) => {
      if (curTier >= 0 && endX > startX) {
        tiers[curTier]?.push(`M${startX} ${y}H${endX}`);
      }
      curTier = -1;
    };
    for (let x = pad; x < W - pad; x += colStep) {
      const ink = inkAt(buf, W, H, x, y, paper, contrast);
      const tier = ink > 0.68 ? 2 : ink > 0.36 ? 1 : ink > 0.14 ? 0 : -1;
      if (tier !== curTier) {
        flush(x);
        if (tier >= 0) {
          curTier = tier;
          startX = x;
        }
      }
    }
    flush(W - pad);
  }
  return [
    tiers[0]?.length ? `<path d="${tiers[0].join("")}" fill="none" stroke="currentColor" stroke-width="0.85" stroke-linecap="round" opacity="0.45"/>` : "",
    tiers[1]?.length ? `<path d="${tiers[1].join("")}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" opacity="0.74"/>` : "",
    tiers[2]?.length ? `<path d="${tiers[2].join("")}" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" opacity="0.96"/>` : "",
  ].join("");
}

function vectorizeCrosshatch(buf: Buffer, W: number, H: number, paper: number, contrast: number): string {
  const hLayer: string[] = [];
  const dLayer: string[] = [];
  const solidLayer: string[] = [];
  const pad = 22;
  for (let y = pad; y < H - pad; y += 5) {
    let run = false;
    let sx = 0;
    for (let x = pad; x < W - pad; x += 3) {
      const ink = inkAt(buf, W, H, x, y, paper, contrast);
      if (ink > 0.2) {
        if (!run) { run = true; sx = x; }
      } else if (run) {
        hLayer.push(`M${sx} ${y}H${x}`);
        run = false;
      }
    }
    if (run) hLayer.push(`M${sx} ${y}H${W - pad}`);
  }
  for (let offset = -H; offset < W; offset += 7) {
    let run = false;
    let sx = 0;
    let sy = 0;
    for (let t = 0; t < H; t += 4) {
      const x = offset + t;
      const y = t;
      if (x < pad || x >= W - pad || y < pad || y >= H - pad) {
        if (run) { dLayer.push(`M${sx} ${sy}L${x} ${y}`); run = false; }
        continue;
      }
      const ink = inkAt(buf, W, H, x, y, paper, contrast);
      if (ink > 0.48) {
        if (!run) { run = true; sx = x; sy = y; }
      } else if (run) {
        dLayer.push(`M${sx} ${sy}L${x} ${y}`);
        run = false;
      }
    }
  }
  for (let y = pad; y < H - pad; y += 4) {
    let run = false;
    let sx = 0;
    for (let x = pad; x < W - pad; x += 4) {
      const ink = inkAt(buf, W, H, x, y, paper, contrast);
      if (ink > 0.78) {
        if (!run) { run = true; sx = x; }
      } else if (run) {
        solidLayer.push(`M${sx} ${y}H${x}`);
        run = false;
      }
    }
    if (run) solidLayer.push(`M${sx} ${y}H${W - pad}`);
  }
  return [
    hLayer.length ? `<path d="${hLayer.join("")}" fill="none" stroke="currentColor" stroke-width="1.15" opacity="0.58"/>` : "",
    dLayer.length ? `<path d="${dLayer.join("")}" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.72"/>` : "",
    solidLayer.length ? `<path d="${solidLayer.join("")}" fill="none" stroke="currentColor" stroke-width="2.8" opacity="0.96"/>` : "",
  ].join("");
}

function vectorizeBars(buf: Buffer, W: number, H: number, paper: number, contrast: number): string {
  const tiers: string[][] = [[], [], []];
  const step = 5;
  const pad = 22;
  for (let y = pad; y < H - pad; y += step) {
    let curTier = -1;
    let startX = 0;
    const flush = (endX: number) => {
      if (curTier >= 0 && endX > startX) {
        const h = curTier === 2 ? 4.2 : curTier === 1 ? 2.5 : 1.1;
        const ry = Number((y - h / 2).toFixed(1));
        tiers[curTier]?.push(`M${startX} ${ry}h${endX - startX}v${h}h-${endX - startX}Z`);
      }
      curTier = -1;
    };
    for (let x = pad; x < W - pad; x += step) {
      const ink = inkAt(buf, W, H, x, y, paper, contrast);
      const tier = ink > 0.66 ? 2 : ink > 0.34 ? 1 : ink > 0.14 ? 0 : -1;
      if (tier !== curTier) {
        flush(x);
        if (tier >= 0) {
          curTier = tier;
          startX = x;
        }
      }
    }
    flush(W - pad);
  }
  return [
    tiers[0]?.length ? `<path d="${tiers[0].join("")}" fill="currentColor" opacity="0.45"/>` : "",
    tiers[1]?.length ? `<path d="${tiers[1].join("")}" fill="currentColor" opacity="0.74"/>` : "",
    tiers[2]?.length ? `<path d="${tiers[2].join("")}" fill="currentColor" opacity="0.95"/>` : "",
  ].join("");
}

function vectorizeStipple(buf: Buffer, W: number, H: number, paper: number, contrast: number, stochastic: boolean, seed: number): string {
  const rng = mulberry32(seed);
  const tiers: string[][] = [[], [], []];
  const step = stochastic ? 4.5 : 5.5;
  const pad = 22;
  let rowIdx = 0;
  for (let y = pad; y < H - pad; y += step) {
    const off = stochastic ? 0 : ((rowIdx++ % 2) * step) / 2;
    for (let x = pad + off; x < W - pad; x += step) {
      const px = stochastic ? x + (rng() - 0.5) * step * 0.85 : x;
      const py = stochastic ? y + (rng() - 0.5) * step * 0.85 : y;
      const ink = inkAt(buf, W, H, px, py, paper, contrast);
      if (ink < 0.12) continue;
      if (stochastic && rng() > ink * 1.35) continue;
      const tier = ink > 0.68 ? 2 : ink > 0.36 ? 1 : 0;
      const cx = px.toFixed(1);
      const cy = py.toFixed(1);
      tiers[tier]?.push(`M${cx} ${cy}h0.01`);
    }
  }
  const widths = stochastic ? [1.3, 2.3, 3.5] : [1.5, 2.8, 4.4];
  const ops = [0.48, 0.76, 0.96];
  return tiers
    .map((pts, i) =>
      pts.length
        ? `<path d="${pts.join("")}" fill="none" stroke="currentColor" stroke-width="${widths[i]}" stroke-linecap="round" opacity="${ops[i]}"/>`
        : "",
    )
    .join("");
}

export async function compileAstronaut(root: string): Promise<string> {
  const srcPath = join(root, "assets", "plates", "astronaut-peek.webp");
  const platesOut = join(root, "public", "plates");
  mkdirSync(platesOut, { recursive: true });

  const W = 400;
  const H = 362;
  const { data } = await sharp(srcPath)
    .resize(W, H, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const alphaAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return 0;
    return data[(y * W + x) * 4 + 3] ?? 0;
  };
  const rgbAt = (x: number, y: number): [number, number, number] => {
    const ix = Math.max(0, Math.min(W - 1, x));
    const iy = Math.max(0, Math.min(H - 1, y));
    const idx = (iy * W + ix) * 4;
    return [data[idx] ?? 255, data[idx + 1] ?? 255, data[idx + 2] ?? 255];
  };
  const toneAt = (x: number, y: number) => {
    const a = alphaAt(x, y);
    if (a < 110) return 0;
    const [r, g, b] = rgbAt(x, y);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const orange = Math.max(0, r - b) / 255;
    const visorInk = orange > 0.32 ? Math.min(1, 0.35 + (1 - lum) * 0.75 + orange * 0.42) : 0;
    const shadowInk = Math.max(0, (0.94 - lum) * 1.45);
    return Math.min(1, Math.max(visorInk, shadowInk));
  };

  const bgSpans: string[] = [];
  for (let y = 0; y < H; y += 2) {
    let run = false;
    let sx = 0;
    for (let x = 0; x < W; x += 2) {
      if (alphaAt(x, y) >= 120) {
        if (!run) { run = true; sx = x; }
      } else if (run) {
        bgSpans.push(`M${sx} ${y}h${x - sx}v2.4h-${x - sx}Z`);
        run = false;
      }
    }
    if (run) bgSpans.push(`M${sx} ${y}h${W - sx}v2.4h-${W - sx}Z`);
  }

  const outlinePts: string[] = [];
  for (let y = 1; y < H - 1; y += 2) {
    for (let x = 1; x < W - 1; x += 2) {
      const a = alphaAt(x, y);
      if (a < 120) continue;
      const border =
        alphaAt(x - 2, y) < 120 ||
        alphaAt(x + 2, y) < 120 ||
        alphaAt(x, y - 2) < 120 ||
        alphaAt(x, y + 2) < 120;
      if (border) {
        outlinePts.push(`M${x} ${y}h0.01`);
        continue;
      }
      const t0 = toneAt(x, y);
      const gx = Math.abs(toneAt(x + 2, y) - toneAt(x - 2, y));
      const gy = Math.abs(toneAt(x, y + 2) - toneAt(x, y - 2));
      if (gx + gy > 0.42 && t0 > 0.14) {
        outlinePts.push(`M${x} ${y}h0.01`);
      }
    }
  }

  const tiers: string[][] = [[], [], []];
  for (let y = 2; y < H - 1; y += 3) {
    let curTier = -1;
    let sx = 0;
    const flush = (ex: number) => {
      if (curTier >= 0 && ex > sx) tiers[curTier]?.push(`M${sx} ${y}H${ex}`);
      curTier = -1;
    };
    for (let x = 2; x < W - 1; x += 2) {
      const t = toneAt(x, y);
      const tier = t > 0.74 ? 2 : t > 0.4 ? 1 : t > 0.14 ? 0 : -1;
      if (tier !== curTier) {
        flush(x);
        if (tier >= 0) {
          curTier = tier;
          sx = x;
        }
      }
    }
    flush(W - 1);
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">`,
    `<path d="${bgSpans.join("")}" fill="var(--bg)"/>`,
    tiers[0]?.length ? `<path d="${tiers[0].join("")}" fill="none" stroke="currentColor" stroke-width="0.9" stroke-linecap="round" opacity="0.4"/>` : "",
    tiers[1]?.length ? `<path d="${tiers[1].join("")}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" opacity="0.74"/>` : "",
    tiers[2]?.length ? `<path d="${tiers[2].join("")}" fill="none" stroke="currentColor" stroke-width="2.65" stroke-linecap="round" opacity="0.96"/>` : "",
    outlinePts.length ? `<path d="${outlinePts.join("")}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity="0.92"/>` : "",
    `</svg>`,
  ].join("");

  writeFileSync(join(platesOut, "astronaut-peek.svg"), svg);
  return svg;
}

function bayerPattern(id: string, pitch: number, mode: "stipple" | "stochastic" | "crosshatch" | "sparse"): string {
  if (mode === "sparse") {
    const half = pitch / 2;
    return `<pattern id="${id}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse"><circle cx="${(pitch * 0.25).toFixed(2)}" cy="${(pitch * 0.25).toFixed(2)}" r="${(pitch * 0.14).toFixed(2)}" fill="currentColor"/><circle cx="${(half + pitch * 0.25).toFixed(2)}" cy="${(half + pitch * 0.25).toFixed(2)}" r="${(pitch * 0.11).toFixed(2)}" fill="currentColor" opacity="0.65"/></pattern>`;
  }
  if (mode === "stipple") {
    const p = pitch;
    const h = p / 2;
    const r1 = (p * 0.34).toFixed(2);
    const r2 = (p * 0.2).toFixed(2);
    return `<pattern id="${id}" width="${p}" height="${p}" patternUnits="userSpaceOnUse"><circle cx="${(p * 0.25).toFixed(2)}" cy="${(p * 0.25).toFixed(2)}" r="${r1}" fill="currentColor"/><circle cx="${(h + p * 0.25).toFixed(2)}" cy="${(h + p * 0.25).toFixed(2)}" r="${r1}" fill="currentColor"/><circle cx="${(h + p * 0.25).toFixed(2)}" cy="${(p * 0.25).toFixed(2)}" r="${r2}" fill="currentColor" opacity="0.62"/><circle cx="${(p * 0.25).toFixed(2)}" cy="${(h + p * 0.25).toFixed(2)}" r="${r2}" fill="currentColor" opacity="0.62"/></pattern>`;
  }
  if (mode === "stochastic") {
    const s = pitch / 18;
    const dots: ReadonlyArray<readonly [number, number, number]> = [
      [2.2, 2.6, 1.85], [7.4, 1.9, 1.55], [13.2, 3.1, 1.9],
      [4.8, 7.2, 1.95], [10.4, 6.6, 1.65], [16.1, 7.8, 1.75],
      [1.9, 12.1, 1.65], [7.9, 11.6, 1.95], [13.8, 12.4, 1.55],
      [4.2, 16.2, 1.8], [10.8, 15.8, 1.9], [16.3, 16.1, 1.45],
      [5.5, 4.4, 1.2], [11.8, 9.4, 1.3], [2.8, 9.2, 1.25], [14.8, 5.2, 1.2],
    ];
    const body = dots
      .map(([x, y, r]) => `<circle cx="${(x * s).toFixed(2)}" cy="${(y * s).toFixed(2)}" r="${(r * s).toFixed(2)}" fill="currentColor"/>`)
      .join("");
    return `<pattern id="${id}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse">${body}</pattern>`;
  }
  const p = pitch;
  const h1 = (p * 0.25).toFixed(2);
  const h2 = (p * 0.75).toFixed(2);
  const sw1 = (p * 0.29).toFixed(2);
  const sw2 = (p * 0.17).toFixed(2);
  return `<pattern id="${id}" width="${p}" height="${p}" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="${p}" height="${p}" fill="black"/><path d="M0 ${h1}H${p}M0 ${h2}H${p}" stroke="white" stroke-width="${sw1}"/><path d="M-${(p * 0.25).toFixed(2)} ${p}L${p} -${(p * 0.25).toFixed(2)}M${(p * 0.25).toFixed(2)} ${(p * 1.25).toFixed(2)}L${(p * 1.25).toFixed(2)} ${(p * 0.25).toFixed(2)}" stroke="white" stroke-width="${sw2}" opacity="0.88"/></pattern>`;
}

export function buildAnimatedPlate(spike: Spike, slot: "feat" | "row"): string | null {
  const W = 600;
  const H = 400;
  if (spike.name === "sundog") {
    const id = `sd-${slot}`;
    const frame = frameMarkup(W, H, `PLATE ${String(spike.n).padStart(2, "0")} · SUNDOG`, "19MB LoRA · STIPPLE", "elevation");
    const defs = `<defs>
      ${bayerPattern(`${id}-dense`, 2.9, "stipple")}
      ${bayerPattern(`${id}-mid`, 3.9, "stipple")}
      ${bayerPattern(`${id}-halo`, 7.5, "sparse")}
      ${bayerPattern(`${id}-orbhalo`, 3.8, "sparse")}
      <radialGradient id="${id}-fade" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="white" stop-opacity="1"/>
        <stop offset="52%" stop-color="white" stop-opacity="0.72"/>
        <stop offset="82%" stop-color="white" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="white" stop-opacity="0"/>
      </radialGradient>
      <mask id="${id}-hmask">
        <circle cx="300" cy="200" r="118" fill="url(#${id}-fade)">
          <animate attributeName="r" values="104;124;108;120;104" dur="6.4s" repeatCount="indefinite"/>
        </circle>
      </mask>
    </defs>`;
    const halo = `<rect x="160" y="60" width="280" height="280" fill="url(#${id}-halo)" mask="url(#${id}-hmask)"/>`;
    const mark = `<g transform="translate(100 80) scale(2)">
      <g opacity="0.34">
        <ellipse cx="100" cy="60" rx="64" ry="20" fill="none" stroke="currentColor" stroke-width="1.0" stroke-dasharray="1.6 3.2" transform="rotate(-14 100 60)"/>
        <ellipse cx="100" cy="60" rx="62" ry="18" fill="none" stroke="currentColor" stroke-width="1.0" stroke-dasharray="1.6 3.2" transform="rotate(15 100 60)"/>
      </g>
      <g transform="translate(100, 60) rotate(-14)">
        <g>
          <animateMotion dur="5.8s" begin="0s" repeatCount="indefinite" path="M -64 0 A 64 20 0 1 0 64 0 A 64 20 0 1 0 -64 0"/>
          <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.499;0.5;0.999;1" calcMode="discrete" dur="5.8s" begin="0s" repeatCount="indefinite"/>
          <g>
            <animateTransform attributeName="transform" type="scale" values="0.94;1.30;0.94;0.58;0.94" keyTimes="0;0.25;0.5;0.75;1" dur="5.8s" begin="0s" repeatCount="indefinite"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="var(--paper)"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="url(#${id}-mid)" stroke="currentColor" stroke-width="0.95"/>
          </g>
        </g>
      </g>
      <g transform="translate(100, 60) rotate(15)">
        <g>
          <animateMotion dur="7.1s" begin="-3.55s" repeatCount="indefinite" path="M -62 0 A 62 18 0 1 0 62 0 A 62 18 0 1 0 -62 0"/>
          <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.499;0.5;0.999;1" calcMode="discrete" dur="7.1s" begin="-3.55s" repeatCount="indefinite"/>
          <g>
            <animateTransform attributeName="transform" type="scale" values="0.94;1.30;0.94;0.58;0.94" keyTimes="0;0.25;0.5;0.75;1" dur="7.1s" begin="-3.55s" repeatCount="indefinite"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="var(--paper)"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="url(#${id}-mid)" stroke="currentColor" stroke-width="0.95"/>
          </g>
        </g>
      </g>
      <g>
        <rect x="76" y="36" width="48" height="48" rx="10.5" fill="var(--paper)"/>
        <rect x="76" y="36" width="48" height="48" rx="10.5" fill="url(#${id}-dense)" stroke="currentColor" stroke-width="1.25"/>
        <rect x="81" y="40" width="21" height="8" rx="4" fill="var(--paper)" opacity="0.86"/>
      </g>
      <g transform="translate(100, 60) rotate(-14)">
        <g>
          <animateMotion dur="5.8s" begin="0s" repeatCount="indefinite" path="M -64 0 A 64 20 0 1 0 64 0 A 64 20 0 1 0 -64 0"/>
          <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.499;0.5;0.999;1" calcMode="discrete" dur="5.8s" begin="0s" repeatCount="indefinite"/>
          <g>
            <animateTransform attributeName="transform" type="scale" values="0.94;1.30;0.94;0.58;0.94" keyTimes="0;0.25;0.5;0.75;1" dur="5.8s" begin="0s" repeatCount="indefinite"/>
            <circle cx="0" cy="0" r="16" fill="url(#${id}-orbhalo)" opacity="0.5"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="var(--paper)"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="url(#${id}-dense)" stroke="currentColor" stroke-width="1.15"/>
            <rect x="-6.5" y="-7.5" width="7" height="4.2" rx="2.1" fill="var(--paper)" opacity="0.84"/>
          </g>
        </g>
      </g>
      <g transform="translate(100, 60) rotate(15)">
        <g>
          <animateMotion dur="7.1s" begin="-3.55s" repeatCount="indefinite" path="M -62 0 A 62 18 0 1 0 62 0 A 62 18 0 1 0 -62 0"/>
          <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.499;0.5;0.999;1" calcMode="discrete" dur="7.1s" begin="-3.55s" repeatCount="indefinite"/>
          <g>
            <animateTransform attributeName="transform" type="scale" values="0.94;1.30;0.94;0.58;0.94" keyTimes="0;0.25;0.5;0.75;1" dur="7.1s" begin="-3.55s" repeatCount="indefinite"/>
            <circle cx="0" cy="0" r="16" fill="url(#${id}-orbhalo)" opacity="0.5"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="var(--paper)"/>
            <rect x="-10.5" y="-10.5" width="21" height="21" rx="7.2" fill="url(#${id}-dense)" stroke="currentColor" stroke-width="1.15"/>
            <rect x="-6.5" y="-7.5" width="7" height="4.2" rx="2.1" fill="var(--paper)" opacity="0.84"/>
          </g>
        </g>
      </g>
    </g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="sundog animated mark">${defs}${frame}${halo}${mark}</svg>`;
  }

  if (spike.name === "spore") {
    const id = `sf-${slot}`;
    const maskId = `sf-mask-${slot}`;
    const frame = frameMarkup(W, H, `PLATE ${String(spike.n).padStart(2, "0")} · SPORE`, "LINUX 7.X · STOCHASTIC", "botanical");
    const defs = `<defs>
      ${bayerPattern(`${id}-stoch`, 4.8, "stochastic")}
      ${bayerPattern(`${id}-halo`, 8, "sparse")}
      <radialGradient id="${id}-afade" cx="50%" cy="50%" r="50%">
        <stop offset="56%" stop-color="white" stop-opacity="0.82"/>
        <stop offset="84%" stop-color="white" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="white" stop-opacity="0"/>
      </radialGradient>
      <mask id="${id}-amask">
        <circle cx="300" cy="200" r="126" fill="url(#${id}-afade)"/>
      </mask>
    </defs>`;
    const aura = `<rect x="164" y="64" width="272" height="272" fill="url(#${id}-halo)" mask="url(#${id}-amask)"/>`;
    const mark = `<g transform="translate(188 88) scale(3.5)">
      <defs>
        <mask id="${maskId}">
          <rect x="0" y="0" width="64" height="64" fill="white"/>
          <circle data-facemask="1" cx="41.5" cy="23.5" r="19.5" fill="black"/>
        </mask>
      </defs>
      <g data-face-body="1">
        <circle cx="32" cy="32" r="25" fill="var(--paper)" mask="url(#${maskId})"/>
        <circle cx="32" cy="32" r="25" fill="url(#${id}-stoch)" mask="url(#${maskId})"/>
        <circle cx="32" cy="32" r="24.5" fill="none" stroke="currentColor" stroke-width="0.95" mask="url(#${maskId})"/>
        <g data-face-eyes="1">
          <ellipse data-e1="1" cx="38.2" cy="23.8" rx="3.1" ry="3.1" fill="currentColor"/>
          <ellipse data-e2="1" cx="47.4" cy="28.4" rx="2.5" ry="2.5" fill="currentColor" opacity="0.82"/>
          <ellipse data-e3="1" cx="45.2" cy="16.4" rx="1.5" ry="1.5" fill="currentColor" opacity="0.58"/>
        </g>
      </g>
    </g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-spore-face="${slot}" role="img" aria-label="spore animated mark">${defs}${frame}${aura}${mark}</svg>`;
  }

  if (spike.name === "hand") {
    const id = `hd-${slot}`;
    const frame = frameMarkup(W, H, `PLATE ${String(spike.n).padStart(2, "0")} · HAND`, "DOM · CLEF · CROSSHATCH", "botanical");
    const defs = `<defs>
      ${bayerPattern(`${id}-hatch`, 4.2, "crosshatch")}
      ${bayerPattern(`${id}-halo`, 4.6, "sparse")}
      <mask id="${id}-hmask">
        <rect x="-40" y="-40" width="680" height="480" fill="url(#${id}-hatch)"/>
      </mask>
    </defs>`;
    const ssrHand = [
      `<g data-hand-tilt="1" transform="rotate(0 48 56)">`,
      `<g data-hand-strokes="1" fill="none" stroke="currentColor" stroke-width="9.4" stroke-linecap="round" stroke-linejoin="round" mask="url(#${id}-hmask)">`,
      `<path data-h-palm="1" d="M22 42V60A26 26 0 0 0 74 60V30"/>`,
      `<path data-h-f0="1" d="M35 54V31.68"/>`,
      `<path data-h-f1="1" d="M48 54V24"/>`,
      `<path data-h-f2="1" d="M61 54V31.68"/>`,
      `</g>`,
      `<g data-hand-core="1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.42">`,
      `<path data-hc-palm="1" d="M22 42V60A26 26 0 0 0 74 60V30"/>`,
      `<path data-hc-f0="1" d="M35 54V31.68"/>`,
      `<path data-hc-f1="1" d="M48 54V24"/>`,
      `<path data-hc-f2="1" d="M61 54V31.68"/>`,
      `</g>`,
      `<circle data-h-dot-halo="1" cx="82.1" cy="14.1" r="10.5" fill="url(#${id}-halo)" opacity="0.65"/>`,
      `<circle data-h-dot="1" cx="82.1" cy="14.1" r="5.5" fill="currentColor" mask="url(#${id}-hmask)"/>`,
      `<circle data-h-dot-rim="1" cx="82.1" cy="14.1" r="5.5" fill="none" stroke="currentColor" stroke-width="1.15" opacity="0.82"/>`,
      `</g>`,
    ].join("");
    const mark = `<g transform="translate(206 108) scale(1.92)" data-hand-body="1">${ssrHand}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-hand-mark="${slot}" role="img" aria-label="hand animated mark">${defs}${frame}${mark}</svg>`;
  }

  return null;
}

export async function compileAllPlates(root: string): Promise<Map<string, string>> {
  const spikes: Spike[] = JSON.parse(readFileSync(join(root, "spikes.json"), "utf8"));
  const platesIn = join(root, "assets", "plates");
  const platesOut = join(root, "public", "plates");
  mkdirSync(platesOut, { recursive: true });

  const W = 600;
  const H = 400;
  const compiled = new Map<string, string>();

  for (const spike of spikes) {
    const spec: StyleSpec = STYLES[spike.name] ?? {
      screen: "engraving",
      frame: "elevation",
      stamp: `NO.${String(spike.n).padStart(2, "0")}`,
      contrast: 2.1,
    };
    const jpgPath = join(platesIn, `flux2-v2-${spike.name}.jpg`);
    const raw = await sharp(jpgPath)
      .resize(W, H, { fit: "cover" })
      .grayscale()
      .raw()
      .toBuffer();

    const paper = estimatePaper(raw, W, H);
    const seed = hashStr(`c0-plate|${spike.name}|${spec.screen}`);
    let art = "";
    if (spec.screen === "engraving") art = vectorizeEngraving(raw, W, H, paper, spec.contrast);
    else if (spec.screen === "crosshatch") art = vectorizeCrosshatch(raw, W, H, paper, spec.contrast);
    else if (spec.screen === "bars") art = vectorizeBars(raw, W, H, paper, spec.contrast);
    else art = vectorizeStipple(raw, W, H, paper, spec.contrast, spec.screen === "stochastic", seed);

    const left = `PLATE ${String(spike.n).padStart(2, "0")} · ${spike.name.toUpperCase()}`;
    const right = `${spec.stamp} · ${spec.screen.toUpperCase()}`;
    const frame = frameMarkup(W, H, left, right, spec.frame);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${spike.name} plate">${frame}${art}</svg>`;
    writeFileSync(join(platesOut, `${spike.name}.svg`), svg);
    compiled.set(spike.name, svg);
  }
  return compiled;
}

if (import.meta.main) {
  const root = import.meta.dir;
  const map = await compileAllPlates(root);
  let totalBytes = 0;
  for (const [name, svg] of map) {
    totalBytes += Buffer.byteLength(svg);
    console.log(`${name.padEnd(12)} ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
  }
  console.log(`compiled ${map.size} pure-vector SVGs (${(totalBytes / 1024).toFixed(1)} KB total)`);
}
