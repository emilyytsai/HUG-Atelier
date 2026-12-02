/*
 * The menu as a small solar system. The sun turns in the corner; opening the menu (hover,
 * keyboard focus or a tap) brings it out a little and the planets sweep in round it, lose
 * speed, and carry on very slowly in orbit. One that leaves the screen comes straight back
 * in at the other end of its orbit. Pointing at a planet holds them all still.
 * A small ship stands on the planet of the section in view; go to another and it takes
 * off, flies over and lands there, the menu staying open until it is down.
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
    earth: { r: 122, rest: 62, size: 38, drift: 0.85, spin: 0.016, tilt: 23, ecc: 0.035, air: [110, 180, 255] },
    moon: { r: 176, rest: 18, size: 24, drift: 1.25, spin: 0.008, tilt: 6, ecc: 0.05 },
    mars: { r: 238, rest: 47, size: 30, drift: 0.6, spin: 0.014, tilt: 25, ecc: 0.045, air: [255, 160, 120] },
    jupiter: { r: 308, rest: 70, size: 62, drift: 0.32, spin: 0.02, tilt: 3, ecc: 0.025 },
    saturn: { r: 366, rest: 29, size: 44, drift: 0.16, spin: 0.017, tilt: 20, ecc: 0.03, ring: true },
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
    const pow = Math.pow;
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
        px.push(x, y, X, Y, Z, u, v * tex.w, a, pow(1 - Z, 2.6) * 0.9);
      }
    }
    return Float32Array.from(px); // nine numbers a pixel
  }
  // Brightness for how squarely a pixel faces the sun, -1 to 1 in 512 steps.
  const LIT = Float32Array.from({ length: 513 }, (_, i) => 0.07 + 1.25 * Math.pow(Math.max(0, (i / 256 - 1) * 0.9 + 0.1), 0.85));

  // ----------------------------------------------------------------- planets
  const orbs = Object.entries(PLANETS).map(([name, p], i) => {
    const el = dock.querySelector(".orb--" + name);
    const canvas = document.createElement("canvas");
    el.querySelector(".orb__ball").replaceChildren(canvas);
    return { name, el, canvas, g: canvas.getContext("2d"), i, ...p, th: p.rest, turn: 0, gap: 0, lag: 0, go: 1, away: 0, hold: 1, grow: 0, ready: false };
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

  function paint(o) {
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
    const turn = (o.turn % 1) * w;
    const P = o.px;
    const air = o.air;
    const ring = o.back.length > 0;
    for (let i = 0; i < P.length; i += 9) {
      let u = P[i + 5] - turn;
      if (u < 0) u += w;
      if (u < 0) u += w;
      const u0 = u | 0;
      const f = u - u0;
      const q0 = (P[i + 6] + (u0 % w)) * 4;
      const q1 = (P[i + 6] + ((u0 + 1) % w)) * 4;
      const lit = P[i + 2] * lx + P[i + 3] * ly + P[i + 4] * lz;
      const L = LIT[((lit + 1) * 256) | 0];
      let r = (T[q0] + (T[q1] - T[q0]) * f) * L;
      let g = (T[q0 + 1] + (T[q1 + 1] - T[q0 + 1]) * f) * L;
      let b = (T[q0 + 2] + (T[q1 + 2] - T[q0 + 2]) * f) * L;
      if (air && lit > -0.35) {
        const rim = P[i + 8] * (lit + 0.35); // air, seen edge on
        r += air[0] * rim;
        g += air[1] * rim;
        b += air[2] * rim;
      }
      const a = P[i + 7];
      const q = ((P[i + 1] + o.off) * o.N + P[i] + o.off) * 4;
      if (ring && a < 1 && D[q + 3]) {
        const under = (D[q + 3] / 255) * (1 - a);
        const A = a + under;
        D[q] = (Math.min(255, r) * a + D[q] * under) / A;
        D[q + 1] = (Math.min(255, g) * a + D[q + 1] * under) / A;
        D[q + 2] = (Math.min(255, b) * a + D[q + 2] * under) / A;
        D[q + 3] = A * 255;
      } else {
        D[q] = r;
        D[q + 1] = g;
        D[q + 2] = b;
        D[q + 3] = a * 255;
      }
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
    o.x = x;
    o.y = y;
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

  // What only depends on a pixel's place is worked out once; a frame is then just look-ups.
  const SN = sunC.width;
  const sunAng = new Uint8Array(SN * SN);
  const sunDist = new Float32Array(SN * SN);
  const sunU = new Float32Array(SN * SN);
  const sunRow = new Int32Array(SN * SN);
  const sunLimb = new Float32Array(SN * SN);
  const flares = new Float32Array(256);
  for (let y = 0, i = 0; y < SN; y++) {
    for (let x = 0; x < SN; x++, i++) {
      sunDist[i] = Math.hypot(x, y);
      sunAng[i] = Math.min(255, (Math.atan2(y, x) / (Math.PI / 2)) * 255);
    }
  }
  const glowA = new Float32Array(1024);
  const glowG = new Float32Array(1024);
  const glowB = new Float32Array(1024);
  const heatG = new Uint8Array(256);
  const heatB = new Uint8Array(256);
  for (let i = 0; i < 1024; i++) {
    const out = i / 4 / sunQ;
    glowA[i] = 0.72 * Math.exp(-out / 5);
    glowG[i] = 120 + 70 * Math.exp(-out / 8);
    glowB[i] = 40 + 50 * Math.exp(-out / 5);
  }
  const glowFar = Float32Array.from({ length: 1024 }, (_, i) => 0.42 * Math.exp(-(i / 4 / sunQ) / 24));
  for (let i = 0; i < 256; i++) {
    heatG[i] = 70 + 180 * Math.pow(i / 255, 1.15);
    heatB[i] = 10 + 215 * Math.pow(i / 255, 3.2);
  }
  let sunFor = 0; // the size the surface tables are for
  function sunShape(R) {
    sunFor = R;
    const { w, h } = sunTex;
    const top = Math.min(SN, Math.ceil(R + 3));
    for (let y = 0; y < top; y++) {
      for (let x = 0; x < top; x++) {
        const i = y * SN + x;
        if (sunDist[i] > R + 2) break;
        const k = Math.min(1, 0.999 / (sunDist[i] / R || 1));
        const X = (x / R) * k;
        const Y = (y / R) * k;
        const Z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y));
        sunLimb[i] = 0.5 + 0.5 * Z;
        sunU[i] = (Math.atan2(X, Z) / (Math.PI * 2)) * w;
        sunRow[i] = Math.floor((Math.asin(Y) / Math.PI + 0.5) * (h - 1));
      }
    }
  }

  function paintSun(t) {
    if (!sunTex) return;
    const D = sunI.data;
    const R = sunR * sunQ;
    if (Math.abs(R - sunFor) > 0.05) sunShape(R);
    const T = sunTex.d;
    const w = sunTex.w;
    const h = sunTex.h;
    for (let i = 0; i < 256; i++) {
      const a = (i / 255) * (Math.PI / 2);
      flares[i] = Math.sin(a * 9 + t * 0.7) * 0.5 + Math.sin(a * 17 - t * 1.1) * 0.3 + Math.sin(a * 31 + t * 1.7) * 0.2;
    }
    const s1 = t * 2.2 + w * 4;
    const s2 = w * 40 + 90 - ((t * 1.5) % (w * 30));
    const reach = SN * 0.98;
    for (let y = 0, i = 0; y < SN; y++) {
      const wob = Math.sin((y / R) * 9 + t * 0.5) * 2.2;
      for (let x = 0; x < SN; x++, i++) {
        const d = sunDist[i];
        if (d >= reach) {
          i += SN - x; // the rest of the row is clear
          break;
        }
        const q = i * 4;
        const flare = flares[sunAng[i]];
        const edge = R + flare * 1.1;
        D[q] = 255;
        if (d < edge) {
          // Two slow layers of the same surface sliding over each other: it boils.
          const u = sunU[i];
          const v = sunRow[i];
          const q1 = (v * w + (Math.floor(u + s1 + wob) % w)) * 4;
          const q2 = ((h - 1 - v) * w + (Math.floor(u * 1.4 + s2) % w)) * 4;
          let e = (0.42 + (T[q1 + 1] + T[q2 + 1]) * 0.00206) * sunLimb[i] * 255;
          e = e > 255 ? 255 : e | 0;
          D[q + 1] = heatG[e];
          D[q + 2] = heatB[e];
          D[q + 3] = edge - d < 1 ? 191 + 64 * (edge - d) : 255;
        } else {
          // The glow, uneven round the rim and fading well before the canvas ends.
          const o = ((d - edge) * 4) | 0;
          const fade = (1 - d / reach) * 2.2;
          const A = (glowA[o] + glowFar[o] * (0.82 + 0.18 * flare)) * (fade < 1 ? fade : 1);
          D[q + 1] = glowG[o];
          D[q + 2] = glowB[o];
          D[q + 3] = A * 255;
        }
      }
    }
    sg.putImageData(sunI, 0, 0);
  }

  // ------------------------------------------------------------------ ship
  // Somewhere new on a planet each time: a real place on its surface, picked on the side
  // facing us and a little to the left, so it has most of the near side still to cross.
  const spot = (o) => ({
    lat: (Math.random() < 0.78 ? -(14 + Math.random() * 44) : 12 + Math.random() * 18) * RAD, // below 0 is north
    lon: (-72 + Math.random() * 92) * RAD - o.turn * Math.PI * 2,
  });
  const shipC = document.createElement("canvas");
  shipC.className = "dock__ship";
  shipC.setAttribute("aria-hidden", "true");
  dock.append(shipC);
  const hg = shipC.getContext("2d");
  let shipW = 0;
  const ship = { at: null, spot: null, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, dir: 0, w: 0, burn: 0, size: 1, len: 1, fly: null };
  const shuttle = new Image();
  shuttle.src = DIR + "shuttle.png";
  const puffs = []; // exhaust
  let chosen = null; // the planet clicked, until the page gets there
  let chosenBy = 0;
  let stay = 0; // the menu stays open until then

  const here = () => orbs.find((o) => o.el.getAttribute("aria-current") === "true") || ship.at || orbs[0];
  // Where that place is right now: x, y on screen; a, the way the ship points standing there;
  // k, how side-on we see it (0 straight at us); z below 0 when it is round the back.
  const pad = (o, sp) => {
    const r = ((o.size * unit) / 2) * (1 + 0.16 * o.grow) - 0.5;
    const lon = sp.lon + o.turn * Math.PI * 2;
    const rx = Math.cos(sp.lat) * Math.sin(lon);
    const ry = Math.sin(sp.lat);
    const c = Math.cos(o.tilt * RAD);
    const n = Math.sin(o.tilt * RAD);
    const X = rx * c - ry * n;
    const Y = rx * n + ry * c;
    return { x: o.x + X * r, y: o.y + Y * r, a: Math.atan2(Y, X), k: Math.hypot(X, Y), z: Math.cos(sp.lat) * Math.cos(lon), r };
  };
  // Seen from above it looks shorter than side-on.
  const stand = (k) => 0.5 + 0.5 * k;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const smooth = (x) => {
    const k = Math.max(0, Math.min(1, x));
    return k * k * k * (10 - 15 * k + 6 * k * k);
  };
  // It turns like something with weight: gathers a spin and settles out of it, never snaps.
  function swing(want, k, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.009));
    for (let i = 0; i < n; i++) {
      ship.w += (k * k * wrap(want - ship.dir) - 2 * k * ship.w) * (dt / n);
      ship.dir += ship.w * (dt / n);
    }
  }

  // ------------------------------------------------------------- the page's trip
  // Picked from the menu, the page travels with the ship: as far along its way as the ship
  // is along its own, so it gathers speed, runs and slows with it. Change course and it
  // carries its speed into the new trip too.
  const glow = document.createElement("div");
  glow.className = "reentry";
  glow.setAttribute("aria-hidden", "true");
  document.body.append(glow);
  let pageV = 0; // the page's speed, px a second
  let heat = 0;
  const spotOf = (el) => Math.max(0, Math.min(root.scrollHeight - window.innerHeight, el.getBoundingClientRect().top + window.scrollY));
  function trip(f, el) {
    const N = 60;
    const way = [0];
    const at = (c, p) => c[0] + p * (c[1] + p * (c[2] + p * (c[3] + p * (c[4] + p * c[5]))));
    for (let i = 1; i <= N; i++) way.push(way[i - 1] + Math.hypot(at(f.cx, i / N) - at(f.cx, (i - 1) / N), at(f.cy, i / N) - at(f.cy, (i - 1) / N)));
    const y0 = window.scrollY;
    const span = spotOf(el) - y0;
    const start = ((way[1] / way[N]) * N * span) / f.T; // the speed the ship's own start would give it
    return { el, y0, span, way: way.map((v) => v / way[N]), extra: (pageV - start) * f.T, y: y0 };
  }
  function movePage(f, dt) {
    const g = f.page;
    if (!g) return;
    const p = f.t;
    const i = Math.min(59, Math.floor(p * 60));
    const a = g.way[i];
    // Between the samples, eased by the neighbours so the speed has no steps.
    const u = p * 60 - i;
    const b = g.way[i + 1];
    const ma = (b - (g.way[i - 1] ?? a)) / 2;
    const mb = ((g.way[i + 2] ?? b) - a) / 2;
    const u2 = u * u;
    const u3 = u2 * u;
    const k = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * ma + (3 * u2 - 2 * u3) * b + (u3 - u2) * mb;
    const y = g.y0 + g.span * k + g.extra * p * (1 - p) ** 4;
    if (dt > 0) pageV += ((y - g.y) / dt - pageV) * Math.min(1, dt * 30);
    g.y = y;
    window.scrollTo({ top: y, behavior: "instant" });
    if (p >= 1) {
      window.scrollTo({ top: spotOf(g.el), behavior: "instant" });
      f.page = null;
    }
  }
  // Flames past the window: the faster the page runs, the brighter the edges.
  function glowing(dt, t) {
    if (!ship.fly || !ship.fly.page) pageV *= Math.exp(-dt * 8);
    const want = smooth((Math.abs(pageV) - 500) / 2600);
    heat += (want - heat) * (1 - Math.exp(-dt * (want > heat ? 6 : 4)));
    const on = heat > 0.004;
    glow.classList.toggle("is-on", on);
    if (on) glow.style.opacity = (heat * (0.9 + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23))).toFixed(3);
    if (on && Math.abs(pageV) > 60) glow.classList.toggle("is-up", pageV < 0);
  }
  // A hand on the page takes it back.
  ["wheel", "touchmove", "keydown"].forEach((e) =>
    window.addEventListener(
      e,
      (ev) => {
        if (!ship.fly || !ship.fly.page) return;
        if (e === "keydown" && !["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(ev.key)) return;
        ship.fly.page = null;
        chosen = null;
      },
      { passive: true },
    ),
  );

  // A flight is one smooth curve in time (a quintic) from where the ship is, with whatever
  // speed and push it has right now, to standing still on the new spot. So a change of
  // course half way only bends the path: nothing stops or jumps.
  function launch(to, section) {
    const sp = spot(to);
    const { x: tx, y: ty, a: ta } = pad(to, sp);
    const off = ship.at && !ship.fly ? pad(ship.at, ship.spot) : null;
    const d = Math.hypot(tx - ship.x, ty - ship.y);
    const T = 1.8 + d / 260 + Math.hypot(ship.vx, ship.vy) / 420;
    const push = ((42 + d * 0.12) * 58) / (T * T);
    const fresh = !ship.fly; // off the ground it goes straight up first
    const curve = (p0, v0, a0, p1, a1) => {
      const D = p1 - p0;
      const V = v0 * T;
      const A = a0 * T * T;
      const B = a1 * T * T;
      return [p0, V, A / 2, 10 * D - 6 * V - 1.5 * A + 0.5 * B, -15 * D + 8 * V + 1.5 * A - B, 6 * D - 3 * V - 0.5 * A + 0.5 * B];
    };
    const ax = fresh ? Math.cos(off ? off.a : ship.dir) * push : ship.ax;
    const ay = fresh ? Math.sin(off ? off.a : ship.dir) * push : ship.ay;
    if (off) ship.behind = off.z < 0 ? ship.at : null; // leaving from the far side: hidden until it clears
    ship.fly = {
      to,
      sp,
      tx,
      ty,
      cx: curve(ship.x, ship.vx, ax, tx, Math.cos(ta) * push),
      cy: curve(ship.y, ship.vy, ay, ty, Math.sin(ta) * push),
      t: 0,
      T,
      size0: ship.size,
      len0: ship.len,
      flip: null,
      page: null,
    };
    if (section) ship.fly.page = trip(ship.fly, section);
    stay = performance.now() + (T + 0.7) * 1000;
    setTimeout(check, (T + 0.75) * 1000);
  }

  function moveShip(dt) {
    const f = ship.fly;
    const ease = (k) => 1 - Math.exp(-dt * k);
    if (!f) {
      if (!ship.at) return;
      const on = pad(ship.at, ship.spot);
      ship.x = on.x;
      ship.y = on.y;
      ship.behind = on.z < 0 ? ship.at : null;
      ship.vx = ship.vy = ship.ax = ship.ay = 0;
      swing(on.a, 13, dt);
      ship.len += (stand(on.k) - ship.len) * ease(12);
      ship.size += (1 - ship.size) * ease(12);
      ship.burn *= 1 - ease(12);
      return;
    }
    f.t = Math.min(1, f.t + dt / f.T);
    const p = f.t;
    const at = (c) => c[0] + p * (c[1] + p * (c[2] + p * (c[3] + p * (c[4] + p * c[5]))));
    const speed = (c) => (c[1] + p * (2 * c[2] + p * (3 * c[3] + p * (4 * c[4] + p * 5 * c[5])))) / f.T;
    const force = (c) => (2 * c[2] + p * (6 * c[3] + p * (12 * c[4] + p * 20 * c[5]))) / (f.T * f.T);
    // The planet has drifted a little since: lean the path after it.
    const on = pad(f.to, f.sp);
    const tx = on.x;
    const ty = on.y;
    const lean = p * p * p * (10 - 15 * p + 6 * p * p);
    ship.x = at(f.cx) + (tx - f.tx) * lean;
    ship.y = at(f.cy) + (ty - f.ty) * lean;
    ship.vx = speed(f.cx);
    ship.vy = speed(f.cy);
    ship.ax = force(f.cx);
    ship.ay = force(f.cy);
    if (ship.behind && Math.hypot(ship.x - ship.behind.x, ship.y - ship.behind.y) > ship.behind.size * unit * 0.62) ship.behind = null;
    // It points where it is going, then, coasting, turns over to come down on its tail. The
    // way round is picked once, as the turn begins, and the turn is done before it touches.
    const v = Math.hypot(ship.vx, ship.vy);
    const ahead = v > 5 ? Math.atan2(ship.vy, ship.vx) : ship.dir;
    const b = smooth((p - 0.42) / 0.4);
    let want = ahead;
    if (b > 0) {
      const full = wrap(on.a - ahead);
      f.flip = f.flip === null ? full : f.flip + wrap(full - f.flip);
      want = ahead + f.flip * b;
      if (p > 0.82) want = on.a;
    }
    swing(want, 11, dt);
    const burn = p < 0.4 ? 1 : p < 0.6 ? 0.2 : p < 0.94 ? 0.8 : 0;
    ship.burn += (burn - ship.burn) * ease(8);
    // Nearer to us on the way over, back to size by the time it is down.
    const up = smooth(p / 0.35);
    const land = smooth((p - 0.5) / 0.48);
    ship.size = (f.size0 + (1.35 - f.size0) * up) * (1 - land) + land;
    ship.len = (f.len0 + (1 - f.len0) * up) * (1 - land) + stand(on.k) * land;
    movePage(f, dt);
    if (Math.random() < ship.burn * dt * 70) {
      const s = 14 + Math.random() * 22;
      const a = ship.dir + Math.PI + (Math.random() - 0.5) * 0.5;
      puffs.push({ x: ship.x, y: ship.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, T: 0.5 + Math.random() * 0.7 });
    }
    if (f.t >= 1) {
      ship.at = f.to;
      ship.spot = f.sp;
      ship.fly = null;
    }
  }

  let dirt = [0, 0, 2000, 2000]; // what was drawn on last time
  function drawShip(dt, t) {
    hg.setTransform(dpr, 0, 0, dpr, 0, 0);
    hg.clearRect(dirt[0], dirt[1], dirt[2] - dirt[0], dirt[3] - dirt[1]);
    dirt = [ship.x - 60, ship.y - 60, ship.x + 60, ship.y + 60];
    for (const p of puffs) {
      dirt[0] = Math.min(dirt[0], p.x - 8);
      dirt[1] = Math.min(dirt[1], p.y - 8);
      dirt[2] = Math.max(dirt[2], p.x + 8);
      dirt[3] = Math.max(dirt[3], p.y + 8);
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.t += dt;
      if (p.t > p.T) {
        puffs.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - p.t / p.T;
      hg.fillStyle = `rgba(255, ${Math.round(150 + 90 * k)}, ${Math.round(90 + 110 * k)}, ${(0.5 * k * k).toFixed(3)})`;
      hg.beginPath();
      hg.arc(p.x, p.y, 0.8 + 2.2 * (1 - k), 0, Math.PI * 2);
      hg.fill();
    }
    if (!ship.at && !ship.fly) return;
    const s = ship.size * Math.max(0.9, unit);
    hg.save();
    hg.translate(ship.x, ship.y);
    hg.rotate(ship.dir + Math.PI / 2); // drawn standing on its tail at 0,0, nose up
    hg.scale(s, s * ship.len);
    if (ship.burn > 0.03) {
      hg.globalAlpha = Math.min(1, ship.burn * 3);
      const len = (3 + 10 * ship.burn) * (0.85 + 0.15 * Math.sin(t * 60) + 0.1 * Math.sin(t * 37));
      const fl = hg.createLinearGradient(0, -2, 0, len);
      fl.addColorStop(0, "rgba(255,255,255,0.95)");
      fl.addColorStop(0.35, "rgba(255,214,110,0.9)");
      fl.addColorStop(1, "rgba(255,110,40,0)");
      hg.fillStyle = fl;
      hg.beginPath();
      hg.moveTo(-2, -2.5);
      hg.quadraticCurveTo(-2.4, len * 0.45, 0, len);
      hg.quadraticCurveTo(2.4, len * 0.45, 2, -2.5);
      hg.fill();
    }
    hg.globalAlpha = 1;
    // The shuttle's picture is 80 by 140, its engines at the foot of it.
    hg.imageSmoothingQuality = "high";
    if (shuttle.complete && shuttle.naturalWidth) hg.drawImage(shuttle, -8.4, -29, 16.8, 29.4);
    hg.restore();
    if (ship.behind) {
      const o = ship.behind;
      hg.globalCompositeOperation = "destination-out";
      hg.beginPath();
      hg.arc(o.x, o.y, ((o.size * unit) / 2) * (1 + 0.16 * o.grow), 0, Math.PI * 2);
      hg.fill();
      hg.globalCompositeOperation = "source-over";
    }
  }

  // A click picks the planet before the page has scrolled there.
  dock.addEventListener(
    "click",
    (e) => {
      const el = e.target.closest(".orb");
      const o = el && orbs.find((x) => x.el === el);
      if (!o || still.matches) return;
      chosen = o;
      chosenBy = performance.now() + 6000;
      const section = document.getElementById(el.hash.slice(1));
      if (!section || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (ship.fly ? ship.fly.to !== o : ship.at !== o) {
        e.preventDefault(); // portfolio.js leaves the scrolling to us
        history.pushState(null, "", el.hash);
        launch(o, section);
      }
    },
    true,
  );

  // ---------------------------------------------------------------- the loop
  let open = false;
  let since = 0; // seconds since it opened or shut
  let last = 0;
  let sunAt = 0;
  let ballAt = 0;
  let raf = 0;

  const wants = () => performance.now() < stay || root.classList.contains("menu-open") || (mouse.matches && dock.matches(":hover")) || !!dock.querySelector(":focus-visible");
  function check() {
    const now = wants();
    if (now === open) return;
    open = now;
    dock.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    // Every planet comes in to its own place. One still in view on its way out (the pointer
    // left and came straight back) just carries on from where it is.
    orbs.forEach((o) => {
      if (!open) {
        o.away = performance.now();
        return;
      }
      const [lo] = ends(o);
      const seen = o.away && performance.now() - o.away < 700 && o.th > lo && o.th < 78;
      o.gap = seen ? Math.max(0, o.rest - o.th) : 150 + o.i * 12; // never left short of it
      if (!seen) o.th = o.rest - o.gap;
      o.lag = seen ? 0 : o.i * 0.07;
      o.go = 1;
    });
    // The ship is wherever it was left; if the page has moved on since, it flies after it.
    if (open && !ship.at && !ship.fly) {
      ship.at = here();
      ship.spot = spot(ship.at);
      ship.dir = pad(ship.at, ship.spot).a;
      ship.w = 0;
    }
    since = 0;
    wake();
  }

  // The sun, clicked while the menu is open: every planet gathers speed, goes on round its
  // orbit and slows down again in its own place.
  function gather() {
    orbs.forEach((o) => {
      const [lo, hi] = ends(o);
      const short = o.rest - o.th - o.gap;
      if (o.gap > 4) return; // still on its way in
      o.gap = short > 2 || (ship.fly && ship.fly.to === o) ? Math.max(0, short) : hi - o.th + (o.rest - lo);
      o.go = 0;
    });
  }
  dock.addEventListener(
    "click",
    (e) => {
      if (!open || !e.target.closest("#nav-toggle")) return;
      e.stopPropagation(); // it is open already: this is not the tap that opens it
      gather();
    },
    true,
  );

  let nap = 0;
  const wake = () => {
    clearTimeout(nap);
    if (!raf) raf = requestAnimationFrame(frame);
  };
  let turnOf = 0;
  function frame(ms) {
    raf = 0;
    const asleep = !open && since > 0.8 && Math.abs(54 - sunR) < 0.3;
    if (!asleep) raf = requestAnimationFrame(frame);
    else if (!still.matches) nap = setTimeout(wake, 110);
    const t = ms / 1000;
    const dt = last ? Math.min(0.05, t - last) : 1 / 60;
    last = t;
    if (root.classList.contains("case-open") || root.classList.contains("reel-open")) return;
    since += dt;

    const goal = open ? 70 : 54;
    sunR += (goal - sunR) * (1 - Math.exp(-dt * 7));
    const quick = Math.abs(goal - sunR) > 0.3;
    if (t - sunAt > (quick ? 0.016 : 0.09)) {
      sunAt = t;
      if (!still.matches || quick || !frame.sun) paintSun(still.matches ? 0 : t);
      frame.sun = true;
    }

    if (!open && since > 0.7) return; // shut: only the sun
    const pointed = ship.fly || orbs.find((o) => o.el.matches(":hover, :focus-visible"));
    for (const o of orbs) {
      o.hold += ((pointed ? 0 : 1) - o.hold) * (1 - Math.exp(-dt * 4)); // eases to a stop, and off again
      if (open && !still.matches) o.turn += o.spin * dt;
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
        o.go += (1 - o.go) * (1 - Math.exp(-dt * 2.2));
        const step = o.gap * k * o.go * o.go;
        o.gap -= step;
        o.th += step + o.drift * dt * o.hold;
        const [lo, hi] = ends(o);
        if (o.th > hi) o.th = lo + (o.th - hi);
      } else {
        o.th += (30 + since * 420) * dt; // swept on out of sight
      }
      put(o, t);
    }
    // Where the page is: the ship follows.
    let goalAt = here();
    if (chosen) {
      if (goalAt === chosen || ms > chosenBy) chosen = null;
      else goalAt = chosen;
    }
    if (still.matches && ship.at !== goalAt) {
      ship.at = goalAt;
      ship.spot = spot(goalAt);
    }
    if (!still.matches && open && since > 1.2 && !ship.fly && ship.at !== goalAt) launch(goalAt);
    moveShip(dt);
    glowing(dt, t);
    drawShip(dt, t);
    if (t - ballAt > 0.012) {
      ballAt = t;
      paint(orbs[turnOf]);
      turnOf = (turnOf + 1) % orbs.length;
    }
  }

  function measure() {
    const u = window.innerWidth >= 1024 ? 1.15 : Math.min(1, window.innerWidth / 390);
    if (u === unit && orbs[0].ready) return;
    unit = u;
    dock.style.setProperty("--u", u.toFixed(3) + "px");
    shipW = Math.round(Math.min(window.innerWidth, 470 * u));
    shipC.width = shipC.height = Math.round(shipW * dpr);
    shipC.style.width = shipC.style.height = shipW + "px";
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
    wake();
  });
  // The planets' maps wait until the page has finished loading.
  const later = () =>
    Promise.all([map("saturn-ring.png"), ...orbs.map((o) => map(o.name + ".webp"))]).then(([ring, ...maps]) => {
      orbs.forEach((o, i) => {
        o.tex = maps[i];
        if (o.ring) o.ringTex = ring;
        setup(o);
        if (o.ready) o.el.classList.add("is-ready");
        paint(o);
      });
    });
  measure();
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later);
})();
