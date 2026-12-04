import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compileAllPlates } from "./compile-plates";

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

const root = import.meta.dir;
const out = join(root, "public");
const spikes: Spike[] = JSON.parse(readFileSync(join(root, "spikes.json"), "utf8"));
const site = ["https:", "", "customer0.dev"].join("/");
const subtitle = "Small experiments on Cloudflare. Use the platform first, hit every sharp edge, and ship what works.";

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

rmSync(join(out, "plates"), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const compiledPlates = await compileAllPlates(root);
cpSync(join(root, "assets", "fonts"), join(out, "fonts"), { recursive: true });
cpSync(join(root, "assets", "js"), join(out, "js"), { recursive: true });
cpSync(join(root, "assets", "plates"), join(out, "plates", "src"), { recursive: true });

const ordered = [...spikes].reverse();
const top3Names = ["sundog", "spore", "bitproof"];
const featured = top3Names.map((name) => spikes.find((s) => s.name === name)).filter((s): s is Spike => Boolean(s));

const plateOf = (name: string) => compiledPlates.get(name) ?? "";

const ssrFeaturedCard = (s: Spike) => `<a class="feat-card" href="${escape(s.url)}" target="_blank" rel="noreferrer">
  <div class="plate">${plateOf(s.name)}</div>
  <div class="feat-head">
    <h2 class="feat-title"><span class="num">${String(s.n).padStart(2, "0")}</span><span class="nm">${escape(s.name)}</span></h2>
    <span class="num">${escape(s.shipped)}</span>
  </div>
  <p class="feat-line">${escape(s.line)}</p>
</a>`;

const ssrLedgerRow = (s: Spike) => `<li>
  <a class="thumb" href="${escape(s.url)}" target="_blank" rel="noreferrer">${plateOf(s.name)}</a>
  <div>
    <div class="row-top">
      <h2><span class="num">${String(s.n).padStart(2, "0")}</span><a href="${escape(s.url)}" target="_blank" rel="noreferrer">${escape(s.name)}</a></h2>
      <span class="num">${escape(s.shipped)}</span>
    </div>
    <p>${escape(s.line)}</p>
    <p class="ev">${escape(s.evidence)}</p>
    <p class="links">${s.repo ? `<a href="${escape(s.repo)}" target="_blank" rel="noreferrer">source</a> · ` : ""}<a href="${escape(s.url)}/llms.txt" target="_blank" rel="noreferrer">llms.txt</a></p>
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
.ledger p { margin: 5px 0 0; font-size: 13.5px; color: var(--dim); }
.ledger p.ev { font-size: 12.5px; color: var(--dim); opacity: 0.9; }
.links {
  margin-top: 7px;
  font: 400 11.5px/1.4 var(--mono);
  color: var(--faint);
}
.links a { color: var(--dim); text-decoration: none; }
.links a:hover { text-decoration: underline; }
footer {
  margin-top: 36px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  font: 400 12px/1.5 var(--mono);
  color: var(--faint);
}
footer a { color: var(--dim); text-decoration: none; }
footer a:hover { text-decoration: underline; }
a:focus-visible, button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
@media (max-width: 780px) {
  header { flex-wrap: wrap; }
  .featured { grid-template-columns: 1fr; }
  .ledger li { grid-template-columns: 96px 1fr; gap: 12px; }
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

  <footer>
    <span>customer0.dev</span>
    <span><a href="/spikes.json">spikes.json</a> · <a href="/rss.xml">rss</a> · <a href="/llms.txt">llms.txt</a></span>
  </footer>
</div>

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

${ordered.map((spike) => `- [${spike.name}](${spike.url}/llms.txt): ${spike.line}`).join("\n")}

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
