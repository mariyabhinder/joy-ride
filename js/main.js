/* ==========================================================
   Joyride — brick-built world (clouds, hills, trees, flowers)
   ========================================================== */
(() => {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const scene = document.getElementById("scene");
  const fx = document.getElementById("fx");

  /* ---------- helpers ---------- */
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];

  function el(tag, attrs = {}, parent) {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(h, target, amt) {
    const a = hexToRgb(h), b = hexToRgb(target);
    return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * amt)).join(",") + ")";
  }
  const lighten = (h, a) => mix(h, "#ffffff", a);
  const darken  = (h, a) => mix(h, "#1c2b40", a);

  /* ---------- generic brick builder ----------
     rows: array of strings, one char per stud; "." = empty
     palette: { char: color | [colors] }                    */
  const U = 10;      // stud pitch
  const BH = 12;     // brick height
  const SH = 3.6;    // stud height

  function buildBricks(svg, rows, palette, r, opts = {}) {
    const cols = Math.max(...rows.map((s) => s.length));
    const width = cols * U, height = rows.length * BH + SH + 1;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("shape-rendering", "geometricPrecision");
    const g = el("g", { transform: `translate(0 ${SH + 1})` }, svg);
    const filled = (x, y) => y >= 0 && y < rows.length && x < rows[y].length && rows[y][x] !== ".";
    const maxLen = opts.maxLen || 4;

    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        if (ch === ".") { x++; continue; }
        let run = 0;
        while (x + run < row.length && row[x + run] === ch) run++;
        let pos = x;
        while (pos < x + run) {
          const left = x + run - pos;
          let len = Math.min(left, 1 + Math.floor(r() * maxLen));
          if (left - len === 1 && len > 1) len--;        // avoid lonely 1-stud ends
          const c = Array.isArray(palette[ch]) ? pick(palette[ch], r) : palette[ch];
          drawBrick(g, pos, y, len, c, filled);
          pos += len;
        }
        x += run;
      }
    });
    return { width, height };
  }

  function drawBrick(g, cx, cy, len, c, filled) {
    const x = cx * U, y = cy * BH, w = len * U;
    el("rect", { x, y, width: w, height: BH, fill: c }, g);
    el("rect", { x, y, width: w, height: 2, fill: lighten(c, 0.3) }, g);
    el("rect", { x, y: y + BH - 2.2, width: w, height: 2.2, fill: darken(c, 0.2) }, g);
    el("rect", { x: x + w - 1.4, y, width: 1.4, height: BH, fill: darken(c, 0.14) }, g);
    el("rect", { x, y, width: 0.8, height: BH, fill: darken(c, 0.25), opacity: 0.5 }, g);
    for (let i = 0; i < len; i++) {
      if (filled(cx + i, cy - 1)) continue;
      const sx = x + i * U + 2.2;
      el("rect", { x: sx, y: y - SH, width: 5.6, height: SH + 0.5, rx: 0.9, fill: darken(c, 0.08) }, g);
      el("rect", { x: sx, y: y - SH, width: 4.4, height: SH + 0.5, rx: 0.9, fill: lighten(c, 0.08) }, g);
      el("rect", { x: sx + 0.7, y: y - SH + 0.6, width: 1.4, height: 2.2, rx: 0.5, fill: "#fff", opacity: 0.45 }, g);
    }
  }

  /* ---------- clouds ---------- */
  const CLOUDS = [
    ["....WWWW....", "..WWWWWWWW..", "WWWWWWWWWWWW"],
    ["...WWW.......", ".WWWWWW.WWW..", "WWWWWWWWWWWWW"],
    ["..WWW..", "WWWWWWW"],
    [".....WWW..", "..WWWWWWW.", "WWWWWWWWWW", ".WWWWWWWW."],
  ];
  const CLOUD_PAL = { W: ["#ffffff", "#f7fbff", "#ffffff"] };

  function buildClouds() {
    const box = document.getElementById("clouds");
    box.innerHTML = "";
    const lanes = [6, 14, 22, 10, 30, 18, 36];
    lanes.forEach((top, i) => {
      const r = mulberry32(100 + i);
      const shape = CLOUDS[i % CLOUDS.length];
      const c = document.createElement("div");
      c.className = "cloud";
      const studs = Math.max(...shape.map((s) => s.length));
      const w = studs * rand(0.9, 1.3);                 // vw
      const dur = rand(120, 220);
      c.style.cssText =
        `top:${top}%;width:${w}vw;min-width:${studs * 9}px;` +
        `--d:${dur.toFixed(0)}s;--delay:${(-((i + Math.random()) / lanes.length) * dur).toFixed(0)}s`;
      const svg = el("svg", {});
      buildBricks(svg, shape, CLOUD_PAL, r, { maxLen: 4 });
      c.appendChild(svg);
      box.appendChild(c);
    });
  }

  /* ---------- stepped brick hills ---------- */
  function hillRows(cols, maxRows, seed, waves) {
    const heights = [];
    for (let x = 0; x < cols; x++) {
      let h = 0;
      waves.forEach(([amp, freq, phase]) => { h += amp * Math.sin(x * freq + phase + seed); });
      heights.push(Math.max(1, Math.min(maxRows, Math.round(maxRows * 0.55 + h))));
    }
    const rows = [];
    for (let y = 0; y < maxRows; y++) {
      let s = "";
      for (let x = 0; x < cols; x++) s += maxRows - y <= heights[x] ? "G" : ".";
      rows.push(s);
    }
    return rows;
  }

  function buildHills() {
    const back = document.getElementById("hills-back");
    const front = document.getElementById("hills-front");
    back.innerHTML = front.innerHTML = "";
    buildBricks(back, hillRows(160, 10, 1.3, [[3.2, 0.045, 0], [1.6, 0.11, 2], [0.8, 0.23, 1]]),
      { G: ["#97d884", "#8fd27c", "#9fdd8c"] }, mulberry32(7));
    buildBricks(front, hillRows(160, 5, 4.1, [[1.8, 0.06, 1], [1, 0.15, 0]]),
      { G: ["#74cc5f", "#6cc659", "#7bd166"] }, mulberry32(9));
  }

  /* ---------- brick trees ---------- */
  const TREE = [
    "..GGGG..",
    ".GGGGGG.",
    "GGGGAGGG",
    "GAGGGGGG",
    "GGGGGGAG",
    ".GGGGGG.",
    "...TT...",
    "...TT...",
    "...TT...",
  ];
  const TREE_PAL = { G: ["#3fa34d", "#4cb35a", "#369445"], A: "#e8423f", T: "#7a4b2a" };

  function buildTrees() {
    const box = document.getElementById("trees");
    box.innerHTML = "";
    const spots = window.innerWidth < 640
      ? [{ l: 7, h: 15 }, { l: 93, h: 17 }]
      : [{ l: 5, h: 24 }, { l: 15, h: 17 }, { l: 85, h: 18 }, { l: 95, h: 25 }];
    spots.forEach((s, i) => {
      const svg = el("svg", { class: "tree" });
      buildBricks(svg, TREE, TREE_PAL, mulberry32(30 + i), { maxLen: 3 });
      svg.style.left = s.l + "%";
      svg.style.height = s.h + "vh";
      box.appendChild(svg);
    });
  }

  /* ---------- brick flowers on the baseplate ---------- */
  const FLOWER_COLORS = [
    { petal: "#ff3b3b", center: "#ffd500" },
    { petal: "#ffd500", center: "#ffffff" },
    { petal: "#ffffff", center: "#ffd500" },
    { petal: "#ff7eb6", center: "#fff2a8" },
    { petal: "#4aa3ff", center: "#ffffff" },
    { petal: "#b18cff", center: "#ffe066" },
    { petal: "#ff8a1f", center: "#fff2a8" },
  ];

  function flowerSVG(r) {
    const t = pick(FLOWER_COLORS, r);
    const svg = el("svg", { viewBox: "0 0 20 34" });
    // stem
    el("rect", { x: 9, y: 12, width: 2.2, height: 22, rx: 1, fill: "#2f8a37" }, svg);
    el("rect", { x: 9.4, y: 12, width: 0.7, height: 22, fill: "#5cc263" }, svg);
    // plant leaves piece
    const side = r() < 0.5 ? 1 : -1;
    el("path", { d: `M10 26 Q${10 + side * 9} ${21} ${10 + side * 10} ${16} Q${10 + side * 3} ${20} 10 23Z`, fill: "#3fae45" }, svg);
    el("path", { d: `M10 29 Q${10 - side * 7} ${26} ${10 - side * 8} ${22} Q${10 - side * 2} ${25} 10 27Z`, fill: "#4cbc52" }, svg);
    // 5-petal flower plate
    const petals = el("g", {}, svg);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = 10 + Math.cos(a) * 4.6, py = 10 + Math.sin(a) * 4.6;
      el("circle", { cx: px, cy: py + 0.7, r: 4, fill: darken(t.petal, 0.18) }, petals);
      el("circle", { cx: px, cy: py, r: 4, fill: t.petal }, petals);
    }
    // centre stud
    el("circle", { cx: 10, cy: 10.6, r: 2.9, fill: darken(t.center, 0.15) }, svg);
    el("circle", { cx: 10, cy: 10, r: 2.9, fill: t.center }, svg);
    el("circle", { cx: 9, cy: 9, r: 0.9, fill: "#fff", opacity: 0.8 }, svg);
    return svg;
  }

  function buildFlowers() {
    const bed = document.getElementById("flowerbed");
    bed.innerHTML = "";
    const r = mulberry32(2025);
    const w = window.innerWidth;
    const feetPct = 42;                       // matches .couple bottom (lawn * .42)
    const count = Math.round(w / 16);

    for (let i = 0; i < count; i++) {
      const depth = Math.pow(r(), 0.8);       // 0 = far, 1 = near
      const size = 14 + depth * 24;
      const bottomPct = 96 - depth * 92;
      const f = document.createElement("div");
      f.className = "flower";
      f.style.cssText =
        `left:${r() * w}px;bottom:calc(${bottomPct}% - ${size * 0.12}px);height:${size}px;width:${size * 0.59}px;` +
        `z-index:${bottomPct < feetPct - 4 ? 11 + Math.round(depth * 50) : 5};` +
        `--d:${(3 + r() * 2.5).toFixed(2)}s;--delay:${(-r() * 4).toFixed(2)}s`;
      f.appendChild(flowerSVG(r));
      bed.appendChild(f);
    }
  }

  /* ---------- the ride: heart iris → 3D scooter scene ----------
     Any element with data-ride-start starts it, data-ride-end ends it.
     Also available as joyride.startRide() / joyride.endRide().        */
  const RIDE_SRC = "js/ride.bundle.js";
  const rideEl = document.getElementById("ride");
  const stage = document.getElementById("ride-stage");
  const wipe = document.getElementById("brick-wipe");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let rideLoad = null, ride = null, busy = false, riding = false;

  function loadRide() {
    if (!rideLoad) {
      rideLoad = new Promise((resolve, reject) => {
        if (window.JoyrideRide) return resolve();
        const s = document.createElement("script");
        s.src = RIDE_SRC;
        s.onload = resolve;
        s.onerror = () => { rideLoad = null; reject(new Error("Could not load " + RIDE_SRC)); };
        document.head.appendChild(s);
      });
    }
    return rideLoad;
  }

  function getRide() {
    if (!ride) ride = window.JoyrideRide.create(stage);
    return ride;
  }

  /* Lego heart iris: the screen closes behind a blue studded baseplate
     with a pixel heart window (edged in yellow studded bricks) that shrinks
     shut; a red brick heart beats while loading, then the window grows
     back open onto the next scene. */
  const HEART_ROWS = [
    ".XXX...XXX.",
    "XXXXX.XXXXX",
    "XXXXXXXXXXX",
    "XXXXXXXXXXX",
    "XXXXXXXXXXX",
    ".XXXXXXXXX.",
    "..XXXXXXX..",
    "...XXXXX...",
    "....XXX....",
    ".....X.....",
  ];
  const HW = HEART_ROWS[0].length, HH = HEART_ROWS.length;
  const inHeart = (x, y) => y >= 0 && y < HH && x >= 0 && x < HW && HEART_ROWS[y][x] === "X";
  const cell = (x, y, fill, extra = "") =>
    `<rect x="${x + 0.04}" y="${y + 0.04}" width=".92" height=".92" rx=".12" fill="${fill}" ${extra}/>`;
  const stud = (x, y, c, hi) =>
    `<circle cx="${x + 0.5}" cy="${y + 0.52}" r=".3" fill="rgba(0,0,0,.22)"/>` +
    `<circle cx="${x + 0.5}" cy="${y + 0.46}" r=".3" fill="${c}"/>` +
    `<circle cx="${x + 0.43}" cy="${y + 0.39}" r=".13" fill="${hi}"/>`;
  let holeCells = "", rimCells = "", beatCells = "";
  for (let y = -1; y <= HH; y++) {
    for (let x = -1; x <= HW; x++) {
      if (inHeart(x, y)) {
        holeCells += `<rect x="${x - 0.02}" y="${y - 0.02}" width="1.04" height="1.04" fill="#000"/>`;
        beatCells += cell(x, y, "#E3000B") + stud(x, y, "#F0222B", "rgba(255,255,255,.55)");
      } else if (inHeart(x - 1, y) || inHeart(x + 1, y) || inHeart(x, y - 1) || inHeart(x, y + 1)) {
        rimCells += cell(x, y, "#FFD500", 'stroke="#D9A800" stroke-width=".06"') + stud(x, y, "#FFE04A", "rgba(255,255,255,.7)");
      }
    }
  }
  wipe.innerHTML =
    '<svg class="iris" width="100%" height="100%" aria-hidden="true">' +
      '<defs>' +
        '<pattern id="irisStuds" width="32" height="32" patternUnits="userSpaceOnUse">' +
          '<rect width="32" height="32" fill="#0057A8"/>' +
          '<rect width="32" height="1.5" fill="rgba(255,255,255,.08)"/>' +
          '<circle cx="16" cy="17.5" r="9" fill="rgba(0,0,0,.25)"/>' +
          '<circle cx="16" cy="16" r="9" fill="#1A6CC0"/>' +
          '<circle cx="13.5" cy="13.5" r="3.6" fill="rgba(255,255,255,.28)"/>' +
        '</pattern>' +
        '<mask id="irisMask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">' +
          '<rect width="100%" height="100%" fill="#fff"/>' +
          '<g id="irisHole">' + holeCells + '</g>' +
        '</mask>' +
      '</defs>' +
      '<rect width="100%" height="100%" fill="url(#irisStuds)" mask="url(#irisMask)"/>' +
      '<g id="irisRim">' + rimCells + '</g>' +
    '</svg>' +
    '<div class="iris-beat" aria-hidden="true"><svg viewBox="0 0 ' + HW + ' ' + HH + '">' + beatCells + '</svg></div>';
  const irisHole = document.getElementById("irisHole");
  const irisRim = document.getElementById("irisRim");

  function irisAt(k) {                 // k: 0 = closed, 1 = wide open
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.max(k * Math.hypot(W, H) * 2.6, 0.001);   // heart width in px
    const c = s / HW;                                         // one brick cell in px
    const tf = `translate(${W / 2} ${H / 2}) scale(${c}) translate(${-HW / 2} ${-HH * 0.45})`;
    irisHole.setAttribute("transform", tf);
    irisRim.setAttribute("transform", tf);
  }

  function animateIris(from, to, dur, ease) {
    return new Promise((done) => {
      if (reducedMotion) dur = 120;
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        irisAt(from + (to - from) * ease(p));
        if (p < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }
  const easeIn = (p) => p * p * p;
  const easeOutBack = (p) => { const c = 1.4; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };

  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

  async function coverScreen() {
    irisAt(1);
    wipe.classList.add("on");
    await animateIris(1, 0, 650, easeIn);
    wipe.classList.add("closed");       // little heart beats while loading
  }
  async function uncoverScreen() {
    await frame(); await frame();
    await new Promise((r) => setTimeout(r, reducedMotion ? 0 : 250));
    wipe.classList.remove("closed");
    await animateIris(0, 1, 800, (p) => Math.max(0, easeOutBack(p)));
    wipe.classList.remove("on");
  }

  /* ---------- game HUD: Reverse / Pause / Go + speedometer ---------- */
  const padBtns = [...rideEl.querySelectorAll("[data-drive]")];
  const kmhEl = rideEl.querySelector("[data-kmh]");
  const gearEl = rideEl.querySelector("[data-gear-label]");
  const hintEl = rideEl.querySelector("[data-hud-hint]");
  const GEARS = { "-1": "R", "0": "P", "1": "D" };
  let drive = 0, hudRaf = 0;

  function setDrive(dir) {
    drive = dir;
    if (ride && ride.setDrive) ride.setDrive(dir);
    padBtns.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.drive === dir)));
    gearEl.textContent = GEARS[dir];
    rideEl.dataset.gear = GEARS[dir];
    if (dir !== 0) hintEl.classList.add("gone");
  }

  function hudTick() {
    hudRaf = requestAnimationFrame(hudTick);
    if (!ride) return;
    if (ride.finished && !rideEl.classList.contains("finished")) {
      rideEl.classList.add("finished");   // story over: the scooter has pulled up for good
      releaseAll();
      padBtns.forEach((b) => { if (+b.dataset.drive > 0) b.disabled = true; });   // only "Go" is off; reverse stays
    } else if (!ride.finished && rideEl.classList.contains("finished")) {
      rideEl.classList.remove("finished");   // reversed back into the story
      padBtns.forEach((b) => { b.disabled = false; });
    }
    const kmh = Math.abs(Math.round(ride.kmh || 0));
    if (kmhEl.textContent !== String(kmh)) kmhEl.textContent = kmh;
  }

  /* Hold to ride: Go / Reverse only drive while a finger, mouse button or
     key is held on them. Several holds can overlap; the newest one wins,
     and when the last is let go the scooter brakes to a stop. */
  let holds = [];                       // [{ src, dir }] oldest → newest
  const applyHolds = () => setDrive(holds.length ? holds[holds.length - 1].dir : 0);
  function press(src, dir) {
    if (ride && ride.finished && dir > 0) return;
    holds = holds.filter((h) => h.src !== src);
    holds.push({ src, dir });
    applyHolds();
  }
  function release(src) {
    const n = holds.length;
    holds = holds.filter((h) => h.src !== src);
    if (holds.length !== n) applyHolds();
  }
  function releaseAll() { holds = []; applyHolds(); }

  const zap = (b) => { b.classList.remove("zap"); void b.offsetWidth; b.classList.add("zap"); };
  padBtns.forEach((b) => {
    const dir = +b.dataset.drive;
    if (dir === 0) {                    // Pause: one tap stops everything
      b.addEventListener("click", () => { releaseAll(); zap(b); });
      return;
    }
    b.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      e.preventDefault();               // no text selection / focus steal
      try { b.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
      press("p" + e.pointerId, dir);
      zap(b);
    });
    const up = (e) => release("p" + e.pointerId);
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
  });
  // no long-press menu on phones
  rideEl.querySelector(".pad").addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("blur", () => { if (riding) releaseAll(); });

  function resetHud() {
    rideEl.classList.remove("finished");
    padBtns.forEach((b) => { b.disabled = false; });
    hintEl.classList.remove("gone");
    holds = [];
    setDrive(0);
    kmhEl.textContent = "0";
  }

  async function startRide() {
    if (busy || riding) return;
    busy = true;
    const loading = loadRide();
    await coverScreen();
    rideEl.hidden = false;
    try {
      await loading;
      getRide().start();
      resetHud();
      cancelAnimationFrame(hudRaf);
      hudTick();
    } catch (err) {
      console.error(err);
      stage.innerHTML = '<p class="ride-error">The ride needs WebGL — try another browser.</p>';
    }
    riding = true;
    document.body.classList.add("riding");
    await uncoverScreen();
    rideEl.querySelector(".ride-back").focus({ preventScroll: true });
    busy = false;
  }

  async function endRide() {
    if (busy || !riding) return;
    busy = true;
    if (ride) ride.stop();            // freeze the frame so the wipe runs smoothly
    cancelAnimationFrame(hudRaf);
    await coverScreen();
    rideEl.hidden = true;
    riding = false;
    document.body.classList.remove("riding");
    await uncoverScreen();
    const startBtn = document.querySelector("[data-ride-start]");
    if (startBtn) startBtn.focus({ preventScroll: true });
    busy = false;
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-ride-start]")) startRide();
    else if (e.target.closest("[data-ride-end]")) endRide();
  });
  const keyDir = (k) => k === "arrowright" || k === "d" || k === "arrowup" || k === "w" ? 1
    : k === "arrowleft" || k === "a" || k === "arrowdown" || k === "s" ? -1
    : k === " " || k === "p" ? 0 : undefined;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return endRide();
    if (!riding || busy || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase(), dir = keyDir(k);
    if (dir === undefined) return;
    e.preventDefault();                 // no page scroll / click on a focused button
    if (e.repeat) return;
    const btn = padBtns.find((b) => +b.dataset.drive === dir);
    if (dir === 0) releaseAll(); else press("k" + k, dir);
    if (btn) zap(btn);
  });
  document.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (keyDir(k)) release("k" + k);
    if (k === " " && riding) e.preventDefault();
  });
  window.joyride = { startRide, endRide };

  // warm up in the background so the click feels instant
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
  idle(() => loadRide().then(() => idle(() => { try { getRide(); } catch (e) { /* created on demand */ } })).catch(() => {}));
  if (location.hash === "#ride") startRide();

  /* ---------- build ---------- */
  buildClouds();
  buildHills();
  buildTrees();
  buildFlowers();

  let resizeT, lastMobile = window.innerWidth < 640;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      buildFlowers();
      const mobile = window.innerWidth < 640;
      if (mobile !== lastMobile) { buildTrees(); lastMobile = mobile; }
    }, 150);
  });
})();
