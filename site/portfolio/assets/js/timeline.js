/*
 * ASI timeline layout. Each event carries its place on the line (0 to 1) in data-x;
 * the semesters share the line equally.
 *
 * Model (wide landscape screens, motion allowed): the timeline floats as a 3D model the
 * visitor drives with the mouse. Each semester is a solid slab; the line runs across their
 * tops and each event's card stands on a stalk at its date. Drag turns it, right-drag or
 * Shift-drag moves it, Ctrl + scroll or a pinch zooms; the page scroll never moves it.
 * A semester zooms in on itself; "All semesters", the reset button or Esc goes back.
 *
 * Landscape without the model: the line runs across the page and each card gets a lane,
 * above or below, so cards never cover each other and no line runs through a card.
 *
 * Portrait: the line runs down the left, each semester a band, each card a row to the
 * right; crowded cards are pushed down with an angled line back to their dot.
 *
 * Runs again on resize, when the screen turns and when reduced motion changes.
 */
(() => {
  "use strict";

  const tl = document.getElementById("asi-timeline");
  if (!tl) return;
  const section = document.getElementById("asi");
  const back = document.getElementById("stage-back");
  const events = Array.from(tl.querySelectorAll(".tl__event"));
  const terms = Array.from(tl.querySelectorAll(".tl__term"));
  const zooms = terms.map((t) => t.querySelector(".tl__zoom"));
  const portrait = window.matchMedia("(orientation: portrait)");
  const wide = window.matchMedia("(min-width: 900px) and (orientation: landscape) and (prefers-reduced-motion: no-preference)");
  const n = terms.length;
  const GAP = 12;

  // Up to five lanes a side, nearest first, alternating above and below.
  const lanes = [];
  for (let k = 0; k < 5; k++) lanes.push(["is-up", k], ["is-down", k]);

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function clear() {
    tl.classList.remove("is-vertical");
    events.forEach((ev) => {
      ev.classList.remove("is-up", "is-down", "is-flip");
      ["--lane", "--y", "--len", "--ang", "--cx", "--cy", "--cw", "--depth", "--rise", "--slen", "--sang"].forEach((p) =>
        ev.style.removeProperty(p),
      );
      ev.style.setProperty("--x", ev.dataset.x); // the policy blocks style attributes, so set here
      ev.dataset.term = String(Math.min(n - 1, Math.floor(parseFloat(ev.dataset.x) * n)));
    });
    terms.forEach((t) => ["--top", "--h"].forEach((p) => t.style.removeProperty(p)));
  }

  // ------------------------------------------------------------------ across
  function across() {
    const width = tl.clientWidth;
    if (!width) return;
    const style = getComputedStyle(tl);
    const card = parseFloat(style.getPropertyValue("--card")) || 132;
    const gapLane = parseFloat(style.getPropertyValue("--gap-lane")) || 160;
    const reach0 = parseFloat(style.getPropertyValue("--reach-0")) || 30;
    const placed = [];

    const fits = (side, lane, from, to, x) =>
      placed.every((p) => {
        if (p.side !== side) return true;
        if (p.lane === lane) return to + GAP <= p.from || from >= p.to + GAP;
        if (p.lane < lane) return x < p.from - 4 || x > p.to + 4; // my line would cross a nearer card
        return p.x < from - 4 || p.x > to + 4; // my card would cover a farther card's line
      });
    const free = (side, lane, from, to) =>
      placed.every((p) => p.side !== side || p.lane !== lane || to + GAP <= p.from || from >= p.to + GAP);

    events
      .map((ev) => ({ ev, x: parseFloat(ev.dataset.x) * width }))
      .sort((a, b) => a.x - b.x)
      .forEach(({ ev, x }) => {
        // Each lane, nearest first, tried with the card opening right of its line,
        // then left of it; a card never runs past either end.
        const ways = [false, true].filter((f) => (f ? x - card >= 0 : x + card <= width));
        let pick = -1;
        let flip = ways[0] || false;
        for (let i = 0; i < lanes.length && pick < 0; i++) {
          for (const f of ways) {
            const from = f ? x - card : x;
            if (fits(lanes[i][0], lanes[i][1], from, from + card, x)) {
              pick = i;
              flip = f;
              break;
            }
          }
        }
        if (pick < 0) {
          for (let i = 0; i < lanes.length && pick < 0; i++) {
            const from = flip ? x - card : x;
            if (free(lanes[i][0], lanes[i][1], from, from + card)) pick = i;
          }
        }
        if (pick < 0) pick = lanes.length - 1;
        const from = flip ? x - card : x;
        const [side, lane] = lanes[pick];
        placed.push({ side, lane, from, to: from + card, x });
        ev.classList.add(side);
        ev.classList.toggle("is-flip", flip);
        ev.style.setProperty("--lane", String(lane));
      });

    // Only as tall as the lanes in use, on each side.
    const tallest = Math.max(...events.map((ev) => ev.querySelector(".tl__card").offsetHeight));
    const side = (s) => {
      const used = placed.filter((p) => p.side === s);
      return used.length ? reach0 + Math.max(...used.map((p) => p.lane)) * gapLane + tallest + 8 : 40;
    };
    tl.style.setProperty("--up-h", side("is-up") + "px");
    tl.style.setProperty("--down-h", side("is-down") + "px");
  }

  // -------------------------------------------------------------------- down
  function down() {
    tl.classList.add("is-vertical");
    const width = tl.clientWidth;
    const cx = 28; // card column, from the line
    const cw = Math.max(160, width - 5 - cx);
    const rowH = Math.max(...events.map((ev) => ev.querySelector(".tl__card").offsetHeight), 63);
    const row = rowH + 16;
    const head = 40; // room under each semester label

    const groups = terms.map(() => []);
    events.forEach((ev) => {
      const p = parseFloat(ev.dataset.x) * n;
      const s = Math.min(n - 1, Math.floor(p));
      groups[s].push({ ev, within: p - s });
    });

    let top = 0;
    let last = -Infinity; // bottom of the last card placed
    groups.forEach((list, s) => {
      list.sort((a, b) => a.within - b.within);
      const h = Math.max(220, head + list.length * row + 24);
      terms[s].style.setProperty("--top", top + "px");
      list.forEach(({ ev, within }) => {
        const y = top + head + within * (h - head);
        const cardTop = Math.max(y - rowH / 2, last + 16, top + head - 8);
        last = cardTop + rowH;
        const dy = cardTop + rowH / 2 - y;
        ev.style.setProperty("--y", y.toFixed(1) + "px");
        ev.style.setProperty("--cx", cx + "px");
        ev.style.setProperty("--cy", (cardTop - y).toFixed(1) + "px");
        ev.style.setProperty("--cw", cw + "px");
        ev.style.setProperty("--len", Math.hypot(cx, dy).toFixed(1) + "px");
        ev.style.setProperty("--ang", ((Math.atan2(dy, cx) * 180) / Math.PI).toFixed(2) + "deg");
      });
      const band = Math.max(h, last - top + 24);
      terms[s].style.setProperty("--h", band + "px");
      top += band;
    });
    tl.style.setProperty("--tl-h", top + "px");
  }

  // ------------------------------------------------------------------- model
  // The camera: yaw turns the model, pitch tips it toward the viewer, zoom scales it,
  // px/py move it on screen, fx is the point along the line it turns around (a
  // focused semester). Every value eases toward its target, so it glides.
  let model = false;
  let zoom = -1;
  let raf = 0;
  let seen = false;
  const FZ = n * 0.86; // zoom for one semester
  const HOME = { yaw: -10, pitch: 58, zoom: 0.86, px: 0, py: 80, fx: 0, zk: 1, cs: 0.74, op: 1 };
  const tgt = { ...HOME };
  const cur = { ...HOME, pitch: 80, py: 200, op: 0 };
  let faces = [];
  const stage = section.querySelector(".tl-scroll");
  const ctrl = document.getElementById("stage-ctrl");
  const nudge = document.getElementById("stage-nudge");

  function buildModel() {
    section.classList.add("has-model");
    tl.classList.add("is-model");
    stage.tabIndex = 0;
    zooms.forEach((b) => (b.disabled = false));
    if (ctrl) ctrl.hidden = false;
    // Each semester becomes a slab: the panel is its top, four sides and a base hang under it.
    faces.forEach((f) => f.remove());
    faces = [];
    terms.forEach((t) => {
      ["front", "back", "left", "right", "base"].forEach((f) => {
        const s = document.createElement("span");
        s.className = "tl__face tl__face--" + f;
        s.setAttribute("aria-hidden", "true");
        t.append(s);
        faces.push(s);
      });
    });
    across(); // lanes and sides, then lifted off the slabs
    events.forEach((ev, i) => {
      const lane = parseInt(ev.style.getPropertyValue("--lane") || "0", 10) || 0;
      const behind = ev.classList.contains("is-up");
      const depth = behind ? -(50 + lane * 95) : 40 + lane * 80;
      const rise = 50 + lane * 45 + (i % 3) * 16;
      stand(ev, depth, rise);
      ev.dataset.depth = String(depth);
      ev.dataset.rise = String(rise);
      ev.dataset.flip = ev.classList.contains("is-flip") ? "1" : "";
    });
    if (zoom >= 0) setZoom(zoom);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  // A card on its stalk: depth across the slab (negative: behind the line), rise off it.
  // dx moves the card along the line, away from its dot; the stalk leans to follow.
  function stand(ev, depth, rise, dx = 0) {
    const deg = (r) => ((r * 180) / Math.PI).toFixed(2) + "deg";
    ev.style.setProperty("--dx", dx.toFixed(1) + "px");
    ev.style.setProperty("--depth", depth.toFixed(1) + "px");
    ev.style.setProperty("--rise", rise.toFixed(1) + "px");
    ev.style.setProperty("--slen", Math.hypot(dx, depth, rise).toFixed(1) + "px");
    ev.style.setProperty("--sang", deg(Math.atan2(rise, Math.hypot(dx, depth))));
    ev.style.setProperty("--sphi", deg(Math.atan2(-dx, depth)));
  }

  // Zoomed in, the semester's cards fan out evenly across it in two rows, alternating
  // in front of the line and behind it, oldest first; each stalk leans back to its dot.
  function spread(i) {
    const W = tl.offsetWidth;
    const span = (W * FZ) / n; // the semester's width on screen, zoomed
    const left = (i / n) * W * FZ;
    const list = events
      .filter((ev) => Number(ev.dataset.term) === i)
      .map((ev) => ({ ev, x: parseFloat(ev.dataset.x) * W * FZ }))
      .sort((a, b) => a.x - b.x);
    const rows = [list.filter((_, k) => k % 2 === 0), list.filter((_, k) => k % 2 === 1)];
    rows.forEach((row, r) =>
      row.forEach(({ ev, x }, k) => {
        ev.classList.remove("is-flip"); // placed from its left edge here
        const at = left + span * ((k + 0.5) / row.length) - 90; // card centred on its spot
        const lift = r === 0 ? [60, 80] : [-110, 280]; // front row low, back row high
        // Stored in slab units; the zoom shows them 1.25 times larger.
        stand(ev, lift[0] / 1.25, lift[1] / 1.25, (at - x) / 1.25);
      }),
    );
  }

  function dropModel() {
    cancelAnimationFrame(raf);
    setZoom(-1);
    faces.forEach((f) => f.remove());
    faces = [];
    section.classList.remove("has-model");
    tl.classList.remove("is-model");
    stage.removeAttribute("tabindex");
    ["transform", "opacity", "--tilt", "--spin", "--zk", "--cs"].forEach((p) => tl.style.removeProperty(p));
    zooms.forEach((b) => (b.disabled = true));
    if (ctrl) ctrl.hidden = true;
  }

  function setZoom(i) {
    zoom = i;
    events.forEach((ev) => {
      if (ev.dataset.depth) stand(ev, Number(ev.dataset.depth), Number(ev.dataset.rise));
      ev.classList.toggle("is-flip", ev.dataset.flip === "1");
    });
    if (i >= 0) spread(i);
    tl.classList.toggle("is-zoomed", i >= 0);
    section.classList.toggle("is-zoomed", i >= 0);
    terms.forEach((t, k) => t.classList.toggle("is-open", k === i));
    zooms.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    events.forEach((ev) => ev.classList.toggle("in-term", Number(ev.dataset.term) === i));
    if (back) back.hidden = i < 0;
    if (i >= 0) {
      Object.assign(tgt, { yaw: 0, pitch: 46, zoom: FZ, px: 0, py: 110, zk: 1.25 / FZ, cs: 1.35 / FZ });
      tgt.fx = ((i + 0.5) / n - 0.5) * tl.offsetWidth;
    } else {
      Object.assign(tgt, HOME);
    }
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const r = section.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    if (!seen && r.top < window.innerHeight * 0.6) seen = true; // rises in the first time it shows
    const goal = seen ? tgt : { ...tgt, pitch: 80, py: 200, op: 0 };
    for (const key in goal) cur[key] += (goal[key] - cur[key]) * (key === "op" ? 0.06 : 0.14);
    const bob = Math.sin(t / 1700) * 5; // a slow float, like something hanging in the air
    tl.style.transform =
      `translate3d(${cur.px.toFixed(1)}px, ${(cur.py + bob).toFixed(1)}px, 0) scale(${cur.zoom.toFixed(4)}) ` +
      `rotateX(${cur.pitch.toFixed(2)}deg) rotateZ(${cur.yaw.toFixed(2)}deg) translateX(${(-cur.fx).toFixed(1)}px)`;
    tl.style.setProperty("--tilt", cur.pitch.toFixed(2) + "deg");
    tl.style.setProperty("--spin", cur.yaw.toFixed(2) + "deg");
    tl.style.setProperty("--zk", cur.zk.toFixed(4));
    tl.style.setProperty("--cs", cur.cs.toFixed(4));
    tl.style.opacity = cur.op.toFixed(3);
  }

  // ------------------------------------------------------------- the mouse
  // Drag turns the model, right-drag or Shift-drag moves it, Ctrl + scroll (or a
  // trackpad pinch) zooms. A plain scroll still scrolls the page. Two fingers pinch.
  const pointers = new Map();
  let drag = null;
  let moved = false;
  let pinch = 0;
  let nudgeTimer = 0;

  const zoomBy = (k) => {
    tgt.zoom = clamp(tgt.zoom * k, 0.45, 7);
  };

  stage.addEventListener("pointerdown", (e) => {
    if (!model) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
      drag = null;
      return;
    }
    drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey, id: e.pointerId };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!model || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoomBy(d / pinch);
      pinch = d;
      moved = true;
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!moved && Math.abs(dx) + Math.abs(dy) > 4) {
      moved = true;
      stage.setPointerCapture(e.pointerId);
      section.classList.add("is-dragging");
    }
    if (!moved) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.pan) {
      tgt.px += dx;
      tgt.py += dy;
      cur.px = tgt.px; // follow the hand without lag while moving
      cur.py = tgt.py;
    } else {
      tgt.yaw -= dx * 0.3; // the near edge follows the hand
      tgt.pitch = clamp(tgt.pitch - dy * 0.25, 4, 88);
    }
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (!pointers.size) {
      drag = null;
      section.classList.remove("is-dragging");
    }
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  stage.addEventListener("contextmenu", (e) => model && e.preventDefault());
  // A drag that ends over a semester is not a click on it.
  stage.addEventListener(
    "click",
    (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    },
    true,
  );
  stage.addEventListener(
    "wheel",
    (e) => {
      if (!model) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoomBy(Math.exp(-e.deltaY * 0.0025));
      } else if (nudge && Math.abs(e.deltaY) > 2) {
        nudge.classList.add("is-on");
        clearTimeout(nudgeTimer);
        nudgeTimer = setTimeout(() => nudge.classList.remove("is-on"), 1400);
      }
    },
    { passive: false },
  );
  stage.addEventListener("keydown", (e) => {
    if (!model || e.target !== stage) return;
    const keys = {
      ArrowLeft: () => (tgt.yaw += 10),
      ArrowRight: () => (tgt.yaw -= 10),
      ArrowUp: () => (tgt.pitch = clamp(tgt.pitch - 6, 4, 88)),
      ArrowDown: () => (tgt.pitch = clamp(tgt.pitch + 6, 4, 88)),
      "+": () => zoomBy(1.25),
      "=": () => zoomBy(1.25),
      "-": () => zoomBy(0.8),
      0: () => setZoom(-1),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  });
  if (ctrl) {
    ctrl.querySelector("[data-act=in]").addEventListener("click", () => zoomBy(1.3));
    ctrl.querySelector("[data-act=out]").addEventListener("click", () => zoomBy(1 / 1.3));
    ctrl.querySelector("[data-act=reset]").addEventListener("click", () => setZoom(-1));
  }

  zooms.forEach((b, i) =>
    b.addEventListener("click", () => {
      if (!model) return;
      setZoom(zoom === i ? -1 : i);
    }),
  );
  if (back) back.addEventListener("click", () => setZoom(-1));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && zoom >= 0) setZoom(-1);
  });

  // ------------------------------------------------------------------- place
  function place() {
    clear();
    if (wide.matches) {
      model = true;
      buildModel();
      return;
    }
    if (model) dropModel();
    model = false;
    zooms.forEach((b) => (b.disabled = true));
    if (portrait.matches) down();
    else across();
  }

  place();
  let wait = 0;
  window.addEventListener("resize", () => {
    clearTimeout(wait);
    wait = setTimeout(place, 100);
  });
  portrait.addEventListener("change", place);
  wide.addEventListener("change", place);
})();
