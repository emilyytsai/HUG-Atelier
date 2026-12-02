/*
 * The menu as a small solar system. The sun turns in the corner; opening the menu (hover,
 * keyboard focus or a tap) brings it out a little and the planets sweep in round it, lose
 * speed, and carry on very slowly in orbit. One that leaves the screen comes straight back
 * in at the other end of its orbit. Pointing at a planet holds them all still.
 * Each ball is a real surface map wrapped on a sphere, turned and lit from the sun.
 * Maps: Solar System Scope, CC BY 4.0. Nothing runs while the menu is shut but the sun.
 */
(() => {
  "use strict";

  const dock = document.querySelector("#nav .dock");
  const toggle = document.getElementById("nav-toggle");
  if (!dock || !toggle) return;
  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = window.matchMedia("(hover: hover)");
  const DIR = "/portfolio/assets/images/space/";
  const RAD = Math.PI / 180;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  // r: orbit; rest: the angle it settles at (0 right, 90 down); size: across; drift: degrees
  // a second once settled; spin: turns a second; tilt: of its axis; ecc, wob: how far from
  // a perfect circle, and how it wanders.
  const PLANETS = {
    earth: { r: 122, rest: 62, size: 38, drift: 0.62, spin: 0.035, tilt: 23, ecc: 0.035, air: [110, 180, 255] },
    moon: { r: 176, rest: 18, size: 24, drift: 0.5, spin: 0.018, tilt: 6, ecc: 0.05 },
    mars: { r: 238, rest: 47, size: 30, drift: 0.4, spin: 0.032, tilt: 25, ecc: 0.045, air: [255, 160, 120] },
    jupiter: { r: 308, rest: 70, size: 62, drift: 0.3, spin: 0.05, tilt: 3, ecc: 0.025 },
    saturn: { r: 366, rest: 29, size: 44, drift: 0.24, spin: 0.045, tilt: 20, ecc: 0.03, ring: true },
  };

  // ------------------------------------------------------------------ maps
  function map(name) {
    return new Promise((res) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(im, 0, 0);
        res({ w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data });
      };
      im.onerror = () => res(null);
      im.src = DIR + name;
    });
  }

  // A ball of n pixels across: for each pixel, where it lands on the map and which way it faces.
  function ball(n, tilt, tex) {
    const R = n / 2;
    const ct = Math.cos(tilt * RAD);
    const st = Math.sin(tilt * RAD);
    const px = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const nx = (x + 0.5 - R) / R;
        const ny = (y + 0.5 - R) / R;
        const d = Math.hypot(nx, ny);
        const a = Math.min(1, (1 - d) * R + 0.5); // a soft edge
        if (a <= 0) continue;
        const k = d > 0.999 ? 0.999 / d : 1;
        const X = nx * k;
        const Y = ny * k;
        const Z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y));
        const rx = X * ct + Y * st;
        const ry = -X * st + Y * ct;
        const u = (Math.atan2(rx, Z) / (Math.PI * 2)) * tex.w;
        const v = Math.min(tex.h - 1, Math.floor((Math.asin(Math.max(-1, Math.min(1, ry))) / Math.PI + 0.5) * tex.h));
        px.push({ x, y, X, Y, Z, u, row: v * tex.w, a });
      }
    }
    return px;
  }

  // ----------------------------------------------------------------- planets
  const orbs = Object.entries(PLANETS).map(([name, p], i) => {
    const el = dock.querySelector(".orb--" + name);
    const canvas = document.createElement("canvas");
    el.querySelector(".orb__ball").replaceChildren(canvas);
    return { name, el, canvas, g: canvas.getContext("2d"), i, ...p, th: p.rest, hold: 1, grow: 0, ready: false };
  });
  let unit = 1;

  function setup(o) {
    if (!o.tex) return;
    const css = o.size * unit;
    const n = Math.round(css * dpr);
    const pad = o.ring ? 1.2 : 0.1; // room round the ball, in ball widths
    const N = Math.round(n * (1 + 2 * pad)) | 1;
    o.n = n;
    o.N = N;
    o.off = Math.round((N - n) / 2);
    o.canvas.width = o.canvas.height = N;
    o.canvas.style.width = o.canvas.style.height = (N / dpr).toFixed(1) + "px";
    o.canvas.style.margin = (-(N / dpr - css) / 2).toFixed(1) + "px";
    o.px = ball(n, o.tilt, o.tex);
    o.img = o.g.createImageData(N, N);
    o.front = [];
    o.back = [];
    if (o.ring && o.ringTex) {
      const c = Math.cos(-o.tilt * RAD);
      const s = Math.sin(-o.tilt * RAD);
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const ax = (x + 0.5 - N / 2) / (n / 2);
          const ay = (y + 0.5 - N / 2) / (n / 2);
          const bx = ax * c + ay * s;
          const by = (-ax * s + ay * c) / 0.3;
          const t = (Math.hypot(bx, by) - 1.24) / (2.28 - 1.24);
          if (t <= 0 || t >= 1) continue;
          const q = Math.floor(t * o.ringTex.w) * 4;
          const R = o.ringTex.d;
          (by > 0 ? o.front : o.back).push([(y * N + x) * 4, R[q], R[q + 1], R[q + 2], (R[q + 3] / 255) * 0.95]);
        }
      }
    }
    o.ready = true;
  }

  function paint(o, t) {
    if (!o.ready) return;
    const D = o.img.data;
    D.fill(0);
    for (const [q, r, g, b, a] of o.back) {
      D[q] = r * 0.8;
      D[q + 1] = g * 0.8;
      D[q + 2] = b * 0.8;
      D[q + 3] = a * 255;
    }
    // Light from the sun: back along the orbit toward the corner, and a little from the front.
    const lx = -Math.cos(o.th * RAD) * 0.82;
    const ly = -Math.sin(o.th * RAD) * 0.82;
    const lz = 0.57;
    const T = o.tex.d;
    const w = o.tex.w;
    const turn = (((t * o.spin) % 1) + 1) * w;
    for (const p of o.px) {
      let u = (p.u - turn) % w;
      if (u < 0) u += w;
      const u0 = Math.floor(u) % w;
      const f = u - Math.floor(u);
      const q0 = (p.row + u0) * 4;
      const q1 = (p.row + ((u0 + 1) % w)) * 4;
      const lit = p.X * lx + p.Y * ly + p.Z * lz;
      const L = 0.07 + 1.25 * Math.pow(Math.max(0, lit * 0.9 + 0.1), 0.85);
      let r = (T[q0] + (T[q1] - T[q0]) * f) * L;
      let g = (T[q0 + 1] + (T[q1 + 1] - T[q0 + 1]) * f) * L;
      let b = (T[q0 + 2] + (T[q1 + 2] - T[q0 + 2]) * f) * L;
      if (o.air) {
        const rim = Math.pow(1 - p.Z, 2.6) * Math.max(0, lit + 0.35) * 0.9; // air, seen edge on
        r += o.air[0] * rim;
        g += o.air[1] * rim;
        b += o.air[2] * rim;
      }
      const q = ((p.y + o.off) * o.N + p.x + o.off) * 4;
      const under = D[q + 3] / 255;
      const A = p.a + under * (1 - p.a);
      D[q] = (Math.min(255, r) * p.a + D[q] * under * (1 - p.a)) / A;
      D[q + 1] = (Math.min(255, g) * p.a + D[q + 1] * under * (1 - p.a)) / A;
      D[q + 2] = (Math.min(255, b) * p.a + D[q + 2] * under * (1 - p.a)) / A;
      D[q + 3] = A * 255;
    }
    for (const [q, r, g, b, a] of o.front) {
      const under = D[q + 3] / 255;
      const A = a + under * (1 - a);
      if (!A) continue;
      D[q] = (r * a + D[q] * under * (1 - a)) / A;
      D[q + 1] = (g * a + D[q + 1] * under * (1 - a)) / A;
      D[q + 2] = (b * a + D[q + 2] * under * (1 - a)) / A;
      D[q + 3] = A * 255;
    }
    o.g.putImageData(o.img, 0, 0);
  }

  // Puts a planet on its orbit: an uneven circle, with a slow wander of its own.
  function put(o, t) {
    const wander = still.matches ? 0 : 1;
    const a = (o.th + wander * 0.5 * Math.sin(t * 0.31 + o.i * 2.1)) * RAD;
    const r = o.r * unit * (1 + o.ecc * Math.sin(a * 1.7 + o.i * 1.3)) + wander * 1.6 * Math.sin(t * 0.47 + o.i * 1.9);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    o.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${(1 + 0.16 * o.grow).toFixed(3)})`;
  }

  // How far past each end of the quarter a planet and its name are fully off screen.
  function ends(o) {
    const r = o.r * unit * 0.95;
    const deg = (px) => Math.asin(Math.min(1, px / r)) / RAD;
    const half = (o.size * unit * (o.ring ? 1.1 : 0.5)) + 4;
    return [-deg(half + 24), 90 + deg(Math.max(44, half))];
  }

  // ------------------------------------------------------------------- sun
  const SUN = 150; // px of corner it and its glow can cover
  const sunQ = 1.25;
  const sunC = document.createElement("canvas");
  sunC.className = "dock__sun";
  sunC.setAttribute("aria-hidden", "true");
  sunC.width = sunC.height = SUN * sunQ;
  dock.prepend(sunC);
  const sg = sunC.getContext("2d");
  const sunI = sg.createImageData(sunC.width, sunC.height);
  let sunTex = null;
  let sunR = 54;

  function paintSun(t) {
    if (!sunTex) return;
    const D = sunI.data;
    const n = sunC.width;
    const R = sunR * sunQ;
    const T = sunTex.d;
    const w = sunTex.w;
    const h = sunTex.h;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const q = (y * n + x) * 4;
        const d = Math.hypot(x, y);
        const a = Math.atan2(y, x);
        // The edge licks in and out a little, like flame.
        const flare = Math.sin(a * 9 + t * 0.7) * 0.5 + Math.sin(a * 17 - t * 1.1) * 0.3 + Math.sin(a * 31 + t * 1.7) * 0.2;
        const edge = R + flare * 1.1;
        if (d < edge) {
          const X = x / edge;
          const Y = y / edge;
          const Z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y));
          // Two slow layers of the same surface sliding over each other: it boils.
          const wob = Math.sin(Y * 9 + t * 0.5) * 2.2;
          const v = Math.floor((Math.asin(Y) / Math.PI + 0.5) * (h - 1));
          const uu = (Math.atan2(X, Z) / (Math.PI * 2)) * w;
          const u1 = (((Math.floor(uu + t * 2.2 + wob) % w) + w) % w);
          const u2 = (((Math.floor(uu * 1.4 - t * 1.5 + 90) % w) + w) % w);
          const q1 = (v * w + u1) * 4;
          const q2 = (Math.floor(h - 1 - v) * w + u2) * 4;
          const heat = (T[q1 + 1] + T[q2 + 1]) / 2 / 255;
          const limb = 0.5 + 0.5 * Z;
          const e = Math.min(1, (0.42 + heat * 1.05) * limb);
          const soft = Math.min(1, edge - d);
          D[q] = 255;
          D[q + 1] = 70 + 180 * Math.pow(e, 1.15);
          D[q + 2] = 10 + 215 * Math.pow(e, 3.2);
          D[q + 3] = 255 * (0.75 + 0.25 * soft);
        } else {
          // The glow, uneven round the rim and fading well before the canvas ends.
          const out = (d - edge) / sunQ;
          const ray = 0.82 + 0.18 * flare;
          const fade = Math.max(0, 1 - d / (n * 0.98));
          const A = (0.72 * Math.exp(-out / 5) + 0.42 * ray * Math.exp(-out / 24)) * Math.min(1, fade * 2.2);
          D[q] = 255;
          D[q + 1] = 120 + 70 * Math.exp(-out / 8);
          D[q + 2] = 40 + 50 * Math.exp(-out / 5);
          D[q + 3] = 255 * Math.min(1, A);
        }
      }
    }
    sg.putImageData(sunI, 0, 0);
  }

  // ---------------------------------------------------------------- the loop
  let open = false;
  let since = 0; // seconds since it opened or shut
  let last = 0;
  let sunAt = 0;
  let ballAt = 0;
  let raf = 0;

  const wants = () => root.classList.contains("menu-open") || (mouse.matches && dock.matches(":hover")) || !!dock.querySelector(":focus-visible");
  function check() {
    const now = wants();
    if (now === open) return;
    open = now;
    dock.classList.toggle("is-open", open);
    // Coming in while some are still on the way out: carry on from where each one is.
    orbs.forEach((o) => {
      if (open) {
        const gone = since > 0.8 || !o.out;
        o.gap = gone ? 150 + o.i * 12 : 0;
        if (gone) o.th = o.rest - o.gap;
        o.lag = gone ? o.i * 0.07 : 0;
      }
      o.out = !open;
    });
    since = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(ms) {
    raf = requestAnimationFrame(frame);
    const t = ms / 1000;
    const dt = last ? Math.min(0.05, t - last) : 1 / 60;
    last = t;
    if (root.classList.contains("case-open") || root.classList.contains("reel-open")) return;
    since += dt;

    const goal = open ? 70 : 54;
    sunR += (goal - sunR) * (1 - Math.exp(-dt * 7));
    const quick = Math.abs(goal - sunR) > 0.3;
    if (t - sunAt > (quick ? 0.016 : open ? 0.05 : 0.1)) {
      sunAt = t;
      if (!still.matches || quick || !frame.sun) paintSun(still.matches ? 0 : t);
      frame.sun = true;
    }

    if (!open && since > 0.7) return; // shut: only the sun
    const pointed = orbs.find((o) => o.el.matches(":hover, :focus-visible"));
    for (const o of orbs) {
      o.hold += ((pointed ? 0 : 1) - o.hold) * (1 - Math.exp(-dt * 4)); // eases to a stop, and off again
      o.grow += ((pointed === o ? 1 : 0) - o.grow) * (1 - Math.exp(-dt * 9));
      if (still.matches) {
        o.th = o.rest;
      } else if (open) {
        if (since < o.lag) {
          put(o, t);
          continue;
        }
        // Falls in fast, loses speed, and is left with its slow drift.
        const k = 1 - Math.exp(-dt * (2.5 - o.i * 0.13));
        const step = o.gap * k;
        o.gap -= step;
        o.th += step + o.drift * dt * o.hold;
        if (o.gap < 4) {
          const [lo, hi] = ends(o);
          if (o.th > hi) o.th = lo;
        }
      } else {
        o.th += (30 + since * 420) * dt; // swept on out of sight
      }
      put(o, t);
    }
    if (t - ballAt > 0.032) {
      ballAt = t;
      orbs.forEach((o) => paint(o, still.matches ? 0 : t));
    }
  }

  function measure() {
    const u = window.innerWidth >= 1024 ? 1.15 : Math.min(1, window.innerWidth / 390);
    if (u === unit && orbs[0].ready) return;
    unit = u;
    dock.style.setProperty("--u", u.toFixed(3) + "px");
    orbs.forEach((o) => {
      o.el.style.setProperty("--s", (o.size * u).toFixed(1) + "px");
      setup(o);
    });
  }

  ["pointerenter", "pointerleave", "focusin", "focusout"].forEach((e) => dock.addEventListener(e, () => requestAnimationFrame(check)));
  new MutationObserver(check).observe(root, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", measure);

  map("sun.webp").then((m) => {
    sunTex = m;
    if (m) dock.classList.add("has-sun");
    if (!raf) raf = requestAnimationFrame(frame);
  });
  // The planets' maps wait until the page has finished loading.
  const later = () =>
    Promise.all([map("saturn-ring.png"), ...orbs.map((o) => map(o.name + ".webp"))]).then(([ring, ...maps]) => {
      orbs.forEach((o, i) => {
        o.tex = maps[i];
        if (o.ring) o.ringTex = ring;
        setup(o);
        if (o.ready) o.el.classList.add("is-ready");
      });
    });
  measure();
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later);
})();
