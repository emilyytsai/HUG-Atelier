/*
 * The portrait in the hero sits in a rift: a jagged tear with a glowing edge that shifts
 * slowly, and sheds particles that drift off, fade and shrink. The pointer knocks them
 * around as it passes. Under reduced motion the rift holds still and sheds nothing.
 */
(() => {
  "use strict";

  const box = document.getElementById("photo-open");
  if (!box) return;
  const img = box.querySelector("img");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const PAD = 0.22; // room round the portrait for the glow and the particles
  const N = 140; // points round the rift's edge
  const COLORS = [
    [120, 214, 255],
    [150, 120, 255],
    [90, 160, 255],
    [230, 244, 255],
  ];

  const canvas = document.createElement("canvas");
  canvas.className = "rift__fx";
  canvas.setAttribute("aria-hidden", "true");
  box.append(canvas);
  box.classList.add("is-rift");
  const g = canvas.getContext("2d");

  // A seeded random, so the tear has the same shape on every visit.
  let seed = 20261201;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // The tear, after the rifts in Fortnite: a tall slit hanging in the air, its sides curved
  // and leaning a little, pointed at the top and bottom. The rim is cracked all the way
  // round in small sharp teeth of uneven size, a few deeper notches bite in, and energy
  // cracks branch off it into the dark. Each point breathes on its own slow timing.
  const waves = [
    [1.5, 0.018, rand() * 6.28],
    [3, 0.012, rand() * 6.28],
    [6, 0.007, rand() * 6.28],
  ];
  const shard = new Array(N).fill(0);
  {
    let i = 0;
    let from = 0;
    while (i < N) {
      const run = 2 + Math.floor(rand() * 7);
      const to = rand() < 0.18 ? -(0.03 + rand() * 0.05) : (rand() - 0.3) * 0.07;
      for (let j = 0; j < run && i < N; j++, i++) shard[i] = from + ((to - from) * (j + 1)) / run;
      from = to;
    }
  }
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const side = t < 0.5 ? 1 : -1; // right side top to bottom, then left side bottom to top
    const v = t < 0.5 ? t * 2 : 2 - t * 2;
    const taper = Math.sin(Math.PI * v); // 0 at the tips, 1 at the middle
    let jag = waves.reduce((acc, [fq, amp, ph]) => acc + amp * Math.sin(fq * Math.PI * 2 * v + ph + (side > 0 ? 0 : 2)), 0);
    jag += shard[i] * Math.min(1, taper * 2.2); // shards, fading out toward the clean tips
    jag += (rand() - 0.5) * 0.006 * taper;
    pts.push({ side, v, taper, jag, ph: rand() * Math.PI * 2, sp: 0.5 + rand() * 1.2 });
  }
  // Energy cracks running off the rim: short zigzag branches, each flickering on its own.
  const branches = [];
  for (let k = 0; k < 7; k++) {
    const at = Math.floor((0.08 + rand() * 0.34 + (k % 2) * 0.5) * N);
    const segs = [];
    let ang = (rand() - 0.5) * 1.2;
    const n = 3 + Math.floor(rand() * 3);
    const len = 0.08 + rand() * 0.1;
    for (let j = 0; j < n; j++) {
      ang += (rand() - 0.5) * 1.3;
      segs.push({ ang, len: len / n });
    }
    branches.push({ at, segs, ph: rand() * 6.28, sp: 0.6 + rand() * 1.4 });
  }

  let W = 0;
  let H = 0;
  let dpr = 1;
  let shape = []; // this frame's edge, in the portrait's own 0-1 space
  const parts = [];
  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0 };
  let raf = 0;
  let last = 0;
  let spawn = 0;

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = box.clientWidth;
    H = box.clientHeight;
    canvas.width = Math.round(W * (1 + 2 * PAD) * dpr);
    canvas.height = Math.round(H * (1 + 2 * PAD) * dpr);
  }

  // Portrait space (0-1) to canvas pixels.
  const cx = (u) => W * PAD + u * W;
  const cy = (v) => H * PAD + v * H;

  function edge(t) {
    shape = pts.map((p) => {
      const breathe = still.matches ? 0 : 0.008 * Math.sin(t * 0.0011 * p.sp + p.ph);
      const half = (0.44 * Math.pow(p.taper, 0.95) + p.jag) * Math.min(1, p.taper * 3) + breathe;
      const lean = 0.07 * (0.5 - p.v); // the top leans right, the bottom left
      return { u: 0.5 + lean + p.side * Math.max(0.002, half), v: -0.09 + 1.16 * p.v };
    });
    img.style.clipPath = "polygon(" + shape.map((q) => `${(q.u * 100).toFixed(2)}% ${(q.v * 100).toFixed(2)}%`).join(",") + ")";
  }

  function drawEdge(t) {
    g.beginPath();
    shape.forEach((q, i) => (i ? g.lineTo(cx(q.u), cy(q.v)) : g.moveTo(cx(q.u), cy(q.v))));
    g.closePath();
    const pulse = still.matches ? 1 : 0.85 + 0.15 * Math.sin(t / 900);
    g.lineJoin = "miter";
    g.shadowColor = "rgba(120,80,255,0.9)";
    g.shadowBlur = 38 * pulse;
    g.strokeStyle = "rgba(110,80,255,0.28)";
    g.lineWidth = 16;
    g.stroke();
    g.shadowColor = "rgba(90,200,255,0.95)";
    g.shadowBlur = 14;
    g.strokeStyle = "rgba(110,215,255,0.9)";
    g.lineWidth = 2.6;
    g.stroke();
    g.shadowBlur = 4;
    g.strokeStyle = "rgba(240,250,255,0.95)";
    g.lineWidth = 1;
    g.stroke();
    // The cracks, from wherever their point on the rim is this frame.
    for (const b of branches) {
      const q = shape[b.at];
      const side = pts[b.at].side;
      let x = cx(q.u);
      let y = cy(q.v);
      const flick = still.matches ? 0.8 : Math.max(0, Math.sin(t / 700 * b.sp + b.ph)) * 0.6 + 0.4;
      g.globalAlpha = flick;
      g.beginPath();
      g.moveTo(x, y);
      for (const sg of b.segs) {
        x += Math.cos(sg.ang) * sg.len * W * side;
        y += Math.sin(sg.ang) * sg.len * W;
        g.lineTo(x, y);
      }
      g.shadowColor = "rgba(100,190,255,0.95)";
      g.shadowBlur = 12;
      g.strokeStyle = "rgba(160,225,255,0.85)";
      g.lineWidth = 1.6;
      g.stroke();
    }
    g.globalAlpha = 1;
    g.shadowBlur = 0;
  }

  // A particle leaves a random point on the edge, outward, slowly.
  function shed() {
    const i = Math.floor(Math.random() * N);
    const a = shape[i];
    const b = shape[(i + 1) % N];
    const f = Math.random();
    const u = a.u + (b.u - a.u) * f;
    const v = a.v + (b.v - a.v) * f;
    const x = cx(u);
    const y = cy(v);
    let nx = x - cx(0.5);
    let ny = y - cy(0.5);
    const d = Math.hypot(nx, ny) || 1;
    nx /= d;
    ny /= d;
    const sp = 8 + Math.random() * 22;
    parts.push({
      x,
      y,
      vx: nx * sp + (Math.random() - 0.5) * 8,
      vy: ny * sp + (Math.random() - 0.5) * 8,
      age: 0,
      life: 1.6 + Math.random() * 1.8,
      r: 1 + Math.random() * 2,
      c: COLORS[Math.floor(Math.random() * COLORS.length)],
    });
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const r = box.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight || document.hidden || document.documentElement.classList.contains("reel-open")) {
      last = 0;
      return;
    }
    if (box.clientWidth !== W || box.clientHeight !== H) size();
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    edge(t);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W * (1 + 2 * PAD), H * (1 + 2 * PAD));
    g.globalCompositeOperation = "lighter";
    drawEdge(t);
    if (still.matches) return;

    spawn += dt * 55;
    while (spawn > 1 && parts.length < 260) {
      shed();
      spawn -= 1;
    }
    // The pointer, in canvas pixels; its pull fades if it stops moving.
    const mx = mouse.x - (r.left - W * PAD);
    const my = mouse.y - (r.top - H * PAD);
    const calm = Math.pow(0.02, dt);
    mouse.vx *= calm;
    mouse.vy *= calm;
    const R = 80;
    for (let k = parts.length - 1; k >= 0; k--) {
      const p = parts[k];
      p.age += dt;
      if (p.age > p.life) {
        parts.splice(k, 1);
        continue;
      }
      const dx = p.x - mx;
      const dy = p.y - my;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 0.01) {
        const push = Math.pow(1 - d / R, 2);
        p.vx += (dx / d) * push * 900 * dt + mouse.vx * push * 0.06;
        p.vy += (dy / d) * push * 900 * dt + mouse.vy * push * 0.06;
      }
      const damp = Math.pow(0.45, dt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k1 = 1 - p.age / p.life;
      g.globalAlpha = Math.pow(k1, 1.3) * 0.9;
      g.fillStyle = `rgb(${p.c[0]},${p.c[1]},${p.c[2]})`;
      g.beginPath();
      g.arc(p.x, p.y, p.r * (0.4 + 0.6 * k1), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      const now = performance.now();
      const dt = Math.max(8, now - (mouse.t || now - 16)) / 1000;
      if (mouse.t) {
        mouse.vx = mouse.vx * 0.5 + ((e.clientX - mouse.x) / dt) * 0.5;
        mouse.vy = mouse.vy * 0.5 + ((e.clientY - mouse.y) / dt) * 0.5;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.t = now;
    },
    { passive: true },
  );

  size();
  raf = requestAnimationFrame(frame);
})();
