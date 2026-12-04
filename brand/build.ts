import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { num, UNIT } from "./geometry";

export const COLOR = {
  ink: "#0a0a0a",
  paper: "#ffffff",
  accent: "#0a0a0a",
  text: "#fafafa",
  inkText: "#0a0a0a",
} as const;

const ORBIT_RING_D =
  "M121.02 32.78 A72 72 0 1 1 105.8 8.43 A12 12 0 0 1 94.54 29.62 A48 48 0 1 0 104.68 45.85 A12 12 0 0 1 121.02 32.78 Z";
const ORBIT_DOT_D =
  "M121.39 10.01 a12.6 12.6 0 1 0 25.2 0 a12.6 12.6 0 1 0 -25.2 0 Z";

const root = join(import.meta.dir, "..");
const out = join(root, "public", "brand");
mkdirSync(join(out, "png"), { recursive: true });

const orbitSvg = (ring: string, dot: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -20 177 156" role="img" aria-label="${label}"><path fill="${ring}" d="${ORBIT_RING_D}"/><path fill="${dot}" d="${ORBIT_DOT_D}"/></svg>\n`;

const tile = (share: number, corner: number, background: string, fill: string) => {
  const size = 512;
  const vbW = 177;
  const vbH = 156;
  const scale = (size * share) / Math.max(vbW, vbH);
  const x = (size - vbW * scale) / 2 + 24 * scale;
  const y = (size - vbH * scale) / 2 + 20 * scale;
  const rect =
    background === "none"
      ? ""
      : corner > 0
        ? `<rect width="${size}" height="${size}" rx="${num(size * corner)}" fill="${background}"/>`
        : `<rect width="${size}" height="${size}" fill="${background}"/>`;
  const transform = `translate(${num(x)} ${num(y)}) scale(${num(scale)})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="customer0">${rect}<g transform="${transform}"><path fill="${fill}" d="${ORBIT_RING_D}"/><path fill="${fill}" d="${ORBIT_DOT_D}"/></g></svg>\n`;
};

const wordmark = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 156" role="img" aria-label="customer0"><g transform="translate(24 20)"><path fill="${fill}" d="${ORBIT_RING_D}"/><path fill="${fill}" d="${ORBIT_DOT_D}"/></g><text x="206" y="106" fill="${fill}" font-family="Obel Mono, ui-monospace, monospace" font-size="74" font-weight="600" letter-spacing="-2">customer0</text></svg>\n`;

const social = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" role="img" aria-label="customer0"><rect width="1200" height="630" fill="${COLOR.ink}"/><g transform="translate(120 165) scale(1.25)"><path fill="${COLOR.text}" d="${ORBIT_RING_D}"/><path fill="${COLOR.text}" d="${ORBIT_DOT_D}"/></g><text x="96" y="458" fill="${COLOR.text}" font-family="Obel Mono, ui-monospace, monospace" font-size="60" font-weight="600" letter-spacing="-1.5">customer0</text><text x="96" y="514" fill="#a0a0a0" font-family="Obel Mono, ui-monospace, monospace" font-size="24">Small experiments on Cloudflare. Use the platform first.</text></svg>\n`;

const files: Record<string, string> = {
  "mark.svg": orbitSvg(COLOR.inkText, COLOR.inkText, "customer0"),
  "mark-dark.svg": orbitSvg(COLOR.text, COLOR.text, "customer0"),
  "mark-mono.svg": orbitSvg("currentColor", "currentColor", "customer0"),
  "wordmark-light.svg": wordmark(COLOR.inkText),
  "wordmark-dark.svg": wordmark(COLOR.text),
  "icon.svg": tile(0.66, 0.22, COLOR.ink, COLOR.text),
  "icon-light.svg": tile(0.66, 0.22, COLOR.paper, COLOR.inkText),
  "icon-maskable.svg": tile(0.5, 0, COLOR.ink, COLOR.text),
  "icon-apple.svg": tile(0.64, 0, COLOR.ink, COLOR.text),
  "favicon.svg": tile(0.88, 0.22, COLOR.ink, COLOR.text),
  "social.svg": social(),
};

for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text);

const RASTERS: readonly (readonly [string, string, number])[] = [
  ["icon.svg", "icon-192.png", 192],
  ["icon.svg", "icon-512.png", 512],
  ["icon-maskable.svg", "maskable-192.png", 192],
  ["icon-maskable.svg", "maskable-512.png", 512],
  ["icon-apple.svg", "apple-touch-icon.png", 180],
  ["favicon.svg", "favicon-32.png", 32],
  ["favicon.svg", "favicon-16.png", 16],
];

for (const [source, target, size] of RASTERS) {
  await sharp(Buffer.from(files[source] ?? ""), { density: (72 * size * 4) / 512 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(join(out, "png", target));
}

await sharp(Buffer.from(files["social.svg"] ?? ""), { density: 144 })
  .resize(1200, 630)
  .png({ compressionLevel: 9 })
  .toFile(join(out, "social.png"));

writeFileSync(join(out, "index.html"), readFileSync(join(root, "assets", "brand.html"), "utf8"));
writeFileSync(
  join(out, "tokens.json"),
  `${JSON.stringify(
    {
      family: "customer0",
      polarity: "pure-black-and-white",
      geometry: { radius: UNIT.radius, stroke: UNIT.stroke, ends: "round", viewBox: "-24 -20 177 156" },
      color: COLOR,
      font: {
        sans: "Obel Mono",
        mono: "Obel Mono",
        woff2: "/fonts/ObelMono-VF.woff2",
        license: "SIL OFL 1.1",
      },
    },
    null,
    2,
  )}\n`,
);

console.log(`brand: ${Object.keys(files).length} SVGs, ${RASTERS.length} PNGs, social card, page`);
