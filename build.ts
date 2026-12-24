import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildAnimatedPlate, compileAllPlates, compileAstronaut } from "./compile-plates";
import { LEDGER_URL, receiptUrl, verifyProofs } from "./verify-receipts.mjs";

type Spike = {
  n: number;
  name: string;
  line: string;
  url: string;
  repo: string;
  llms?: string;
  verdict: string;
  evidence: string;
  shipped: string;
};

const root = import.meta.dir;
const out = join(root, "public");
const spikes: Spike[] = JSON.parse(readFileSync(join(root, "spikes.json"), "utf8"));
// Throws, and stops the build, if any receipt or signature does not check out.
const proofs = verifyProofs(JSON.parse(readFileSync(join(root, "proofs.json"), "utf8")));
const site = ["https:", "", "customer0.dev"].join("/");
const subtitle = "Small experiments built on Cloudflare Workers and Durable Objects. Try things directly on the platform and keep what works.";

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const escapeXml = (text: string) => escape(text).replaceAll("'", "&apos;");
const rfc822 = (date: string) => new Date(`${date}T12:00:00Z`).toUTCString();

const ORBIT_RING_D =
  "M121.02 32.78 A72 72 0 1 1 105.8 8.43 A12 12 0 0 1 94.54 29.62 A48 48 0 1 0 104.68 45.85 A12 12 0 0 1 121.02 32.78 Z";
const ORBIT_DOT_D =
  "M121.39 10.01 a12.6 12.6 0 1 0 25.2 0 a12.6 12.6 0 1 0 -25.2 0 Z";

const SUN_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
const MOON_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

const CF_PATH_RIGHT =
  "M275.125 68.25C311.507 68.25 341 97.9335 341 134.55C341 141.077 340.063 147.385 338.317 153.343C337.848 154.943 336.363 156 334.706 156H243.056C241.697 156 240.76 154.628 241.247 153.351L242.999 148.76C248.595 134.03 264.56 121.963 279.331 121.256L307.33 119.813C308.826 119.736 310 118.492 310 116.985C310 115.485 308.838 114.245 307.351 114.157L281.059 112.601C266.924 111.877 260.018 99.2932 263.82 86.179L268.195 71.0866C268.64 69.5514 269.971 68.4343 271.557 68.3476C272.738 68.2831 273.928 68.25 275.125 68.25Z";
const CF_PATH_LEFT =
  "M184.062 0C222 0 253.868 26.1297 262.882 61.4824C263.26 62.967 263.142 64.5333 262.601 65.9662L255.383 85.0897C249.787 99.8196 235.406 112.593 219.134 112.593L93.7928 114.043C92.2801 114.061 91.063 115.3 91.0625 116.823C91.0625 118.344 92.2776 119.585 93.789 119.605L217.365 121.248C231.531 121.248 238.406 134.556 234.606 147.671L233.011 153.189C232.53 154.855 231.014 156 229.291 156H3.90889C1.98075 156 0.330745 154.574 0.17634 152.64C0.0594555 151.175 0 149.695 0 148.2C0 119.723 21.6617 96.3403 49.306 93.8266C48.7387 91.2419 48.4375 88.5564 48.4375 85.8C48.4375 65.3379 64.919 48.75 85.25 48.75C93.3413 48.75 100.822 51.3789 106.897 55.8321C117.716 23.3806 148.176 0 184.062 0Z";

const CF_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 341 156" width="48" height="22" role="img" aria-label="Cloudflare" class="cf-mark"><path d="${CF_PATH_RIGHT}" fill="currentColor" opacity="0.52"/><path d="${CF_PATH_LEFT}" fill="currentColor"/></svg>`;

const DRAGON_BODY: ReadonlyArray<readonly [number, number]> = [
  [28, 0], [30, 0], [26, 2], [28, 2], [30, 2], [32, 2], [24, 4], [26, 4], [28, 4], [30, 4], [32, 4], [34, 4],
  [0, 6], [22, 6], [24, 6], [26, 6], [28, 6], [30, 6], [0, 8], [2, 8], [20, 8], [22, 8], [24, 8], [26, 8],
  [2, 10], [4, 10], [10, 10], [12, 10], [14, 10], [16, 10], [18, 10], [20, 10], [22, 10], [24, 10],
  [4, 12], [6, 12], [8, 12], [10, 12], [12, 12], [14, 12], [16, 12], [18, 12], [20, 12], [22, 12], [24, 12],
  [6, 14], [8, 14], [10, 14], [12, 14], [14, 14], [16, 14], [18, 14], [20, 14], [22, 14],
  [8, 16], [10, 16], [18, 16], [20, 16], [8, 18], [18, 18],
];
const WING_UP: ReadonlyArray<readonly [number, number]> = [
  [12, 2], [14, 2], [14, 4], [16, 4], [18, 4], [16, 6], [18, 6], [20, 6], [22, 6], [18, 8], [20, 8], [22, 8], [24, 8],
];
const WING_DOWN: ReadonlyArray<readonly [number, number]> = [
  [18, 6], [20, 6], [22, 6], [24, 6], [16, 8], [18, 8], [20, 8], [22, 8], [14, 10], [16, 10], [18, 10], [12, 12], [14, 12],
];
const BELLY: ReadonlyArray<readonly [number, number]> = [
  [12, 12], [14, 12], [16, 12], [18, 12], [20, 12], [22, 12], [14, 14], [16, 14], [18, 14], [20, 14],
];
const FIRE: ReadonlyArray<readonly [number, number, string]> = [
  [36, 4, "f1 hot"], [40, 2, "f2"], [40, 6, "f2"], [44, 0, "f3 hot"], [44, 4, "f3"], [46, 8, "f3"],
  [50, 2, "f4 hot"], [52, 6, "f4"], [56, 4, "f4"],
];
const pxRect = (x: number, y: number, cls?: string) =>
  `<rect x="${x}" y="${y}" width="2" height="2"${cls ? ` class="${cls}"` : ""}/>`;

const DRAGON_SVG = `<span class="dragon" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 20" width="64" height="20" shape-rendering="crispEdges">${DRAGON_BODY.map(([x, y]) => pxRect(x, y)).join("")}<g class="wing-up">${WING_UP.map(([x, y]) => pxRect(x, y)).join("")}</g><g class="wing-down">${WING_DOWN.map(([x, y]) => pxRect(x, y)).join("")}</g><g class="belly">${BELLY.map(([x, y]) => pxRect(x, y)).join("")}</g>${pxRect(30, 2, "eye")}<g class="fire">${FIRE.map(([x, y, cls]) => pxRect(x, y, cls)).join("")}</g></svg></span>`;

rmSync(join(out, "plates"), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const compiledPlates = await compileAllPlates(root);
const astronautSvg = await compileAstronaut(root);
cpSync(join(root, "assets", "fonts"), join(out, "fonts"), { recursive: true });
cpSync(join(root, "assets", "js"), join(out, "js"), { recursive: true });
cpSync(join(root, "assets", "plates"), join(out, "plates", "src"), { recursive: true });

const ordered = [...spikes].reverse();
const top3Names = ["sundog", "spore", "hand"];
const featured = top3Names.map((name) => spikes.find((s) => s.name === name)).filter((s): s is Spike => Boolean(s));

const plateOf = (s: Spike, slot: "feat" | "row") => buildAnimatedPlate(s, slot) ?? compiledPlates.get(s.name) ?? "";

const ssrFeaturedCard = (s: Spike) => `<a class="feat-card" href="${escape(s.url)}">
  <div class="plate">${plateOf(s, "feat")}</div>
  <div class="feat-head">
    <h2 class="feat-title"><span class="num">${String(s.n).padStart(2, "0")}</span><span class="nm">${escape(s.name)}</span></h2>
    <span class="num">${escape(s.shipped)}</span>
  </div>
  <p class="feat-line">${escape(s.line)}</p>
</a>`;

const llmsOf = (s: Spike) => s.llms ?? `${s.url}/llms.txt`;
const rowLinks = (s: Spike) =>
  [
    s.repo && `<a href="${escape(s.repo)}">source</a>`,
    llmsOf(s) && `<a href="${escape(llmsOf(s))}">${escape(llmsOf(s).split("/").at(-1)!)}</a>`,
    proofs.receipts.some((r) => r.project === s.name) && `<a href="#proofs">receipts</a>`,
  ].filter(Boolean).join(" · ");

const proofRow = (href: string, label: string, caught: string, kind: string) =>
  `<li><a href="${escape(href)}">${escape(label)}</a><span>${caught} · <b>✓</b> ${kind}</span></li>`;
const proofRows = [
  ...proofs.receipts.map((r) => proofRow(receiptUrl(r.id), r.label, `${r.caught}/${r.caught} broken copies caught`, "SHA-256")),
  proofRow(LEDGER_URL, "Firstlight: test of the prove engine", `${proofs.engine.caught}/${proofs.engine.caught} planted defects caught`, "Ed25519"),
];

const ssrLedgerRow = (s: Spike) => `<li>
  <a class="thumb" href="${escape(s.url)}">${plateOf(s, "row")}</a>
  <div>
    <div class="row-top">
      <h2><span class="num">${String(s.n).padStart(2, "0")}</span><a href="${escape(s.url)}">${escape(s.name)}</a></h2>
      <span class="num">${escape(s.shipped)}</span>
    </div>
    <p>${escape(s.line)}</p>
    <p class="ev">${escape(s.evidence)}</p>
    <p class="links">${rowLinks(s)}</p>
  </div>
</li>`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>customer0</title>
<meta name="description" content="${escape(subtitle)}">
<link rel="canonical" href="${site}/">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="alternate" type="application/json" href="/spikes.json">
<link rel="alternate" type="application/rss+xml" title="customer0" href="/rss.xml">
<link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/brand/png/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/brand/png/apple-touch-icon.png">
<link rel="preload" href="/fonts/ObelMono-VF.woff2" as="font" type="font/woff2" crossorigin>
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta property="og:title" content="customer0">
<meta property="og:description" content="${escape(subtitle)}">
<meta property="og:image" content="${site}/brand/social.png">
<meta property="og:url" content="${site}/">
<meta name="twitter:card" content="summary_large_image">
<script>
try {
  const saved = localStorage.getItem("c0-theme");
  const pref = saved === "dark" || saved === "light" ? saved : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", pref);
} catch {}
</script>
<style>
@font-face {
  font-family: "Obel Mono";
  src: url("/fonts/ObelMono-VF.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}
:root {
  --bg: #ffffff;
  --paper: #fafafa;
  --raise: #f4f4f4;
  --line: #e4e4e4;
  --ink: #0a0a0a;
  --text: #0a0a0a;
  --dim: #5c5c5c;
  --faint: #8f8f8f;
  --good: #15803d;
  --sans: "Obel Mono", ui-monospace, monospace;
  --mono: "Obel Mono", ui-monospace, monospace;
}
html[data-theme="dark"] {
  --bg: #0a0a0a;
  --paper: #111111;
  --raise: #161616;
  --line: #262626;
  --ink: #fafafa;
  --text: #fafafa;
  --dim: #a0a0a0;
  --faint: #666666;
  --good: #4ade80;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font: 400 14.5px/1.6 var(--sans);
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; }
.wrap {
  max-width: 1040px;
  margin: 0 auto;
  padding: max(30px, env(safe-area-inset-top)) 22px 72px;
}
header {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--line);
}
.id {
  display: flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
  min-width: 0;
}
.id h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
}
.id p {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: var(--dim);
}
.nav {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.seg {
  display: inline-flex;
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 2px;
  background: var(--raise);
}
.seg button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 26px;
  border: 0;
  background: transparent;
  color: var(--dim);
  padding: 0;
  border-radius: 5px;
  cursor: pointer;
}
.seg button.active {
  background: var(--bg);
  color: var(--text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
.section-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 26px 0 14px;
  font-family: var(--mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--dim);
}
.featured {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  padding-bottom: 30px;
  border-bottom: 1px solid var(--line);
}
.feat-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-decoration: none;
}
.plate {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink);
}
.plate svg {
  display: block;
  width: 100%;
  height: 100%;
}
.feat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.feat-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 7px;
}
.feat-card:hover .feat-title span.nm { text-decoration: underline; }
.num { font: 500 11.5px/1 var(--mono); color: var(--faint); }
.feat-line {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--dim);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
ol.ledger { list-style: none; padding: 0; margin: 0; }
.ledger li {
  display: grid;
  grid-template-columns: 126px minmax(0, 1fr);
  gap: 18px;
  padding: 18px 0;
  border-bottom: 1px solid var(--line);
  align-items: start;
}
.thumb {
  width: 126px;
  aspect-ratio: 3 / 2;
  border-radius: 7px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink);
  display: block;
}
.thumb svg { display: block; width: 100%; height: 100%; }
.row-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.row-top h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 7px;
}
.row-top h2 a { text-decoration: none; }
.row-top h2 a:hover { text-decoration: underline; }
.ledger p { margin: 5px 0 0; font-size: 13.5px; color: var(--dim); overflow-wrap: anywhere; }
.ledger p.ev { font-size: 12.5px; color: var(--dim); opacity: 0.9; }
.links {
  margin-top: 7px;
  font: 400 11.5px/1.4 var(--mono);
  color: var(--faint);
}
.links a { color: var(--dim); text-decoration: none; }
.links a:hover { text-decoration: underline; }
.proofs p { margin: 0; font-size: 13.5px; color: var(--dim); }
.proofs ul { list-style: none; padding: 0; margin: 14px 0 0; border-top: 1px solid var(--line); }
.proofs li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 18px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  font-size: 12.5px;
}
.proofs li a { text-decoration: none; }
.proofs li a:hover { text-decoration: underline; }
.proofs li span { color: var(--dim); }
.proofs b { color: var(--good); }
footer {
  position: relative;
  margin-top: 156px;
  padding-top: 22px;
  border-top: 1px solid var(--line);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  font: 400 12px/1.5 var(--mono);
  color: var(--faint);
}
footer a { color: var(--dim); text-decoration: none; }
footer a:hover { text-decoration: underline; }
.peek {
  pointer-events: none;
  position: absolute;
  bottom: 100%;
  left: 16px;
  width: min(152px, 34vw);
  height: 138px;
  overflow: hidden;
  color: var(--ink);
}
.peek .astronaut {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: auto;
  display: block;
  transform: translateY(calc((1 - var(--peek, 0)) * 100%)) rotate(calc((1 - var(--peek, 0)) * -10deg));
  transform-origin: 50% 100%;
}
.peek .astronaut svg {
  display: block;
  width: 100%;
  height: auto;
}
.footer-dragons {
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: 520px;
}
.footer-dragons p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dim);
}
.footer-dragons strong {
  font-weight: 600;
  color: var(--text);
}
.cf-mark {
  display: block;
  flex: none;
  color: var(--ink);
}
.dragon {
  display: inline-block;
  width: 64px;
  height: 20px;
  margin-left: 6px;
  vertical-align: -5px;
  color: var(--ink);
}
.dragon svg {
  display: block;
  width: 64px;
  height: 20px;
  fill: currentColor;
}
.dragon .wing-up { animation: 2.4s step-end infinite wing-up; }
.dragon .wing-down { animation: 2.4s step-end infinite wing-down; }
.dragon .belly { fill: var(--bg); opacity: 0; animation: 2.4s step-end infinite inhale; }
.dragon .eye { fill: var(--bg); }
.dragon .fire rect { fill: currentColor; opacity: 0; }
.dragon .fire .hot { opacity: 0; }
.dragon .fire .f1 { animation: 2.4s step-end infinite fire1; }
.dragon .fire .f2 { animation: 2.4s step-end infinite fire2; }
.dragon .fire .f3 { animation: 2.4s step-end infinite fire3; }
.dragon .fire .f4 { animation: 2.4s step-end infinite fire4; }
.footer-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
@keyframes wing-up {
  0%, 25%, 50%, 75% { opacity: 1; }
  12.5%, 37.5%, 62.5%, 87.5% { opacity: 0; }
}
@keyframes wing-down {
  0%, 25%, 50%, 75% { opacity: 0; }
  12.5%, 37.5%, 62.5%, 87.5% { opacity: 1; }
}
@keyframes inhale {
  0%, 40%, 75%, 100% { opacity: 0; }
  45%, 70% { opacity: 0.72; }
}
@keyframes fire1 {
  0%, 50% { opacity: 0; }
  52%, 82% { opacity: 0.95; }
  84%, 100% { opacity: 0; }
}
@keyframes fire2 {
  0%, 54% { opacity: 0; }
  56%, 80% { opacity: 0.75; }
  82%, 100% { opacity: 0; }
}
@keyframes fire3 {
  0%, 58% { opacity: 0; }
  60%, 78% { opacity: 0.58; }
  80%, 100% { opacity: 0; }
}
@keyframes fire4 {
  0%, 62% { opacity: 0; }
  64%, 74% { opacity: 0.36; }
  76%, 100% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .peek .astronaut { transform: none; animation: none; }
  .dragon .wing-up, .dragon .wing-down, .dragon .belly, .dragon .fire rect { animation: none; }
}
a:focus-visible, button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
@media (max-width: 780px) {
  header { flex-wrap: wrap; }
  .featured { grid-template-columns: 1fr; }
  .ledger li { grid-template-columns: 96px minmax(0, 1fr); gap: 12px; }
  .thumb { width: 96px; }
}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <a class="id" href="/">
      <span id="headerMark"><svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -20 177 156" width="38" height="33" aria-hidden="true"><path fill="var(--ink)" d="${ORBIT_RING_D}"/><path fill="var(--ink)" d="${ORBIT_DOT_D}"/></svg></span>
      <div>
        <h1>customer0</h1>
        <p>${escape(subtitle)}</p>
      </div>
    </a>
    <div class="nav">
      <div class="seg" role="group" aria-label="Theme">
        <button type="button" data-theme-btn="light" aria-label="Light theme" title="Light">${SUN_ICON}</button>
        <button type="button" data-theme-btn="dark" aria-label="Dark theme" title="Dark">${MOON_ICON}</button>
      </div>
    </div>
  </header>

  <div class="section-bar">
    <span>Featured</span>
    <span>${featured.length} projects</span>
  </div>
  <section class="featured" id="featured">
${featured.map(ssrFeaturedCard).join("\n")}
  </section>

  <div class="section-bar">
    <span>Projects</span>
    <span>${ordered.length} projects</span>
  </div>
  <ol class="ledger" id="ledger">
${ordered.map(ssrLedgerRow).join("\n")}
  </ol>

  <section class="proofs" id="proofs">
    <div class="section-bar">
      <span>Verified by prove</span>
      <span>Open one to inspect or challenge it</span>
    </div>
    <p>prove runs working code next to deliberately broken copies. A receipt passes only if every broken copy is caught.</p>
    <p><b>✓</b> SHA-256: the evidence matches its receipt. <b>✓</b> Ed25519: Firstlight signed its test of prove itself. Receipts are not signed.</p>
    <ul>
${proofRows.join("\n")}
    </ul>
  </section>

  <footer>
    <div class="peek" aria-hidden="true">
      <div class="astronaut">${astronautSvg}</div>
    </div>
    <div class="footer-dragons">
      ${CF_LOGO}
      <p><strong>OSS experiments, not officially endorsed by Cloudflare.</strong> Here be dragons.${DRAGON_SVG}</p>
    </div>
    <div class="footer-meta">
      <a href="https://x.com/acoyfellow">@acoyfellow</a> · <a href="/spikes.json">spikes.json</a> · <a href="/rss.xml">rss</a> · <a href="/llms.txt">llms.txt</a>
    </div>
  </footer>
</div>

<script type="module" src="/js/live-marks.js"></script>

<script>
const syncThemeButtons = () => {
  const cur = document.documentElement.getAttribute("data-theme") || "light";
  document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themeBtn === cur);
  });
};
document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const next = btn.dataset.themeBtn;
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("c0-theme", next); } catch {}
    syncThemeButtons();
  });
});
syncThemeButtons();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
</script>
</body>
</html>
`;

const llms = `# customer0

> ${subtitle}

## Projects

${ordered.map((spike) => `- [${spike.name}](${llmsOf(spike) || spike.url}): ${spike.line}`).join("\n")}

## Verified by prove

Each receipt's evidence matches its SHA-256 digest. Receipts are not signed. Firstlight's test of the prove engine is signed with Ed25519.

${proofs.receipts.map((r) => `- [${r.label}](${receiptUrl(r.id)})`).join("\n")}
- [Firstlight: test of the prove engine](${LEDGER_URL})

## Data

- [spikes.json](${site}/spikes.json)
- [rss.xml](${site}/rss.xml)
`;

const sortedSpikes = [...spikes].sort((a, b) => b.n - a.n);
const latestShipped = sortedSpikes[0]?.shipped ?? "2026-10-28";
const rssItem = (spike: Spike) => {
  const summary = `${spike.line} ${spike.evidence}${spike.repo ? ` Source: ${spike.repo}` : ""}`;
  return `<item>
<title>${escapeXml(`${String(spike.n).padStart(2, "0")} ${spike.name}`)}</title>
<link>${escapeXml(spike.url)}</link>
<guid isPermaLink="true">${escapeXml(spike.url)}</guid>
<pubDate>${rfc822(spike.shipped)}</pubDate>
<description>${escapeXml(summary)}</description>
</item>`;
};

const atomNs = ["http:", "", "www.w3.org", "2005", "Atom"].join("/");
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="${atomNs}">
<channel>
<title>customer0</title>
<link>${site}/</link>
<atom:link href="${site}/rss.xml" rel="self" type="application/rss+xml"/>
<description>${escapeXml(subtitle)}</description>
<language>en-us</language>
<lastBuildDate>${rfc822(latestShipped)}</lastBuildDate>
${sortedSpikes.map(rssItem).join("\n")}
</channel>
</rss>
`;

const manifest = {
  name: "customer0",
  short_name: "customer0",
  start_url: "/",
  display: "standalone",
  description: subtitle,
  background_color: "#0a0a0a",
  theme_color: "#0a0a0a",
  icons: [
    { src: "/brand/png/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/brand/png/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/brand/png/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
    { src: "/brand/png/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    { src: "/brand/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
  ],
};

const files = {
  "index.html": html,
  "llms.txt": llms,
  "rss.xml": rss,
  "spikes.json": `${JSON.stringify(spikes, null, 1)}\n`,
  "manifest.webmanifest": `${JSON.stringify(manifest, null, 1)}\n`,
};
const version = createHash("sha256").update(Object.values(files).join("")).digest("hex").slice(0, 12);

const worker = `const CACHE = "c0-${version}";
const FILES = [
  "/",
  "/llms.txt",
  "/rss.xml",
  "/spikes.json",
  "/manifest.webmanifest",
  "/fonts/ObelMono-VF.woff2",
  "/brand/mark.svg",
  "/brand/mark-dark.svg",
  "/brand/favicon.svg",
  "/brand/png/icon-192.png"
];
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then((response) => { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(event.request, copy)); return response; }).catch(() => caches.match(event.request).then((hit) => hit ?? caches.match("/"))));
});
`;

for (const [name, body] of Object.entries({ ...files, "sw.js": worker })) {
  writeFileSync(join(out, name), body);
}
console.log(`built ${spikes.length} projects (${compiledPlates.size} pure-vector SVGs), cache ${version}`);
