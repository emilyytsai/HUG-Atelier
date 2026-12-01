/*
 * A faint shooting star behind the cursor: a short tail that trails the pointer and fades,
 * with a few slow sparks falling off it. Mouse only; off under reduced motion and on touch.
 */
(() => {
  "use strict";

  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!fine.matches || still.matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "comet";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const g = canvas.getContext("2d");
  let W = 0;
  let H = 0;
  let dpr = 1;
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  size();
  window.addEventListener("resize", size);

  const TAIL = 520; // ms a point of the tail lives
  const trail = []; // {x, y, t}
  const sparks = []; // {x, y, vx, vy, t, life}
  let raf = 0;
  let last = null;

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      trail.push({ x: e.clientX, y: e.clientY, t: now });
      // A spark now and then, more when the pointer moves fast.
      if (last) {
        const v = Math.hypot(e.clientX - last.x, e.clientY - last.y);
        if (Math.random() < Math.min(0.15, v / 160)) {
          sparks.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 0.25, vy: 0.15 + Math.random() * 0.25, t: now, life: 700 + Math.random() * 600 });
        }
      }
      last = { x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(draw);
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => (last = null));

  function draw(now) {
    raf = 0;
    while (trail.length && now - trail[0].t > TAIL) trail.shift();
    for (let i = sparks.length - 1; i >= 0; i--) if (now - sparks[i].t > sparks[i].life) sparks.splice(i, 1);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";

    // The tail: thin and faint at its end, a little brighter and wider near the pointer.
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const k = 1 - (now - b.t) / TAIL; // 1 at the head, 0 at the end
      if (k <= 0) continue;
      g.strokeStyle = `rgba(214, 200, 255, ${(0.16 * k * k).toFixed(3)})`;
      g.lineWidth = 0.6 + 2.2 * k;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    // A soft glow at the head.
    const head = trail[trail.length - 1];
    if (head) {
      const k = 1 - (now - head.t) / TAIL;
      const gr = g.createRadialGradient(head.x, head.y, 0, head.x, head.y, 10);
      gr.addColorStop(0, `rgba(255, 240, 210, ${(0.16 * k).toFixed(3)})`);
      gr.addColorStop(1, "rgba(255, 240, 210, 0)");
      g.fillStyle = gr;
      g.fillRect(head.x - 10, head.y - 10, 20, 20);
    }
    // Sparks drift down slowly and fade.
    for (const p of sparks) {
      const age = now - p.t;
      const k = 1 - age / p.life;
      const x = p.x + p.vx * age * 0.06;
      const y = p.y + p.vy * age * 0.06;
      g.fillStyle = `rgba(255, 226, 170, ${(0.32 * k).toFixed(3)})`;
      g.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
    g.globalCompositeOperation = "source-over";
    if (trail.length || sparks.length) raf = requestAnimationFrame(draw);
  }
})();
