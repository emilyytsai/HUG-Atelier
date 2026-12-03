/*
 * The space behind the whole page (after the space stage of Spore): a fixed canvas with
 * nebula clouds and layers of stars and dust. When the page scrolls, every layer slides
 * the same way at its own speed (the clouds barely move, the near dust moves most), so
 * the page reads as moving through deep space. Stars twinkle. Under reduced motion it
 * holds still.
 */
(() => {
  "use strict";

  const canvas = document.createElement("canvas");
  canvas.className = "space";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const g = canvas.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Layers, far to near: how many, how fast they slide with the scroll, how big and bright.
  const LAYERS = [
    { n: 300, speed: 0.04, size: [0.4, 1.0], alpha: [0.2, 0.5] },
    { n: 110, speed: 0.1, size: [0.7, 1.4], alpha: [0.35, 0.75] },
    { n: 32, speed: 0.22, size: [1.1, 2.1], alpha: [0.5, 0.9], glow: true },
    { n: 16, speed: 0.45, size: [2, 5], alpha: [0.03, 0.09], dust: true },
  ];
  const TINTS = [
    [255, 255, 255],
    [200, 215, 255],
    [170, 190, 255],
    [255, 226, 180],
    [255, 200, 235],
    [190, 255, 245],
  ];
  const NEBULA_SPEED = 0.015;

  let W = 0;
  let H = 0;
  let dpr = 1;
  let layers = [];
  let nebula = null;
  let raf = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // A soft round sprite, reused for glowing stars and dust.
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  {
    const s = sprite.getContext("2d");
    const gr = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.2, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    s.fillStyle = gr;
    s.fillRect(0, 0, 64, 64);
  }

  // The clouds: big soft blobs of violet, blue, magenta and teal on a tile twice the
  // screen's height, so it can wrap as it slides.
  function paintNebula() {
    const c = document.createElement("canvas");
    const w = Math.round(W * dpr * 0.5); // drawn at half size; it is all soft
    const h = Math.round(H * 2 * dpr * 0.5);
    c.width = w;
    c.height = h;
    const n = c.getContext("2d");
    const blobs = [
      [118, 72, 255],
      [64, 104, 255],
      [196, 78, 222],
      [40, 170, 220],
      [90, 60, 200],
      [150, 90, 255],
    ];
    for (let i = 0; i < 14; i++) {
      const [r, gg, b] = blobs[i % blobs.length];
      const x = rand(-0.1, 1.1) * w;
      const y = (i / 14) * h + rand(-0.1, 0.1) * h;
      const rad = rand(0.25, 0.6) * Math.max(w, h * 0.5);
      const gr = n.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${r},${gg},${b},${rand(0.03, 0.062).toFixed(3)})`);
      gr.addColorStop(0.45, `rgba(${r},${gg},${b},${rand(0.008, 0.019).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      n.fillStyle = gr;
      // Repeat each blob one tile up and down so the wrap has no seam.
      for (const dy of [-h, 0, h]) {
        n.save();
        n.translate(0, dy);
        n.fillRect(0, 0, w, h);
        n.restore();
      }
    }
    return c;
  }

  function build() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    nebula = paintNebula();
    layers = LAYERS.map((L) => ({
      ...L,
      tile: H * 1.4,
      stars: Array.from({ length: Math.round((L.n * W) / 1440) }, () => ({
        x: Math.random() * W,
        y: Math.random() * H * 1.4,
        r: rand(L.size[0], L.size[1]),
        a: rand(L.alpha[0], L.alpha[1]),
        c: L.dust ? pick([[150, 130, 255], [110, 160, 255], [220, 140, 255]]) : pick(TINTS),
        tw: rand(0.6, 2.2), // twinkle speed
        ph: rand(0, Math.PI * 2),
      })),
    }));
  }

  function render(t) {
    const sy = still.matches ? 0 : window.scrollY;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.fillStyle = "#040208";
    g.fillRect(0, 0, W, H);

    // Clouds, barely moving.
    const nh = H * 2;
    const ny = -((sy * NEBULA_SPEED) % nh);
    g.drawImage(nebula, 0, ny, W, nh);
    g.drawImage(nebula, 0, ny + nh, W, nh);

    g.globalCompositeOperation = "lighter";
    for (const L of layers) {
      const off = (sy * L.speed) % L.tile;
      for (const s of L.stars) {
        let y = s.y - off;
        if (y < -10) y += L.tile;
        if (y > H + 10) continue;
        const tw = L.dust || still.matches ? 1 : 0.88 + 0.12 * Math.sin((t / 1000) * s.tw + s.ph);
        g.globalAlpha = s.a * tw;
        if (L.glow || L.dust) {
          const d = s.r * (L.dust ? 9 : 6);
          g.drawImage(sprite, s.x - d / 2, y - d / 2, d, d);
          if (L.glow) {
            g.fillStyle = `rgb(${s.c[0]},${s.c[1]},${s.c[2]})`;
            g.fillRect(s.x - s.r / 2, y - s.r / 2, s.r, s.r);
          }
        } else {
          g.fillStyle = `rgb(${s.c[0]},${s.c[1]},${s.c[2]})`;
          g.fillRect(s.x, y, s.r, s.r);
        }
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // ~30fps is plenty for a slow twinkle and parallax, and halves the per-frame
  // work. Under reduced motion the field never changes, so it draws once and the
  // loop stops entirely instead of repainting an identical frame 60 times a second.
  let lastT = -999;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - lastT < 32) return;
    lastT = t;
    render(t);
  }
  function start() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (still.matches) render(0);
    else raf = requestAnimationFrame(loop);
  }
  build();
  start();
  let wait = 0;
  window.addEventListener("resize", () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      build();
      start();
    }, 150);
  });
  still.addEventListener("change", start);
})();
