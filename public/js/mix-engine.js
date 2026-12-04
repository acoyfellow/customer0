import { hashStr, metaForSpike, mulberry32, ORBIT_DOT_D, ORBIT_RING_D } from "/js/plates.js";

const imageCache = new Map();

function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const promise = new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function frameLayer(W, H, leftLabel, rightLabel, frameStyle, compact = false) {
  const m = compact ? 10 : 18;
  const out = [];

  if (frameStyle === "elevation") {
    out.push(`<line x1="${m}" y1="${Math.round(H * 0.72)}" x2="${W - m}" y2="${Math.round(H * 0.72)}" stroke="var(--ink)" stroke-width="0.65" stroke-dasharray="2 4" opacity="0.28"/>`);
    if (!compact) {
      out.push(`<line x1="${m}" y1="${m}" x2="${m}" y2="${H - m}" stroke="var(--ink)" stroke-width="0.75" opacity="0.4"/>`);
      for (let y = m; y <= H - m; y += 22) {
        const w = (y - m) % 88 === 0 ? 9 : 4;
        out.push(`<line x1="${m}" y1="${y}" x2="${m + w}" y2="${y}" stroke="var(--ink)" stroke-width="0.7" opacity="0.4"/>`);
      }
      out.push(`<line x1="${m}" y1="${H - m}" x2="${W - m}" y2="${H - m}" stroke="var(--ink)" stroke-width="0.75" opacity="0.35"/>`);
    }
  } else if (frameStyle === "botanical") {
    const b = compact ? 8 : 16;
    out.push(`<path d="M ${m} ${m + b} V ${m} H ${m + b} M ${W - m - b} ${m} H ${W - m} V ${m + b} M ${m} ${H - m - b} V ${H - m} H ${m + b} M ${W - m - b} ${H - m} H ${W - m} V ${H - m - b}" fill="none" stroke="var(--ink)" stroke-width="0.85" opacity="0.48"/>`);
    if (!compact) {
      out.push(`<line x1="${m + 14}" y1="${H - m - 26}" x2="${m + 96}" y2="${H - m - 26}" stroke="var(--ink)" stroke-width="0.75" opacity="0.42"/>`);
      for (let x = m + 14; x <= m + 96; x += 16.4) {
        out.push(`<line x1="${x.toFixed(1)}" y1="${H - m - 29}" x2="${x.toFixed(1)}" y2="${H - m - 23}" stroke="var(--ink)" stroke-width="0.65" opacity="0.42"/>`);
      }
    }
  } else {
    out.push(`<rect x="${m}" y="${m}" width="${W - m * 2}" height="${H - m * 2}" fill="none" stroke="var(--ink)" stroke-width="0.85" opacity="0.38"/>`);
    if (!compact) {
      for (let x = m + 28; x < W - m - 12; x += 28) {
        out.push(`<line x1="${x}" y1="${m}" x2="${x}" y2="${m + 5}" stroke="var(--ink)" stroke-width="0.75" opacity="0.38"/>`);
        out.push(`<line x1="${x}" y1="${H - m}" x2="${x}" y2="${H - m - 5}" stroke="var(--ink)" stroke-width="0.75" opacity="0.38"/>`);
      }
      out.push(`<line x1="${Math.round(W * 0.44)}" y1="${m}" x2="${Math.round(W * 0.44)}" y2="${H - m}" stroke="var(--ink)" stroke-width="0.65" stroke-dasharray="3 3" opacity="0.25"/>`);
    }
  }

  if (!compact) {
    out.push(`<g transform="translate(${W - m - 22} ${m + 8}) scale(0.095)"><path fill="var(--ink)" opacity="0.82" d="${ORBIT_RING_D}"/><path fill="var(--ink)" d="${ORBIT_DOT_D}"/></g>`);
    out.push(`<text x="${m + 10}" y="${m + 14}" font-family="Obel Mono, ui-monospace, monospace" font-size="8.5" fill="var(--ink)" opacity="0.56" letter-spacing="0.06em">${leftLabel}</text>`);
    out.push(`<text x="${W - m - 10}" y="${H - m - 7}" text-anchor="end" font-family="Obel Mono, ui-monospace, monospace" font-size="8.5" fill="var(--ink)" opacity="0.48" letter-spacing="0.05em">${rightLabel}</text>`);
  }
  return out.join("");
}

function sampleFlux(img, screen, pitch, contrast, rng, compact) {
  const W = 600;
  const H = 400;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, W, H);
  const src = ctx.getImageData(0, 0, W, H).data;

  let paperSum = 0;
  let paperN = 0;
  for (const [bx, by] of [[10, 10], [W - 44, 10], [10, H - 30]]) {
    for (let y = by; y < by + 18; y += 2) {
      for (let x = bx; x < bx + 28; x += 2) {
        const idx = (y * W + x) * 4;
        paperSum += 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
        paperN++;
      }
    }
  }
  const paperLum = Math.max(210, paperSum / Math.max(1, paperN));

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = W;
  maskCanvas.height = H;
  const mctx = maskCanvas.getContext("2d");
  const mImg = mctx.createImageData(W, H);
  const dst = mImg.data;
  for (let i = 0; i < W * H; i++) {
    const p = i * 4;
    const lum = 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2];
    const darkness = Math.max(0, (paperLum - 10 - lum) / Math.max(40, paperLum - 16));
    const ink = Math.min(1, Math.pow(darkness, 0.85) * contrast);
    const val = Math.round(ink * 255);
    dst[p] = val;
    dst[p + 1] = val;
    dst[p + 2] = val;
    dst[p + 3] = 255;
  }
  mctx.putImageData(mImg, 0, 0);
  const maskUrl = maskCanvas.toDataURL("image/png");

  const marks = [];
  const step = compact ? Math.max(8, pitch + 3) : pitch;
  const margin = compact ? 14 : 24;

  if (screen === "bars") {
    for (let y = margin; y < H - margin; y += step) {
      for (let x = margin; x < W - margin; x += step) {
        const p = (Math.round(y) * W + Math.round(x)) * 4;
        const lum = 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2];
        const darkness = Math.max(0, (paperLum - 12 - lum) / Math.max(40, paperLum - 16));
        const ink = Math.min(1, darkness * contrast * 0.92);
        if (ink < 0.11) continue;
        const h = Math.max(0.9, ink * step * 0.78);
        const w = Math.max(1.2, Math.min(step * 0.86, ink * step * 1.05));
        marks.push(`<rect x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="var(--ink)" opacity="${Math.min(0.92, 0.28 + ink * 0.66).toFixed(2)}"/>`);
      }
    }
  } else if (screen === "stochastic") {
    const jStep = Math.max(4, step - 1);
    for (let y = margin; y < H - margin; y += jStep) {
      for (let x = margin; x < W - margin; x += jStep) {
        const jx = Math.max(0, Math.min(W - 1, x + (rng() - 0.5) * jStep * 0.9));
        const jy = Math.max(0, Math.min(H - 1, y + (rng() - 0.5) * jStep * 0.9));
        const p = (Math.round(jy) * W + Math.round(jx)) * 4;
        const lum = 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2];
        const darkness = Math.max(0, (paperLum - 12 - lum) / Math.max(40, paperLum - 16));
        const ink = Math.min(1, darkness * contrast * 0.95);
        if (ink < 0.1 || rng() > ink * 1.15) continue;
        const r = Math.max(0.6, Math.sqrt(ink) * jStep * 0.34);
        marks.push(`<circle cx="${jx.toFixed(1)}" cy="${jy.toFixed(1)}" r="${r.toFixed(2)}" fill="var(--ink)" opacity="${Math.min(0.92, 0.32 + ink * 0.62).toFixed(2)}"/>`);
      }
    }
  } else {
    for (let y = margin; y < H - margin; y += step) {
      const offset = ((Math.round((y - margin) / step) % 2) * step) / 2;
      for (let x = margin + offset; x < W - margin; x += step) {
        const p = (Math.round(y) * W + Math.round(x)) * 4;
        const lum = 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2];
        const darkness = Math.max(0, (paperLum - 12 - lum) / Math.max(40, paperLum - 16));
        const ink = Math.min(1, darkness * contrast * 0.92);
        if (ink < 0.09) continue;
        const radius = Math.max(0.55, Math.sqrt(ink) * step * 0.41);
        marks.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" fill="var(--ink)" opacity="${Math.min(0.92, 0.26 + ink * 0.68).toFixed(2)}"/>`);
      }
    }
  }
  return { maskUrl, screenMarks: marks.join("") };
}

function drawVariedProcedural(W, H, meta, rng, density) {
  const g = [];
  if (meta.archetype === "elevation") {
    const horizon = H * 0.72;
    g.push(`<rect x="${W * 0.68}" y="${H * 0.16}" width="${W * 0.18}" height="${horizon - H * 0.16}" fill="var(--ink)" opacity="0.88"/>`);
    for (let y = H * 0.18; y < horizon; y += 10) {
      g.push(`<line x1="${W * 0.68 + 6}" y1="${y}" x2="${W * 0.86 - 6}" y2="${y}" stroke="var(--paper)" stroke-width="0.7" opacity="0.4"/>`);
    }
    const px = W * 0.28;
    const py = H * 0.44;
    for (let i = 0; i < 9; i++) {
      const a = -0.55 + i * 0.14;
      g.push(`<line x1="${px}" y1="${py}" x2="${(px + Math.cos(a) * 230).toFixed(1)}" y2="${(py + Math.sin(a) * 230).toFixed(1)}" stroke="var(--ink)" stroke-width="0.75" stroke-dasharray="2 4" opacity="0.45"/>`);
    }
    g.push(`<polygon points="${px},${py - 22} ${px + 18},${py} ${px},${py + 22} ${px - 18},${py}" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.5"/>`);
  } else if (meta.archetype === "waves") {
    for (let row = 0; row < 10; row++) {
      const y0 = 64 + row * 28;
      const pts = [];
      for (let x = 44; x <= W - 44; x += 20) {
        const y = y0 + Math.sin((x / W) * Math.PI * (2 + (row % 3)) + row * 0.7) * (10 + (row % 3) * 5);
        pts.push(`${x},${y.toFixed(1)}`);
      }
      g.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="var(--ink)" stroke-width="${row === 4 ? 1.5 : 0.8}" stroke-dasharray="${row % 3 === 0 ? "2 4" : ""}" opacity="${row === 4 ? 0.9 : 0.42}"/>`);
    }
  } else if (meta.archetype === "swiss" || meta.archetype === "grid" || meta.archetype === "terminal") {
    const cols = 10;
    const rows = 6;
    const cw = 42;
    const ch = 42;
    const ox = 90;
    const oy = 74;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = rng();
        const x = ox + c * cw;
        const y = oy + r * ch;
        if (v > 0.72) g.push(`<rect x="${x + 6}" y="${y + 6}" width="${cw - 12}" height="${ch - 12}" fill="var(--ink)" opacity="0.86"/>`);
        else if (v > 0.4) g.push(`<rect x="${x + 6}" y="${y + 6}" width="${cw - 12}" height="${ch - 12}" fill="none" stroke="var(--ink)" stroke-width="0.9" opacity="0.5"/>`);
        else g.push(`<circle cx="${x + cw / 2}" cy="${y + ch / 2}" r="1.4" fill="var(--ink)" opacity="0.35"/>`);
      }
    }
  } else if (meta.archetype === "botanical" || meta.archetype === "target") {
    const x = 90;
    const y = H - 70;
    for (let b = 0; b < 5; b++) {
      const tx = 160 + b * 86 + (rng() - 0.5) * 30;
      const ty = 90 + (4 - b) * 44 + (rng() - 0.5) * 35;
      g.push(`<path d="M ${x} ${y} Q ${(x + tx) / 2 - 20} ${(y + ty) / 2 + 24} ${tx.toFixed(1)} ${ty.toFixed(1)}" fill="none" stroke="var(--ink)" stroke-width="1.1" opacity="0.65"/>`);
      const podR = 14 + rng() * 14;
      g.push(`<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${podR.toFixed(1)}" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.15"/>`);
      for (let d = 0; d < Math.round(28 * density); d++) {
        const a = rng() * Math.PI * 2;
        const r = rng() * podR * 0.85;
        g.push(`<circle cx="${(tx + Math.cos(a) * r).toFixed(1)}" cy="${(ty + Math.sin(a) * r).toFixed(1)}" r="${(0.8 + rng() * 1.1).toFixed(2)}" fill="var(--ink)" opacity="0.75"/>`);
      }
    }
  } else {
    const nodes = Array.from({ length: 14 }, (_, i) => [
      74 + ((i % 5) * 112) + (rng() - 0.5) * 34,
      86 + (Math.floor(i / 5) * 110) + (rng() - 0.5) * 34,
    ]);
    for (let i = 0; i < nodes.length - 1; i++) {
      const [x1, y1] = nodes[i];
      const [x2, y2] = nodes[Math.min(nodes.length - 1, i + 1 + (i % 3))];
      g.push(`<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="var(--ink)" stroke-width="0.8" stroke-dasharray="${i % 2 === 0 ? "" : "2 3"}" opacity="0.45"/>`);
    }
    for (const [i, [nx, ny]] of nodes.entries()) {
      g.push(`<rect x="${(nx - 4.5).toFixed(1)}" y="${(ny - 4.5).toFixed(1)}" width="9" height="9" fill="${i % 3 === 0 ? "var(--ink)" : "var(--paper)"}" stroke="var(--ink)" stroke-width="1.1"/>`);
    }
  }
  return g.join("");
}

let maskCounter = 0;

export async function renderHybridPlateSvg(spike, opts = {}) {
  const mode = opts.mode ?? "double";
  const pitch = opts.pitch ?? 6;
  const contrast = opts.contrast ?? 2.2;
  const density = opts.density ?? 1.0;
  const seedOffset = opts.seedOffset ?? 0;
  const compact = Boolean(opts.compact);
  const meta = metaForSpike(spike);
  const W = 600;
  const H = 400;
  const rng = mulberry32(hashStr(`mixv2|${spike.name}|${mode}|${seedOffset}`));
  const left = `PLATE ${String(spike.n).padStart(2, "0")} · ${spike.name.toUpperCase()}`;

  if (mode === "procedural" || !meta.flux) {
    const frame = frameLayer(W, H, left, meta.stamp, meta.frameStyle, compact);
    const body = drawVariedProcedural(W, H, meta, rng, density);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${spike.name} plate">${frame}${body}</svg>`;
  }

  const img = await loadImage(meta.flux);
  const { maskUrl, screenMarks } = sampleFlux(img, meta.screen, pitch, contrast, rng, compact);
  const modeTag = mode === "double" ? "DOUBLE-PASS" : mode === "riso" ? "1-BIT RISO" : meta.screen.toUpperCase();
  const frame = frameLayer(W, H, left, `${meta.stamp} · ${modeTag}`, meta.frameStyle, compact);

  if (mode === "halftone") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${spike.name} screened plate">
      ${frame}
      ${screenMarks}
    </svg>`;
  }

  const maskId = `c0m-${++maskCounter}-${spike.name}`;
  if (mode === "riso") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${spike.name} risograph plate">
      <defs><mask id="${maskId}" mask-type="luminance"><image href="${maskUrl}" width="${W}" height="${H}"/></mask></defs>
      ${frame}
      <rect x="20" y="20" width="${W - 40}" height="${H - 40}" fill="var(--ink)" mask="url(#${maskId})" opacity="0.92"/>
    </svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${spike.name} double-pass plate">
    <defs><mask id="${maskId}" mask-type="luminance"><image href="${maskUrl}" width="${W}" height="${H}"/></mask></defs>
    ${frame}
    <rect x="20" y="20" width="${W - 40}" height="${H - 40}" fill="var(--ink)" mask="url(#${maskId})" opacity="0.56"/>
    <g opacity="0.62">${screenMarks}</g>
  </svg>`;
}
