export const ORBIT_RING_D =
  "M121.02 32.78 A72 72 0 1 1 105.8 8.43 A12 12 0 0 1 94.54 29.62 A48 48 0 1 0 104.68 45.85 A12 12 0 0 1 121.02 32.78 Z";
export const ORBIT_DOT_D =
  "M121.39 10.01 a12.6 12.6 0 1 0 25.2 0 a12.6 12.6 0 1 0 -25.2 0 Z";

export const SPIKE_META = {
  sundog:     { screen: "stipple",    frameStyle: "elevation", archetype: "elevation", stamp: "19MB LoRA · 18/18", flux: "/plates/src/flux2-v2-sundog.jpg" },
  spore:      { screen: "stochastic", frameStyle: "botanical", archetype: "botanical", stamp: "LINUX 7.X · WASM",  flux: "/plates/src/flux2-v2-spore.jpg" },
  bitproof:   { screen: "bars",       frameStyle: "swiss",     archetype: "swiss",     stamp: "8B DPLL · WASM",    flux: "/plates/src/flux2-v2-bitproof.jpg" },
  scout:      { screen: "bars",       frameStyle: "swiss",     archetype: "graph",     stamp: "WEBMCP · FUZZ",     flux: "/plates/src/flux2-v2-scout.jpg" },
  train:      { screen: "stipple",    frameStyle: "elevation", archetype: "waves",     stamp: "WEBGPU · 0 GPU",    flux: "/plates/src/flux2-v2-train.jpg" },
  "mcp-trust":{ screen: "bars",       frameStyle: "swiss",     archetype: "swiss",     stamp: "7/7 BLOCKED · 3MS", flux: "/plates/src/flux2-v2-mcp-trust.jpg" },
  amber:      { screen: "stochastic", frameStyle: "botanical", archetype: "botanical", stamp: "PAUSE · RESUME",    flux: "/plates/src/flux2-v2-amber.jpg" },
  hand:       { screen: "stipple",    frameStyle: "botanical", archetype: "target",    stamp: "DOM · CLEF",        flux: "/plates/src/flux2-v2-hand.jpg" },
  blank:      { screen: "stipple",    frameStyle: "elevation", archetype: "grid",      stamp: "1 DO · LEASES",     flux: "/plates/src/flux2-v2-blank.jpg" },
  cloudterm:  { screen: "bars",       frameStyle: "swiss",     archetype: "terminal",  stamp: "0MS READ · NO WASM",flux: "/plates/src/flux2-v2-cloudterm.jpg" },
  port:       { screen: "stipple",    frameStyle: "elevation", archetype: "elevation", stamp: "CF INSTALL",        flux: "/plates/src/flux2-v2-port.jpg" },
  marionette: { screen: "stipple",    frameStyle: "elevation", archetype: "waves",     stamp: "NO IFS · NEURAL",   flux: "/plates/src/flux2-v2-marionette.jpg" },
  accrete:    { screen: "bars",       frameStyle: "swiss",     archetype: "grid",      stamp: "ISOLATE CLI",       flux: "/plates/src/flux2-v2-accrete.jpg" },
  radar:      { screen: "stipple",    frameStyle: "elevation", archetype: "waves",     stamp: "537 PAPERS",        flux: "/plates/src/flux2-v2-radar.jpg" },
  tether:     { screen: "bars",       frameStyle: "elevation", archetype: "graph",     stamp: "TENSION · DIFF",    flux: "/plates/src/flux2-v2-tether.jpg" },
  teeth:      { screen: "bars",       frameStyle: "swiss",     archetype: "grid",      stamp: "MUTATION",          flux: "/plates/src/flux2-v2-teeth.jpg" },
  ghost:      { screen: "stochastic", frameStyle: "botanical", archetype: "target",    stamp: "CLICK · F1",        flux: "/plates/src/flux2-v2-ghost.jpg" },
};

export function metaForSpike(spike) {
  const m = SPIKE_META[spike.name];
  if (m) return m;
  return {
    screen: "stipple",
    frameStyle: "elevation",
    archetype: "elevation",
    stamp: `NO.${String(spike.n).padStart(2, "0")}`,
  };
}

export function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function orbitMarkSvg(dotFill = "currentColor", ringFill = "currentColor", size = 32) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -20 177 156" width="${size}" height="${Math.round(size * (156 / 177))}" aria-hidden="true"><path fill="${ringFill}" d="${ORBIT_RING_D}"/><path fill="${dotFill}" d="${ORBIT_DOT_D}"/></svg>`;
}

export function buildOrbitConstructionSvg() {
  const W = 680;
  const H = 360;
  const cx = 330;
  const cy = 186;
  const rng = mulberry32(hashStr("customer0-orbit-construction"));
  const dots = [];
  for (let x = 24; x < W - 20; x += 22) {
    for (let y = 24; y < H - 20; y += 22) {
      if (rng() > 0.16) dots.push(`<circle cx="${x}" cy="${y}" r="0.7" fill="var(--ink)" opacity="0.18"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="customer0 orbit geometry">
    ${dots.join("")}
    <rect x="18" y="18" width="${W - 36}" height="${H - 36}" fill="none" stroke="var(--ink)" stroke-width="0.75" opacity="0.28"/>
    <line x1="${cx}" y1="18" x2="${cx}" y2="${H - 18}" stroke="var(--ink)" stroke-width="0.6" stroke-dasharray="2 5" opacity="0.25"/>
    <line x1="18" y1="${cy}" x2="${W - 18}" y2="${cy}" stroke="var(--ink)" stroke-width="0.6" stroke-dasharray="2 5" opacity="0.25"/>
    <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="var(--ink)" stroke-width="0.65" stroke-dasharray="1.5 5" opacity="0.34"/>
    <circle cx="${cx}" cy="${cy}" r="88" fill="none" stroke="var(--ink)" stroke-width="0.65" stroke-dasharray="3 4" opacity="0.26"/>
    <g transform="translate(${cx - 72} ${cy - 78}) scale(1.333)">
      <path fill="var(--ink)" opacity="0.94" d="${ORBIT_RING_D}"/>
      <path fill="var(--ink)" d="${ORBIT_DOT_D}"/>
    </g>
    <line x1="${cx}" y1="${cy}" x2="${cx + 128}" y2="${cy - 128}" stroke="var(--ink)" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.65"/>
    <circle cx="${cx}" cy="${cy}" r="3" fill="var(--ink)"/>
    <text x="30" y="34" font-family="Obel Mono, ui-monospace, monospace" font-size="9.5" fill="var(--ink)" opacity="0.58">C0 · ORBIT CONSTRUCTION · 1-BIT MONOCHROME</text>
    <text x="${cx + 126}" y="${cy - 86}" font-family="Obel Mono, ui-monospace, monospace" font-size="9.5" fill="var(--ink)" opacity="0.72">DOT -45° · R+1.15s</text>
    <text x="${cx + 114}" y="${cy + 16}" font-family="Obel Mono, ui-monospace, monospace" font-size="9" fill="var(--ink)" opacity="0.55">GAP -62° → -28°</text>
    <text x="${W - 30}" y="${H - 26}" text-anchor="end" font-family="Obel Mono, ui-monospace, monospace" font-size="9" fill="var(--ink)" opacity="0.48">ONE RING · ONE ESCAPING DOT</text>
  </svg>`;
}
