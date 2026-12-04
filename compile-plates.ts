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
