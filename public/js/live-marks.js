const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function mountSporeFace(svg, opts = {}) {
  const maskCut = svg.querySelector("[data-facemask]");
  const e1 = svg.querySelector("[data-e1]");
  const e2 = svg.querySelector("[data-e2]");
  const e3 = svg.querySelector("[data-e3]");
  const body = svg.querySelector("[data-face-body]");
  const reduced = reducedMotion();
  const reach = opts.reach ?? 520;

  let tx = 0;
  let ty = 0;
  let cx = 0;
  let cy = 0;
  let tAwake = opts.alwaysAwake ? 1 : 0;
  let cAwake = opts.alwaysAwake ? 1 : 0;
  let blink = 0;
  let bounce = 0;
  let raf = 0;
  let blinkTimer = 0;
  let idleTimer = 0;
  let lastPointerAt = 0;

  const restMask = { x: 41.5, y: 23.5, r: 19.5 };
  const restEyes = [
    { x: 38.2, y: 23.8, rx: 3.1, ry: 3.1 },
    { x: 47.4, y: 28.4, rx: 2.5, ry: 2.5 },
    { x: 45.2, y: 16.4, rx: 1.5, ry: 1.5 },
  ];
  const frontEyes = [
    { x: 26.2, y: 33.4, rx: 3.1, ry: 3.3 },
    { x: 37.8, y: 33.4, rx: 2.7, ry: 2.9 },
    { x: 32.0, y: 24.4, rx: 1.55, ry: 1.55 },
  ];

  const lerp = (a, b, t) => a + (b - a) * t;

  const render = () => {
    const k = cAwake;
    if (maskCut) {
      maskCut.setAttribute("cx", lerp(restMask.x, 32 + cx * 5.8, k).toFixed(2));
      maskCut.setAttribute("cy", lerp(restMask.y, 32 + cy * 5.4, k).toFixed(2));
      maskCut.setAttribute("r", lerp(restMask.r, 17.6, k).toFixed(2));
    }
    const lookOffX = cx * 7.6 * k;
    const lookOffY = cy * 6.8 * k;
    const blinkFactor = blink > 0.5 ? 0.16 : 1;
    const nodes = [e1, e2, e3];
    for (let i = 0; i < 3; i++) {
      const el = nodes[i];
      if (!el) continue;
      el.setAttribute("cx", lerp(restEyes[i].x, frontEyes[i].x + lookOffX, k).toFixed(2));
      el.setAttribute("cy", lerp(restEyes[i].y, frontEyes[i].y + lookOffY, k).toFixed(2));
      el.setAttribute("rx", lerp(restEyes[i].rx, frontEyes[i].rx, k).toFixed(2));
      el.setAttribute("ry", (lerp(restEyes[i].ry, frontEyes[i].ry, k) * blinkFactor).toFixed(2));
    }
    if (body) {
      const sx = 1 + bounce * 0.11;
      const sy = 1 - bounce * 0.1;
      body.setAttribute("transform", `translate(32 32) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-32 -32)`);
    }
  };

  const tick = () => {
    raf = 0;
    cx += (tx - cx) * 0.14;
    cy += (ty - cy) * 0.14;
    cAwake += (tAwake - cAwake) * 0.11;
    bounce *= 0.78;
    render();
    if (
      Math.abs(tx - cx) > 0.003 ||
      Math.abs(ty - cy) > 0.003 ||
      Math.abs(tAwake - cAwake) > 0.003 ||
      Math.abs(bounce) > 0.004
    ) {
      raf = requestAnimationFrame(tick);
    }
  };

  const wakeLoop = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const scheduleBlink = () => {
    blinkTimer = window.setTimeout(() => {
      if (cAwake > 0.3) {
        blink = 1;
        wakeLoop();
        window.setTimeout(() => {
          blink = 0;
          wakeLoop();
        }, 120);
      }
      scheduleBlink();
    }, 2200 + Math.random() * 2600);
  };

  const scheduleIdle = () => {
    idleTimer = window.setTimeout(() => {
      if (Date.now() - lastPointerAt > 1800) {
        const angle = Math.random() * Math.PI * 2;
        const mag = 0.25 + Math.random() * 0.55;
        tx = Math.cos(angle) * mag;
        ty = Math.sin(angle) * mag * 0.7;
        tAwake = Math.random() < 0.18 ? 0.25 : 1;
        wakeLoop();
      }
      scheduleIdle();
    }, 1900 + Math.random() * 1900);
  };

  window.addEventListener("pointermove", (ev) => {
    if (reduced) return;
    lastPointerAt = Date.now();
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const dx = ev.clientX - (rect.left + rect.width / 2);
    const dy = ev.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    const norm = Math.max(dist, 1);
    const mag = Math.min(1, dist / (reach * 0.65));
    tx = (dx / norm) * mag;
    ty = (dy / norm) * mag;
    tAwake = 1;
    wakeLoop();
  }, { passive: true });

  svg.addEventListener("pointerdown", () => {
    if (reduced) return;
    bounce = 1;
    tAwake = 1;
    blink = 1;
    wakeLoop();
    window.setTimeout(() => {
      blink = 0;
      wakeLoop();
    }, 125);
  });

  render();
  if (!reduced) {
    scheduleBlink();
    scheduleIdle();
  }
}

const HAND_POSES = [
  { palmWidth: 52, leftLen: 18, rightLen: 30, root: 6, weight: 8.6, f0: 22.3, f1: 30.0, f2: 22.3, dotX: 82.1, dotY: 14.1, dotR: 5.5, tilt: 0 },
  { palmWidth: 46, leftLen: 12, rightLen: 26, root: 5.5, weight: 8.1, f0: 32.0, f1: 21.5, f2: 17.5, dotX: 36.5, dotY: 6.5, dotR: 5.2, tilt: -4.5 },
  { palmWidth: 56, leftLen: 14, rightLen: 31, root: 6, weight: 9.0, f0: 18.0, f1: 24.5, f2: 31.5, dotX: 84.5, dotY: 12.0, dotR: 5.6, tilt: 5.0 },
  { palmWidth: 49, leftLen: 21, rightLen: 24, root: 5.2, weight: 9.2, f0: 19.5, f1: 23.0, f2: 19.5, dotX: 48.0, dotY: 13.5, dotR: 6.4, tilt: 1.5 },
  { palmWidth: 54, leftLen: 25, rightLen: 28, root: 6, weight: 8.4, f0: 27.5, f1: 30.5, f2: 27.5, dotX: 16.5, dotY: 16.0, dotR: 5.3, tilt: -3.0 },
];

const HAND_KEYS = ["palmWidth", "leftLen", "rightLen", "root", "weight", "f0", "f1", "f2", "dotX", "dotY", "dotR", "tilt"];
const r2 = (v) => Math.round(v * 100) / 100;
const easeInOut = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));

function mountHandMark(svg) {
  const tiltEl = svg.querySelector("[data-hand-tilt]");
  const strokesEl = svg.querySelector("[data-hand-strokes]");
  const palmEl = svg.querySelector("[data-h-palm]");
  const f0El = svg.querySelector("[data-h-f0]");
  const f1El = svg.querySelector("[data-h-f1]");
  const f2El = svg.querySelector("[data-h-f2]");
  const cPalmEl = svg.querySelector("[data-hc-palm]");
  const cF0El = svg.querySelector("[data-hc-f0]");
  const cF1El = svg.querySelector("[data-hc-f1]");
  const cF2El = svg.querySelector("[data-hc-f2]");
  const dotEl = svg.querySelector("[data-h-dot]");
  const dotRimEl = svg.querySelector("[data-h-dot-rim]");
  const dotHaloEl = svg.querySelector("[data-h-dot-halo]");
  if (!tiltEl || !strokesEl || !palmEl || !f0El || !f1El || !f2El || !dotEl || reducedMotion()) return;

  const holdMs = 1150;
  const morphMs = 1350;
  const segMs = holdMs + morphMs;
  let start = null;

  const applyPose = (p) => {
    const cx = 48;
    const cy = 60;
    const rad = p.palmWidth / 2;
    const lx = cx - rad;
    const rx = cx + rad;
    const leftTop = cy - p.leftLen;
    const rightTop = cy - p.rightLen;
    const base = cy - p.root;
    const step = (rx - lx) / 4;
    const x0 = lx + step;
    const x1 = lx + step * 2;
    const x2 = lx + step * 3;
    const tipBase = base - p.root;

    const dPalm = `M${r2(lx)} ${r2(leftTop)}V${cy}A${r2(rad)} ${r2(rad)} 0 0 0 ${r2(rx)} ${cy}V${r2(rightTop)}`;
    const d0 = `M${r2(x0)} ${r2(base)}V${r2(tipBase - p.f0)}`;
    const d1 = `M${r2(x1)} ${r2(base)}V${r2(tipBase - p.f1)}`;
    const d2 = `M${r2(x2)} ${r2(base)}V${r2(tipBase - p.f2)}`;
    const dx = String(r2(p.dotX));
    const dy = String(r2(p.dotY));
    const dr = String(r2(p.dotR));

    tiltEl.setAttribute("transform", `rotate(${r2(p.tilt)} 48 56)`);
    strokesEl.setAttribute("stroke-width", String(r2(p.weight * 1.12)));
    palmEl.setAttribute("d", dPalm);
    f0El.setAttribute("d", d0);
    f1El.setAttribute("d", d1);
    f2El.setAttribute("d", d2);
    if (cPalmEl) cPalmEl.setAttribute("d", dPalm);
    if (cF0El) cF0El.setAttribute("d", d0);
    if (cF1El) cF1El.setAttribute("d", d1);
    if (cF2El) cF2El.setAttribute("d", d2);
    dotEl.setAttribute("cx", dx);
    dotEl.setAttribute("cy", dy);
    dotEl.setAttribute("r", dr);
    if (dotRimEl) {
      dotRimEl.setAttribute("cx", dx);
      dotRimEl.setAttribute("cy", dy);
      dotRimEl.setAttribute("r", dr);
    }
    if (dotHaloEl) {
      dotHaloEl.setAttribute("cx", dx);
      dotHaloEl.setAttribute("cy", dy);
      dotHaloEl.setAttribute("r", String(r2(p.dotR * 1.9)));
    }
  };

  const loop = (now) => {
    if (start === null) start = now;
    const elapsed = Math.max(0, now - start);
    const idx = Math.floor(elapsed / segMs) % HAND_POSES.length;
    const local = elapsed % segMs;
    const from = HAND_POSES[idx];
    const to = HAND_POSES[(idx + 1) % HAND_POSES.length];
    const u = easeInOut(Math.max(0, Math.min(1, (local - holdMs) / morphMs)));
    const breathe = Math.sin((now / 2600) * Math.PI * 2);
    const p = {};
    for (const k of HAND_KEYS) {
      p[k] = from[k] + (to[k] - from[k]) * u;
    }
    p.tilt += breathe * 2.1;
    p.dotY += Math.cos((now / 2600) * Math.PI * 2) * 1.1;
    p.dotR += breathe * 0.25;
    applyPose(p);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function bindFooterPeek() {
  const peek = document.querySelector(".peek");
  if (!peek) return;
  const sync = () => {
    const rect = peek.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.bottom + 40) / (rect.height + 40)));
    const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 6;
    const value = end ? 1 : progress;
    peek.style.setProperty("--peek", value.toFixed(3));
  };
  window.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync, { passive: true });
  sync();
}

document.querySelectorAll("svg[data-spore-face]").forEach((svg) => {
  mountSporeFace(svg, { alwaysAwake: true, reach: 520 });
});
document.querySelectorAll("svg[data-hand-mark]").forEach((svg) => {
  mountHandMark(svg);
});
bindFooterPeek();
