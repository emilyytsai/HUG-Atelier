/*
 * The menu as a small solar system. The sun turns in the corner; opening the menu (hover,
 * keyboard focus or a tap) brings it out a little and the planets sweep in round it, lose
 * speed, and carry on very slowly in orbit. One that leaves the screen comes straight back
 * in at the other end of its orbit. Pointing at a planet holds them all still, but not while
 * the ship is flying.
 * A small ship stands on the planet of the section in view; go to another and it takes
 * off, flies over and lands there, the menu staying open until it is down.
 * The ship is a solid model, turned and lit in 3D, and goes round with the ground it is on.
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
    earth: { r: 124, rest: 60, size: 38, drift: 2.0, spin: 0.016, tilt: 23, ecc: 0.035, air: [110, 180, 255] },
    // The moon rides beside Earth on its own small, slow orbit (satellite), not the sun's.
    moon: { satellite: "earth", r: 124, rest: 0, size: 13, drift: 0.8, spin: 0.01, speed: 0.6, tilt: 6, ecc: 0.02 },
    mars: { r: 200, rest: 47, size: 30, drift: 1.4, spin: 0.014, tilt: 25, ecc: 0.045, air: [255, 160, 120] },
    jupiter: { r: 270, rest: 70, size: 60, drift: 0.8, spin: 0.02, tilt: 3, ecc: 0.025 },
    saturn: { r: 330, rest: 29, size: 44, drift: 0.45, spin: 0.017, tilt: 20, ecc: 0.03, ring: true },
    uranus: { r: 384, rest: 52, size: 34, drift: 0.3, spin: 0.016, tilt: 98, ecc: 0.03, air: [150, 220, 235] },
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
    return { name, el, canvas, g: canvas.getContext("2d"), i, ...p, th: p.rest, x: 0, y: 0, vx: 0, vy: 0, laps: 0, turn: 0, gap: 0, lag: 0, go: 1, away: 0, hold: 1, grow: 0, sweep: null, ready: false };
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

  // A place on a planet's orbit: an uneven circle, with a slow wander of its own.
  function place(o, th, t) {
    const wander = still.matches ? 0 : 1;
    const a = (th + wander * 0.5 * Math.sin(t * 0.31 + o.i * 2.1)) * RAD;
    const r = o.r * unit * (1 + o.ecc * Math.sin(a * 1.7 + o.i * 1.3)) + wander * 1.6 * Math.sin(t * 0.47 + o.i * 1.9);
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  function put(o, t, dt, jumped) {
    const [x, y] = place(o, o.th, t);
    if (!jumped && dt > 0) {
      o.vx = (x - o.x) / dt;
      o.vy = (y - o.y) / dt;
    }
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

  // The two angles where a tenth of the ball has crossed an edge: the left edge
  // on the way out (cos), the top edge on the way back (sin). Its centre sits
  // 0.8 of a radius inside the border, so a tenth of its width is across it.
  function edge10(o) {
    const r = o.r * unit;
    const R = o.size * unit * (o.ring ? 1.1 : 0.5);
    const f = Math.min(1, (0.8 * R) / r);
    return [Math.acos(f) / RAD, Math.asin(f) / RAD];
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
  // facing us and a little to the left, so it has most of the near side still to cross. The
  // ship stands there with its back more or less to us.
  function spot(o) {
    const lat = (Math.random() < 0.78 ? -(14 + Math.random() * 44) : 12 + Math.random() * 18) * RAD; // below 0 is north
    const lon = (-72 + Math.random() * 92) * RAD;
    const face = Math.atan2(-Math.sin(lat) * Math.cos(lon), -Math.sin(lon)) + (Math.random() - 0.5) * 1.8;
    return { lat, lon: lon - o.turn * Math.PI * 2, face };
  }
  const shipC = document.createElement("canvas");
  shipC.className = "dock__ship";
  shipC.setAttribute("aria-hidden", "true");
  dock.append(shipC);
  const hg = shipC.getContext("2d");
  let shipW = 0;
  // x right, y down, z toward us. q: how it is turned, a quaternion; w: how fast it turns.
  const ship = { at: null, spot: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, q: [1, 0, 0, 0], w: [0, 0, 0], want: null, burn: 0, size: 1, fly: null };
  const puffs = []; // exhaust
  let chosen = null; // the planet clicked, until the page gets there
  let chosenBy = 0;
  let stay = 0; // the menu stays open until then

  const here = () => orbs.find((o) => o.el.getAttribute("aria-current") === "true") || ship.at || orbs[0];
  // Where that place is right now, and how a ship standing on it is turned: both go round
  // with the planet. n is straight up from the ground there.
  const pad = (o, sp) => {
    const r = ((o.size * unit) / 2) * (1 + 0.16 * o.grow);
    const lon = sp.lon + o.turn * Math.PI * 2;
    const c = Math.cos(o.tilt * RAD);
    const s = Math.sin(o.tilt * RAD);
    const tip = (x, y, z) => [x * c - y * s, x * s + y * c, z];
    const cl = Math.cos(sp.lat);
    const sl = Math.sin(sp.lat);
    const sn = Math.sin(lon);
    const cn = Math.cos(lon);
    const n = tip(cl * sn, sl, cl * cn);
    const ce = Math.cos(sp.face);
    const se = Math.sin(sp.face);
    const back = tip(cn * ce - sl * sn * se, cl * se, -sn * ce - sl * cn * se);
    return { x: o.x + n[0] * r, y: o.y + n[1] * r, z: n[2] * r, n, q: facing(n, back) };
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // The turn that puts the nose along n and the ship's back along b (square to n).
  function facing(n, b) {
    const r = cross(n, b);
    const [m00, m10, m20] = r;
    const [m01, m11, m21] = n;
    const [m02, m12, m22] = b;
    const tr = m00 + m11 + m22;
    let q;
    if (tr > 0) {
      const k = Math.sqrt(tr + 1) * 2;
      q = [k / 4, (m21 - m12) / k, (m02 - m20) / k, (m10 - m01) / k];
    } else if (m00 > m11 && m00 > m22) {
      const k = Math.sqrt(1 + m00 - m11 - m22) * 2;
      q = [(m21 - m12) / k, k / 4, (m01 + m10) / k, (m02 + m20) / k];
    } else if (m11 > m22) {
      const k = Math.sqrt(1 + m11 - m00 - m22) * 2;
      q = [(m02 - m20) / k, (m01 + m10) / k, k / 4, (m12 + m21) / k];
    } else {
      const k = Math.sqrt(1 + m22 - m00 - m11) * 2;
      q = [(m10 - m01) / k, (m02 + m20) / k, (m12 + m21) / k, k / 4];
    }
    return q;
  }
  const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const near = (q, to) => (to && dot4(q, to) < 0 ? q.map((v) => -v) : q); // the same turn, written the way nearest to another
  const times = (a, b) => [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
  function between(a, b, k) {
    const d = Math.max(-1, Math.min(1, dot4(a, b)));
    const th = Math.acos(d);
    const sn = Math.sin(th);
    const ka = sn < 0.001 ? 1 - k : Math.sin((1 - k) * th) / sn;
    const kb = sn < 0.001 ? k : Math.sin(k * th) / sn;
    const q = a.map((v, i) => v * ka + b[i] * kb);
    const l = Math.hypot(...q) || 1;
    return q.map((v) => v / l);
  }
  // The ship's own axes on screen: right wing, nose, back.
  const axes = ([w, x, y, z]) => [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  ];
  const smooth = (x) => {
    const k = Math.max(0, Math.min(1, x));
    return k * k * k * (10 - 15 * k + 6 * k * k);
  };
  // It turns like something with weight: gathers a spin and settles out of it, never snaps.
  function swing(want, k, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.009));
    const h = dt / n;
    const w = ship.w;
    for (let i = 0; i < n; i++) {
      const q = ship.q;
      const e = times(want, [q[0], -q[1], -q[2], -q[3]]);
      const sg = e[0] < 0 ? -1 : 1;
      const l = Math.hypot(e[1], e[2], e[3]);
      const a = l < 1e-6 ? 2 : (2 * Math.atan2(l, e[0] * sg)) / l;
      for (let j = 0; j < 3; j++) w[j] += (k * k * e[j + 1] * sg * a - 2 * k * w[j]) * h;
      const spin = times([1, (w[0] * h) / 2, (w[1] * h) / 2, (w[2] * h) / 2], q);
      const m = Math.hypot(...spin);
      ship.q = spin.map((v) => v / m);
    }
  }

  // The ship itself, a small solid model: x to the right wing, y to the nose, z out of its
  // back, in px at its usual size, engines at 0. Corners with their normals, and faces with
  // a colour each.
  const model = (() => {
    const V = []; // x, y, z, nx, ny, nz
    const T = []; // a, b, c, r, g, b, kind (0 round, 1 flat, 2 engine glow)
    const WHITE = [238, 240, 246];
    const BLACK = [38, 41, 52];
    const GREY = [176, 182, 196];
    const STEEL = [96, 101, 116];
    const vert = (...v) => V.push(v) - 1;
    const tri = (a, b, c, col, kind) => T.push([a, b, c, ...col, kind]);
    function lathe(line, n, cx, cz, col) {
      const rows = line.map(([y, r], i) => {
        const [y0, r0] = line[Math.max(0, i - 1)];
        const [y1, r1] = line[Math.min(line.length - 1, i + 1)];
        const l = Math.hypot(y1 - y0, r1 - r0) || 1;
        const out = (y1 - y0) / l;
        const up = (r0 - r1) / l;
        return Array.from({ length: n }, (_, j) => {
          const a = ((j - 0.5) / n) * Math.PI * 2;
          return vert(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r, Math.sin(a) * out, up, Math.cos(a) * out);
        });
      });
      for (let i = 1; i < rows.length; i++) {
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n;
          const a = Math.abs(((j / n) * 360 + 180) % 360 - 180); // degrees round from its back
          const c = typeof col === "function" ? col((line[i][0] + line[i - 1][0]) / 2, a, j) : col;
          tri(rows[i - 1][j], rows[i - 1][k], rows[i][j], c, 0);
          tri(rows[i - 1][k], rows[i][k], rows[i][j], c, 0);
        }
      }
    }
    function flat(pts, col, kind = 1) {
      const [a, b, c] = pts;
      const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      const l = Math.hypot(...n) || 1;
      const ids = pts.map((p) => vert(...p, n[0] / l, n[1] / l, n[2] / l));
      for (let i = 2; i < ids.length; i++) tri(ids[0], ids[i - 1], ids[i], col, kind);
    }
    const disc = (cx, y, cz, r, n, col, kind) => flat(Array.from({ length: n }, (_, j) => [cx + Math.sin((j / n) * 6.2832) * r, y, cz + Math.cos((j / n) * 6.2832) * r]), col, kind);
    // Body: white above, black tiles below, black nose, windows, the long doors down its back.
    const body = [[2.2, 2.9], [3, 3.2], [6, 3.4], [12, 3.4], [17.5, 3.4], [19.6, 3.3], [20.4, 3.15], [22.2, 2.7], [23.8, 2.2], [25.4, 1.65], [27, 1.05], [28.3, 0.5], [29.2, 0.02]];
    lathe(body, 20, 0, 0, (y, a) => (y > 24 ? BLACK : a > 115 ? BLACK : y > 20.4 && y < 22.2 && a < 60 ? (a < 10 || a > 50 ? BLACK : [86, 190, 240]) : y > 6 && y < 17.5 && a < 10 ? GREY : WHITE));
    disc(0, 2.2, 0, 2.9, 14, STEEL);
    // The two pods by the tail, and three engines.
    for (const x of [-1.9, 1.9]) lathe([[1.5, 1], [2.2, 1.25], [5, 1.2], [7, 0.75], [8.2, 0.05]], 9, x, 2, WHITE);
    for (const [x, z] of [[0, 1.2], [-1.45, -1], [1.45, -1]]) {
      lathe([[0, 1.3], [1.1, 1.05], [2.4, 0.65]], 10, x, z, STEEL);
      disc(x, 0.15, z, 1.15, 10, [30, 28, 34], 2);
    }
    // Wings, black along the front edge and underneath; then the fin.
    const slab = (line, inner, at) => {
      for (const side of [0, 1]) {
        flat(line.map((p) => at(p, side)), side && at.under ? BLACK : WHITE);
        if (side && at.under) continue;
        for (let i = 1; i < inner.length; i++) flat([at(line[i - 1], side, 1), at(line[i], side, 1), at(inner[i], side, 1), at(inner[i - 1], side, 1)], BLACK);
      }
      line.forEach((p, i) => {
        const q = line[(i + 1) % line.length];
        flat([at(p, 0), at(q, 0), at(q, 1), at(p, 1)], i < inner.length - 1 ? BLACK : GREY);
      });
    };
    for (const m of [-1, 1]) {
      const wing = ([x, y], side, lift) => [m * x, y, side ? -2 : -1.15 + (lift ? 0.06 : 0)];
      wing.under = true;
      slab([[2.4, 17], [4.6, 11], [8.6, 4.6], [8.6, 2.4], [2.4, 1.8]], [[2.4, 13.2], [3.9, 9.4], [7, 4.2]], wing);
    }
    slab([[10, 3], [3.6, 8.4], [1.6, 8.4], [2.4, 3]], [[7.8, 3], [2.9, 7.4]], ([y, z], side, lift) => [(side ? -1 : 1) * (0.35 + (lift ? 0.05 : 0)), y, z]);
    return { V, T: T.map((t) => Float32Array.from(t)) };
  })();

  // Draws the model into a small picture of its own, pixel by pixel with a depth for each, so
  // it hides itself, and goes behind a planet, exactly where it should.
  const fine = dpr >= 2 ? 2 : 3;
  const shotC = document.createElement("canvas");
  const shotG = shotC.getContext("2d");
  let shot = null;
  let deep = null;
  const cast = new Float32Array(model.V.length * 5); // x, y, z, light, rim
  let drawn = null; // the last picture: when, and where its corner was from the ship
  function drawModel(ax, s, behind, t) {
    if (drawn && t - drawn.t < (ship.fly ? 0.015 : 0.05) && t >= drawn.t && drawn.fly === !!ship.fly) {
      hg.drawImage(shotC, 0, 0, drawn.N, drawn.N, ship.x + drawn.x, ship.y + drawn.y, drawn.w, drawn.w);
      return;
    }
    const half = Math.ceil(18.5 * s);
    const Q = dpr * fine;
    const N = Math.ceil(half * 2 * Q);
    if (!shot || shotC.width < N) {
      shotC.width = shotC.height = N + 8;
      shot = shotG.createImageData(N + 8, N + 8);
      deep = new Float32Array((N + 8) * (N + 8));
    }
    const W = shotC.width;
    const D = shot.data;
    D.fill(0);
    deep.fill(-1e9);
    const [R, U, B] = ax;
    // The picture's corner: the middle of the ship is at the middle of it.
    const left = ship.x + U[0] * 14 * s - half;
    const top = ship.y + U[1] * 14 * s - half;
    const l = Math.hypot(ship.x, ship.y) || 1;
    const lx = (-ship.x / l) * 0.74; // light from the sun in the corner, and some from our side
    const ly = (-ship.y / l) * 0.74;
    const lz = 0.67;
    model.V.forEach((v, i) => {
      const k = i * 5;
      cast[k] = (ship.x + (R[0] * v[0] + U[0] * v[1] + B[0] * v[2]) * s - left) * Q;
      cast[k + 1] = (ship.y + (R[1] * v[0] + U[1] * v[1] + B[1] * v[2]) * s - top) * Q;
      cast[k + 2] = ship.z + (R[2] * v[0] + U[2] * v[1] + B[2] * v[2]) * s;
      const nx = R[0] * v[3] + U[0] * v[4] + B[0] * v[5];
      const ny = R[1] * v[3] + U[1] * v[4] + B[1] * v[5];
      const nz = R[2] * v[3] + U[2] * v[4] + B[2] * v[5];
      cast[k + 3] = nx * lx + ny * ly + nz * lz;
      cast[k + 4] = nz;
    });
    const lit = (d) => 0.26 + 0.82 * Math.max(0, d * 0.88 + 0.12);
    for (const t of model.T) {
      const a = t[0] * 5;
      const b = t[1] * 5;
      const c = t[2] * 5;
      const kind = t[6];
      if (kind === 0 && cast[a + 4] < 0 && cast[b + 4] < 0 && cast[c + 4] < 0) continue;
      const x0 = cast[a];
      const y0 = cast[a + 1];
      const x1 = cast[b];
      const y1 = cast[b + 1];
      const x2 = cast[c];
      const y2 = cast[c + 1];
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-4) continue;
      const turn = kind === 1 && cast[a + 4] < 0 ? -1 : 1; // a flat face is lit on the side we see
      const la = lit(cast[a + 3] * turn);
      const lb = lit(cast[b + 3] * turn);
      const lc = lit(cast[c + 3] * turn);
      const hot = kind === 2 ? ship.burn : 0;
      const xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5));
      const xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5));
      const ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5));
      const yb = Math.min(W - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
      for (let y = ya; y <= yb; y++) {
        for (let x = xa; x <= xb; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const v = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / area;
          const w = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / area;
          const u = 1 - v - w;
          if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
          const z = u * cast[a + 2] + v * cast[b + 2] + w * cast[c + 2];
          const i = y * W + x;
          if (z <= deep[i]) continue;
          deep[i] = z;
          const L = u * la + v * lb + w * lc;
          const e = kind === 0 ? 1 - Math.max(0, u * cast[a + 4] + v * cast[b + 4] + w * cast[c + 4]) : 0;
          const rim = e * e * e * 42; // a little sky along its edges, so the black reads on black
          const q = i * 4;
          D[q] = t[3] * L + rim * 0.8 + hot * 225;
          D[q + 1] = t[4] * L + rim * 0.9 + hot * 170;
          D[q + 2] = t[5] * L + rim * 1.2 + hot * 80;
          D[q + 3] = 255;
        }
      }
    }
    for (const o of behind) {
      const r = ((o.size * unit) / 2) * (1 + 0.16 * o.grow);
      if (o.x + r < left || o.x - r > left + 2 * half || o.y + r < top || o.y - r > top + 2 * half) continue;
      for (let y = 0; y < N; y++) {
        const dy = top + (y + 0.5) / Q - o.y;
        for (let x = 0; x < N; x++) {
          const i = y * W + x;
          if (deep[i] < -1e8) continue;
          const dx = left + (x + 0.5) / Q - o.x;
          const g = r * r - dx * dx - dy * dy;
          if (g > 0 && deep[i] < Math.sqrt(g) - 1.2) D[i * 4 + 3] = 0;
        }
      }
    }
    shotG.putImageData(shot, 0, 0);
    hg.imageSmoothingQuality = "high";
    hg.drawImage(shotC, 0, 0, N, N, left, top, N / Q, N / Q);
    drawn = { t, N, w: N / Q, x: left - ship.x, y: top - ship.y, fly: !!ship.fly };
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
  const curve = (T, p0, v0, a0, p1, a1) => {
    const D = p1 - p0;
    const V = v0 * T;
    const A = a0 * T * T;
    const B = a1 * T * T;
    return [p0, V, A / 2, 10 * D - 6 * V - 1.5 * A + 0.5 * B, -15 * D + 8 * V + 1.5 * A - B, 6 * D - 3 * V - 0.5 * A + 0.5 * B];
  };
  const lasts = (T) => {
    stay = Math.max(stay, performance.now() + (T + 0.7) * 1000);
    setTimeout(check, (T + 0.75) * 1000);
  };
  function launch(to, section) {
    const sp = spot(to);
    const on = pad(to, sp);
    // A planet about to go off one end of its orbit and in at the other: head for its place.
    const lap = to.th + to.gap > ends(to)[1];
    if (lap) {
      const [x, y] = place(to, to.rest, performance.now() / 1000);
      on.x += x - to.x;
      on.y += y - to.y;
    }
    const d = Math.hypot(on.x - ship.x, on.y - ship.y);
    const T = Math.max(lap ? 2.8 : 0, 1.8 + d / 260 + Math.hypot(ship.vx, ship.vy) / 420);
    const push = ((42 + d * 0.12) * 58) / (T * T);
    const up = !ship.fly && ship.at ? pad(ship.at, ship.spot).n : null; // off the ground it goes straight up first
    const force = up ? up.map((v) => v * push) : [ship.ax, ship.ay, ship.az];
    ship.fly = {
      to,
      sp,
      tx: on.x,
      ty: on.y,
      tz: on.z,
      cx: curve(T, ship.x, ship.vx, force[0], on.x, on.n[0] * push),
      cy: curve(T, ship.y, ship.vy, force[1], on.y, on.n[1] * push),
      cz: curve(T, ship.z, ship.vz, force[2], on.z, on.n[2] * push),
      high: 16 + d * 0.14, // toward us on the way, over anything between
      t: 0,
      T,
      lap: lap ? to.laps : -1,
      from: 0,
      ride: false,
      b0: 0,
      q0: ship.q,
      size0: ship.size,
      big: 1.35,
      page: null,
    };
    if (section) ship.fly.page = trip(ship.fly, section);
    lasts(T);
  }
  // The planet it is coming to is setting off round its orbit: from here on the ship flies
  // alongside, closing in and landing as they go.
  function ride(f) {
    const o = f.to;
    const on = pad(o, f.sp);
    const d = Math.hypot(on.x - ship.x, on.y - ship.y);
    const T = Math.max(0.55, Math.min((1 - f.t) * f.T, 0.6 + d / 450));
    const push = ((24 + d * 0.1) * 20) / (T * T);
    f.b0 = f.b || 0;
    f.big = f.b0 > 0 ? ship.size : 1.35;
    f.size0 = ship.size;
    f.q0 = f.b0 > 0 ? null : ship.q;
    f.ride = true;
    f.lap = -1;
    f.from = 0;
    f.tx = on.x - o.x;
    f.ty = on.y - o.y;
    f.tz = on.z;
    f.cx = curve(T, ship.x - o.x, ship.vx - o.vx, ship.ax, f.tx, on.n[0] * push);
    f.cy = curve(T, ship.y - o.y, ship.vy - o.vy, ship.ay, f.ty, on.n[1] * push);
    f.cz = curve(T, ship.z, ship.vz, ship.az, f.tz, on.n[2] * push);
    f.high = 0;
    f.t = 0;
    f.T = T;
    if (f.page) f.page = trip(f, f.page.el);
    lasts(T);
  }

  function moveShip(dt) {
    const f = ship.fly;
    const ease = (k) => 1 - Math.exp(-dt * k);
    if (!f) {
      if (!ship.at) return;
      const on = pad(ship.at, ship.spot);
      ship.x = on.x;
      ship.y = on.y;
      ship.z = on.z;
      ship.vx = ship.at.vx;
      ship.vy = ship.at.vy;
      ship.vz = ship.ax = ship.ay = ship.az = 0;
      swing(on.q, 14, dt);
      ship.size += (1 - ship.size) * ease(12);
      ship.burn *= 1 - ease(12);
      return;
    }
    f.t = Math.min(1, f.t + dt / f.T);
    const p = f.t;
    const at = (c) => c[0] + p * (c[1] + p * (c[2] + p * (c[3] + p * (c[4] + p * c[5]))));
    const speed = (c) => (c[1] + p * (2 * c[2] + p * (3 * c[3] + p * (4 * c[4] + p * 5 * c[5])))) / f.T;
    const force = (c) => (2 * c[2] + p * (6 * c[3] + p * (12 * c[4] + p * 20 * c[5]))) / (f.T * f.T);
    const o = f.to;
    const ox = f.ride ? o.x : 0;
    const oy = f.ride ? o.y : 0;
    // The planet has drifted and turned a little since: lean the path after it. One on its
    // way round the far side is left alone until it is back.
    const on = pad(o, f.sp);
    if (f.lap >= 0 && o.laps !== f.lap) {
      f.lap = -1;
      f.from = p;
    }
    const lean = f.lap >= 0 ? 0 : smooth((p - f.from) / Math.max(0.01, 1 - f.from));
    const q = p * (1 - p);
    ship.x = at(f.cx) + ox + (on.x - ox - f.tx) * lean;
    ship.y = at(f.cy) + oy + (on.y - oy - f.ty) * lean;
    ship.z = at(f.cz) + (on.z - f.tz) * lean + f.high * 64 * q * q * q;
    const vx = speed(f.cx);
    const vy = speed(f.cy);
    const vz = speed(f.cz) + (f.high * 192 * q * q * (1 - 2 * p)) / f.T;
    ship.vx = vx + (f.ride ? o.vx : 0);
    ship.vy = vy + (f.ride ? o.vy : 0);
    ship.vz = vz;
    ship.ax = force(f.cx);
    ship.ay = force(f.cy);
    ship.az = force(f.cz);
    // Nose the way it is going, back to us, leaning into its turns; then, coasting, it turns
    // over to come down on its tail, and is square to the ground before it touches.
    const v = Math.hypot(vx, vy, vz);
    if (v > 6) {
      const n = [vx / v, vy / v, vz / v];
      const bank = Math.max(-0.7, Math.min(0.7, ((vx * ship.ay - vy * ship.ax) / (v * v + 900)) * 0.45));
      const flat = Math.hypot(n[0], n[1]);
      if (flat > 0.12) {
        const b = [(-n[2] * n[0]) / flat, (-n[2] * n[1]) / flat, flat];
        const r = cross(n, b);
        const c = Math.cos(bank);
        const s = Math.sin(bank);
        f.ahead = near(facing(n, b.map((k, i) => k * c + r[i] * s)), f.ahead || ship.q);
      }
    }
    f.down = near(on.q, f.down || f.ahead || ship.q);
    const b = f.b0 + (1 - f.b0) * smooth((p - 0.36) / 0.5);
    f.b = b;
    if (f.ahead) {
      const out = f.q0 ? between(near(f.q0, f.ahead), f.ahead, smooth(p / 0.32)) : f.ahead;
      swing(between(out, f.down, b), 12, dt);
    }
    const burn = f.b0 > 0.2 ? (p < 0.9 ? 0.7 : 0) : p < 0.4 ? 1 : p < 0.6 ? 0.2 : p < 0.94 ? 0.8 : 0;
    ship.burn += (burn - ship.burn) * ease(8);
    // Nearer to us on the way over, back to size by the time it is down.
    const up = smooth(p / 0.35);
    const land = smooth((p - 0.5) / 0.48);
    ship.size = (f.size0 + (f.big - f.size0) * up) * (1 - land) + land;
    if (Math.random() < ship.burn * dt * 70) {
      const s = 14 + Math.random() * 22;
      const n = axes(ship.q)[1];
      const j = () => (Math.random() - 0.5) * 0.5;
      puffs.push({ x: ship.x, y: ship.y, vx: (j() - n[0]) * s, vy: (j() - n[1]) * s, t: 0, T: 0.5 + Math.random() * 0.7 });
    }
    if (f.t >= 1) {
      movePage(f, dt);
      ship.at = o;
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
    const ax = axes(ship.q);
    const n = ax[1];
    const over = ship.fly ? [ship.at, ship.fly.to].filter(Boolean) : [ship.at];
    const flame = () => {
      if (ship.burn < 0.03) return;
      const hidden = over.some((o) => ship.z < -1 && Math.hypot(ship.x - o.x, ship.y - o.y) < (o.size * unit) / 2);
      if (hidden) return;
      const long = Math.hypot(n[0], n[1]); // how much of its length we see
      hg.save();
      hg.translate(ship.x, ship.y);
      hg.rotate(Math.atan2(n[1], n[0]) + Math.PI / 2);
      hg.scale(s, s);
      hg.globalAlpha = Math.min(1, ship.burn * 3);
      const len = 2.4 + (1 + 11 * ship.burn) * long * (0.85 + 0.15 * Math.sin(t * 60) + 0.1 * Math.sin(t * 37));
      const fl = hg.createLinearGradient(0, -2, 0, len);
      fl.addColorStop(0, "rgba(255,255,255,0.95)");
      fl.addColorStop(0.35, "rgba(255,214,110,0.9)");
      fl.addColorStop(1, "rgba(255,110,40,0)");
      hg.fillStyle = fl;
      hg.beginPath();
      hg.moveTo(-2.3, 0);
      hg.quadraticCurveTo(-2.3, len * 0.5, 0, len);
      hg.quadraticCurveTo(2.3, len * 0.5, 2.3, 0);
      hg.quadraticCurveTo(0, -2.4 * (1 - long), -2.3, 0);
      hg.fill();
      hg.restore();
    };
    if (n[2] >= 0) flame(); // nose toward us: the fire is behind it
    drawModel(ax, s, over, t);
    if (n[2] < 0) flame();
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
      o.sweep = null;
    });
    // The ship is wherever it was left; if the page has moved on since, it flies after it.
    if (open && !ship.at && !ship.fly) {
      ship.at = here();
      ship.spot = spot(ship.at);
      ship.q = pad(ship.at, ship.spot).q;
      ship.w = [0, 0, 0];
    }
    since = 0;
    wake();
  }

  // The sun, clicked while the menu is open: every planet gathers speed, goes on round its
  // orbit and slows down again in its own place.
  function gather() {
    orbs.forEach((o) => {
      const [lo, hi] = ends(o);
      if (o.gap > 4) return; // still on its way in
      o.gap = hi - o.th + (o.rest - lo);
      o.go = 0;
      if (ship.fly && ship.fly.to === o) ride(ship.fly);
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
  let calm = false; // open, and nothing but the slow drift going on
  function frame(ms) {
    raf = 0;
    const asleep = !open && since > 0.8 && Math.abs(54 - sunR) < 0.3;
    if (!asleep) raf = requestAnimationFrame(frame);
    else if (!still.matches) nap = setTimeout(wake, 110);
    const t = ms / 1000;
    if (calm && ms - last * 1000 < 14) return;
    const dt = last ? Math.min(0.05, t - last) : 1 / 60;
    last = t;
    if (root.classList.contains("case-open") || root.classList.contains("reel-open")) return;
    since += dt;
    // First, while nothing has been written yet: the browser need not work out the page twice.
    if (ship.fly && ship.fly.page) movePage(ship.fly, dt);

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
      o.hold += (((pointed === o && !ship.fly) ? 0 : 1) - o.hold) * (1 - Math.exp(-dt * 4)); // only the pointed planet eases to a stop; the rest keep orbiting
      if (open && !still.matches) o.turn += o.spin * dt;
      o.grow += ((pointed === o ? 1 : 0) - o.grow) * (1 - Math.exp(-dt * 9));
      // The moon is Earth's satellite: it rides a small, slow, slightly tilted orbit
      // around Earth's current spot instead of circling the sun, and sits out the
      // section, sweep and ship logic. Earth comes first in the list, so it is placed.
      if (o.satellite) {
        const host = orbs.find((h) => h.name === o.satellite) || orbs[0];
        if (!still.matches) o.msa = (o.msa || 0) + (o.speed || 0.6) * dt;
        else if (o.msa == null) o.msa = -0.7;
        const mr = (host.size * 0.5 + o.size * 0.5 + 7) * unit;
        o.x = host.x + Math.cos(o.msa) * mr;
        o.y = host.y + Math.sin(o.msa) * mr * 0.62;
        o.el.style.transform = `translate3d(${o.x.toFixed(2)}px, ${o.y.toFixed(2)}px, 0) scale(${(1 + 0.16 * o.grow).toFixed(3)})`;
        o.el.style.zIndex = Math.sin(o.msa) < 0 ? "-1" : "1"; // behind Earth on the far (top) half, in front on the near half
        continue;
      }
      let jumped = false;
      if (still.matches) {
        o.th = o.rest;
      } else if (open) {
        if (since < o.lag) {
          put(o, t, dt, true);
          continue;
        }
        const [lo, hi] = ends(o);
        const [leftOut, topBack] = edge10(o);
        if (o.sweep) {
          // The loop round the unseen side: a smootherstep eases it out of the
          // left edge, lets it coast, and eases it back in under the top.
          o.sweep.t += dt;
          const p = Math.min(1, o.sweep.t / o.sweep.dur);
          const e = p * p * p * (p * (p * 6 - 15) + 10); // smootherstep: still at both ends
          let raw = o.sweep.from + o.sweep.span * e;
          if (raw > hi) {
            raw = lo + (raw - hi);
            jumped = true;
          }
          o.th = raw;
          if (p >= 1) {
            o.th = topBack;
            o.sweep = null;
            o.laps++;
          }
        } else {
          // Falls in fast, loses speed, and is left with its slow drift.
          const k = 1 - Math.exp(-dt * (2.5 - o.i * 0.13));
          // With the ship still coming in to land, it waits until that is close.
          const f = ship.fly;
          if (!f || !f.ride || f.to !== o || f.t > 0.5) o.go += (1 - o.go) * (1 - Math.exp(-dt * 2.2));
          const step = o.gap * k * o.go * o.go;
          o.gap -= step;
          o.th += step + o.drift * dt * o.hold;
          // Once a tenth of the ball has slipped past the left edge, start the
          // eased loop round, back to a tenth under the top edge.
          if (o.gap < 0.5 && o.th >= leftOut) {
            o.sweep = { from: o.th, span: hi - o.th + (topBack - lo), t: 0, dur: 1.1 };
          } else if (o.th > hi) {
            o.th = lo + (o.th - hi);
            o.laps++;
            jumped = true;
          }
        }
      } else {
        o.th += (30 + since * 420) * dt; // swept on out of sight
      }
      put(o, t, dt, jumped);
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
      ship.q = pad(goalAt, ship.spot).q;
    }
    if (!still.matches && open && since > 1.2 && !ship.fly && ship.at !== goalAt) launch(goalAt);
    calm = open && !ship.fly && !quick && since > 2 && heat < 0.004 && !puffs.length && orbs.every((o) => !o.sweep && o.gap < 0.3 && Math.abs(o.grow - (pointed === o ? 1 : 0)) < 0.01);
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
