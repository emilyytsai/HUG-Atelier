/*
 * The curved photo carousel used inside the project pop-outs: the same cylinder as the ASI
 * event photos (after the Outpace Studios homepage), sized to the box it sits in. The
 * viewer stands in the middle and the photos drift slowly past; a drag or a sideways
 * swipe moves it, and a flick carries on and slows down. Under reduced motion it holds.
 *   const reel = Cylinder(box, urls); ... reel.destroy();
 */
(() => {
  "use strict";

  const STEP = 24; // degrees of cylinder per photo
  const STRIPS = 6; // each photo is bent round the cylinder in this many strips
  const SPEED = 0.12; // photos per second, drifting
  const rad = (d) => (d * Math.PI) / 180;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  window.Cylinder = function Cylinder(box, urls) {
    const stage = document.createElement("div");
    const world = document.createElement("div");
    stage.className = "cyl";
    world.className = "cyl__world";
    stage.append(world);
    box.replaceChildren(stage);

    // A short set repeats round the cylinder so it never runs out.
    let list = urls.slice();
    while (list.length && list.length < 14) list = list.concat(urls);
    const n = list.length;

    const pool = [];
    for (let c = 0; c < 13; c++) {
      const strips = [];
      for (let j = 0; j < STRIPS; j++) {
        const el = document.createElement("div");
        el.className = "cyl__strip";
        world.append(el);
        strips.push(el);
      }
      pool.push({ strips, url: "", shown: undefined });
    }
    urls.forEach((u) => {
      const im = new Image();
      im.src = u;
      if (im.decode) im.decode().catch(() => {});
    });

    let s = 0; // drawn position along the strip of photos, in photos
    let goal = 0; // where it is heading; s eases toward it
    let fling = 0; // speed left over from a drag, photos per second
    let geo = null;
    let raf = 0;
    let last = 0;
    let drag = null;

    // Sizes and strip layout, only when the box changes size.
    function layout() {
      const bw = box.clientWidth;
      const bh = box.clientHeight;
      const w = Math.min(bw * (bw < 640 ? 0.72 : 0.42), bh * 1.2); // a phone shows fewer, bigger photos
      const h = (w * 2) / 3;
      const R = (w * 1.08) / rad(STEP);
      const P = R * 0.9;
      const sw = w / STRIPS;
      stage.style.perspective = P.toFixed(0) + "px";
      pool.forEach((card) =>
        card.strips.forEach((el, k) => {
          el.style.width = (sw + 1).toFixed(1) + "px";
          el.style.height = h.toFixed(1) + "px";
          el.style.marginLeft = (-(sw + 1) / 2).toFixed(1) + "px";
          el.style.marginTop = (-h / 2).toFixed(1) + "px";
          el.style.backgroundSize = `${w.toFixed(1)}px ${h.toFixed(1)}px`;
          el.style.backgroundPosition = `${(-k * sw).toFixed(1)}px 0`;
        }),
      );
      geo = { bw, bh, w, R, P, span: (w / R) * (180 / Math.PI) };
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
      last = t;
      if (!geo || geo.bw !== box.clientWidth || geo.bh !== box.clientHeight) layout();
      if (!drag) {
        goal += (still.matches ? 0 : SPEED) * dt + fling * dt;
        fling *= Math.pow(0.04, dt);
      }
      s += (goal - s) * (1 - Math.pow(0.0004, dt));
      const { R, P, span } = geo;
      const base = Math.floor(s);
      const seen = new Set();
      for (let i = base - 6; i <= base + 6; i++) {
        // Each photo keeps the same card the whole time it is on screen.
        const card = pool[((i % pool.length) + pool.length) % pool.length];
        seen.add(card);
        const centre = (i - s) * STEP;
        const show = Math.abs(centre) < 80;
        if (card.shown !== show) {
          card.shown = show;
          card.strips.forEach((el) => (el.style.visibility = show ? "visible" : "hidden"));
        }
        if (!show) continue;
        const url = list[((i % n) + n) % n];
        if (card.url !== url) {
          card.url = url;
          card.strips.forEach((el) => (el.style.backgroundImage = `url("${url}")`));
        }
        card.strips.forEach((el, k) => {
          const a = rad(centre + ((k + 0.5) / STRIPS - 0.5) * span);
          el.style.transform = `translate3d(${(R * Math.sin(a)).toFixed(2)}px, 0, ${(P - R * Math.cos(a)).toFixed(2)}px) rotateY(${((-a * 180) / Math.PI).toFixed(3)}deg)`;
        });
      }
      pool.forEach((card) => {
        if (!seen.has(card) && card.shown) {
          card.shown = false;
          card.strips.forEach((el) => (el.style.visibility = "hidden"));
        }
      });
    }

    // Drag: the strip follows the hand, and a flick carries on and slows down.
    const down = (e) => {
      drag = { x: e.clientX, t: performance.now(), v: 0 };
      fling = 0;
      stage.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (!drag) return;
      const now = performance.now();
      const step = -(e.clientX - drag.x) / (geo ? geo.w : 500);
      goal += step;
      const dt = Math.max(1, now - drag.t) / 1000;
      drag.v = drag.v * 0.6 + (step / dt) * 0.4;
      drag.x = e.clientX;
      drag.t = now;
    };
    const up = () => {
      if (!drag) return;
      fling = performance.now() - drag.t < 80 ? Math.max(-6, Math.min(6, drag.v)) : 0;
      drag = null;
    };
    // Only a sideways swipe turns it; an up-and-down scroll still scrolls the pop-out.
    const wheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      goal += e.deltaX * 0.0025;
    };
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    stage.addEventListener("wheel", wheel, { passive: false });
    raf = requestAnimationFrame(frame);

    return {
      step(d) {
        goal = Math.round(goal) + d;
      },
      destroy() {
        cancelAnimationFrame(raf);
        box.replaceChildren();
      },
    };
  };
})();
