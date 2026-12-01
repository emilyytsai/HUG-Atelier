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
    [80, 160, 255],
    [120, 214, 255],
    [70, 110, 255],
    [214, 238, 255],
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

  // The tear: a tall diamond, sharp at the top and bottom and widest a little above the
  // middle (where the face is), its edges rough and uneven, with a handful of shards and
  // cracks where it has torn further. Each point breathes on its own slow timing.
  const waves = [
    [2, 0.018, rand() * 6.28],
    [3, 0.014, rand() * 6.28],
    [5, 0.011, rand() * 6.28],
    [9, 0.008, rand() * 6.28],
  ];
  const tears = new Map();
  for (let k = 0; k < 9; k++) {
    const at = Math.floor(rand() * N);
    const out = rand() < 0.6; // most shards reach out; some crack inward
    const depth = (out ? 1 : -1) * (0.035 + rand() * 0.06);
    const wide = 1 + Math.floor(rand() * 3);
    for (let j = -wide; j <= wide; j++) {
      const i = (at + j + N) % N;
      tears.set(i, (tears.get(i) || 0) + depth * (1 - Math.abs(j) / (wide + 1)));
    }
  }
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const m = 1.15; // just past a straight-sided diamond
    const r = 1 / Math.pow(Math.pow(Math.abs(c), m) + Math.pow(Math.abs(s), m), 1 / m);
    let jag = waves.reduce((t, [f, amp, ph]) => t + amp * Math.sin(f * a + ph), 0);
    jag += (rand() - 0.5) * 0.02 + (tears.get(i) || 0);
    // The tips pull out into long, sharp points.
    const tip = Math.max(0, Math.abs(s) - 0.93) / 0.07;
    jag += tip * tip * 0.07;
    pts.push({ c: c * r, s: s * r, jag, ph: rand() * Math.PI * 2, sp: 0.4 + rand() * 0.8 });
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
      const k = 1 + p.jag + (still.matches ? 0 : 0.012 * Math.sin(t * 0.0009 * p.sp + p.ph));
      return { u: 0.5 + 0.5 * p.c * k, v: 0.4 + (p.s < 0 ? 0.42 : 0.6) * p.s * k };
    });
    img.style.clipPath = "polygon(" + shape.map((q) => `${(q.u * 100).toFixed(2)}% ${(q.v * 100).toFixed(2)}%`).join(",") + ")";
  }

  function drawEdge(t) {
    g.beginPath();
    shape.forEach((q, i) => (i ? g.lineTo(cx(q.u), cy(q.v)) : g.moveTo(cx(q.u), cy(q.v))));
    g.closePath();
    const shift = still.matches ? 0 : (t / 6000) % 1;
    const gr = g.createLinearGradient(cx(0), cy(0), cx(1), cy(1));
    gr.addColorStop(0, "rgba(90,150,255,0.95)");
    gr.addColorStop((0.35 + shift * 0.3) % 1, "rgba(130,220,255,0.95)");
    gr.addColorStop(1, "rgba(80,110,255,0.95)");
    g.lineJoin = "round";
    g.shadowColor = "rgba(70,150,255,0.85)";
    g.shadowBlur = 30;
    g.strokeStyle = "rgba(60,130,255,0.22)";
    g.lineWidth = 14;
    g.stroke();
    g.shadowBlur = 8;
    g.globalAlpha = 0.85;
    g.strokeStyle = gr;
    g.lineWidth = 1.6;
    g.stroke();
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    g.strokeStyle = "rgba(230,244,255,0.6)";
    g.lineWidth = 0.6;
    g.stroke();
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
