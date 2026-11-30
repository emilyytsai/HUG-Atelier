/*
 * ASI timeline layout. Each event carries its place on the line (0 to 1) in data-x;
 * the semesters share the line equally.
 *
 * Model (wide landscape screens, motion allowed): the timeline floats as one tube that
 * winds gently in 3D, a piece per semester, with each event's photo and text floating
 * on a stalk above its date. The visitor drives it: drag turns it, right-drag or
 * Shift-drag moves it, Ctrl + scroll or a pinch zooms; the page scroll never moves it.
 * A semester glows under the pointer and a click zooms in on it; "All semesters", the
 * reset button or Esc goes back.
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
  // The timeline is one tube that winds gently in 3D, cut into a piece per semester.
  // The tube, the stalks and the dots are drawn on a canvas from a small hand-rolled
  // camera; each event's photo and text float as ordinary page elements placed over it,
  // so the text stays sharp. A semester glows when the pointer is on it, and a click
  // flies the camera in. Every camera value eases toward its target, so it glides.
  let model = false;
  let zoom = -1; // focused semester, -1 for none
  let hover = -1;
  let raf = 0;
  let seen = false;
  const stage = section.querySelector(".tl-scroll");
  const ctrl = document.getElementById("stage-ctrl");
  const nudge = document.getElementById("stage-nudge");
  const canvas = document.createElement("canvas");
  canvas.className = "tl__canvas";
  canvas.setAttribute("aria-hidden", "true");
  const g = canvas.getContext("2d");
  const rad = (d) => (d * Math.PI) / 180;
  const P = 1500; // camera distance, for perspective
  const R = 0; // the dots sit on the line itself
  const CUT = 0.012; // gap between semesters, along the line
  const FZ = n * 0.82; // zoom that fills the screen with one semester
  const HOME = { yaw: -3, pitch: 66, zoom: 0.92, mz: 1, px: 0, py: 210, fx: 0, fy: 0, fz: 0, zk: 1, cs: 0.66, op: 1 };
  const tgt = { ...HOME };
  const cur = { ...HOME, pitch: 80, py: 200, op: 0 };
  let L = 1000; // length of the line, set from the stage width
  let cards = [];
  let V = null; // this frame's camera
  let bob = 0;
  let hits = []; // projected tube points, for the pointer

  // The line: two slow waves across the floor and two up and down, so it never runs straight.
  function curve(s) {
    const t = s * Math.PI * 2;
    return {
      x: (s - 0.5) * L,
      y: L * (0.075 * Math.sin(t * 1.1 + 0.6) + 0.03 * Math.sin(t * 2.6 + 2.1)),
      z: L * (0.028 * Math.sin(t * 1.8 + 1.3) + 0.012 * Math.sin(t * 4.1 + 0.4)),
    };
  }

  function project(p) {
    const x = p.x - cur.fx;
    const y = p.y - cur.fy;
    const z = p.z - cur.fz;
    const x1 = x * V.cy - y * V.sy;
    const y1 = x * V.sy + y * V.cy;
    const d = (y1 * V.cp + z * V.sp) * cur.zoom; // toward the viewer
    const k = (cur.zoom * P) / Math.max(120, P - d);
    return { x: V.W / 2 + cur.px + x1 * k, y: V.H / 2 + cur.py + bob + (y1 * V.sp - z * V.cp) * k, k, d };
  }

  function buildModel() {
    section.classList.add("has-model");
    tl.classList.add("is-model");
    stage.tabIndex = 0;
    tl.prepend(canvas);
    zooms.forEach((b) => (b.disabled = false));
    if (ctrl) ctrl.hidden = false;
    across(); // which side of the line each event sits on, and how far out
    cards = events.map((ev, i) => {
      const lane = parseInt(ev.style.getPropertyValue("--lane") || "0", 10) || 0;
      const behind = ev.classList.contains("is-up");
      const home = {
        dx: ((i * 37) % 9) - 4, // a little scatter so nothing lines up
        depth: behind ? -(50 + lane * 70) : 40 + lane * 55,
        rise: 60 + lane * 42 + ((i * 53) % 4) * 14,
      };
      return {
        ev,
        card: ev.querySelector(".tl__card"),
        s: parseFloat(ev.dataset.x),
        term: Number(ev.dataset.term),
        home,
        goal: { ...home },
        now: { ...home },
        phase: i * 1.7,
        off: { x: 0, y: 0 }, // nudge on screen, eased, so photos never sit on each other
        want: { x: 0, y: 0 },
        size: null,
        at: null,
        dot: null,
      };
    });
    setZoom(zoom);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function dropModel() {
    cancelAnimationFrame(raf);
    setZoom(-1);
    canvas.remove();
    cards.forEach((c) => ["transform", "z-index", "opacity"].forEach((p) => c.card.style.removeProperty(p)));
    terms.forEach((t) => {
      const h = t.querySelector(".tl__term-h");
      h.style.removeProperty("transform");
      t.classList.remove("is-hover", "is-open");
    });
    cards = [];
    section.classList.remove("has-model");
    tl.classList.remove("is-model");
    stage.removeAttribute("tabindex");
    zooms.forEach((b) => (b.disabled = true));
    if (ctrl) ctrl.hidden = true;
  }

  // Zoomed in, the semester's events fan out evenly along it in two rows, alternating
  // in front of the line and behind it, oldest first; each stalk leans back to its dot.
  function spread(i) {
    const zk = 1.25 / FZ;
    const a = curve(i / n).x;
    const b = curve((i + 1) / n).x;
    const list = cards.filter((c) => c.term === i).sort((p, q) => p.s - q.s);
    const rows = [list.filter((_, k) => k % 2 === 0), list.filter((_, k) => k % 2 === 1)];
    rows.forEach((row, r) =>
      row.forEach((c, k) => {
        const x = a + (b - a) * ((k + 0.5) / row.length);
        c.goal = {
          dx: (x - curve(c.s).x) / zk,
          depth: r === 0 ? -20 : -150,
          rise: r === 0 ? 70 : 270,
        };
      }),
    );
  }

  function setZoom(i) {
    zoom = i;
    cards.forEach((c) => (c.goal = { ...c.home }));
    if (i >= 0) spread(i);
    section.classList.toggle("is-zoomed", i >= 0);
    terms.forEach((t, k) => t.classList.toggle("is-open", k === i));
    zooms.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    if (back) back.hidden = i < 0;
    if (i >= 0) {
      const m = curve((i + 0.5) / n);
      Object.assign(tgt, { yaw: 0, pitch: 62, zoom: FZ, mz: FZ, px: 0, py: 270, fx: m.x, fy: m.y, fz: m.z, zk: 1.25 / FZ, cs: 1 });
    } else {
      Object.assign(tgt, HOME);
    }
  }

  function setHover(i) {
    if (i === hover) return;
    hover = i;
    terms.forEach((t, k) => t.classList.toggle("is-hover", k === i));
    stage.classList.toggle("is-pointing", i >= 0);
  }

  // The line: one thin stroke per semester, with a gap between semesters. A semester
  // under the pointer (or zoomed into) glows and turns white.
  function drawTube() {
    hits = [];
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let i = 0; i < n; i++) {
      const a = i / n + CUT;
      const b = (i + 1) / n - CUT;
      const N = 48;
      const pts = [];
      for (let j = 0; j <= N; j++) pts.push(project(curve(a + ((b - a) * j) / N)));
      pts.forEach((p) => hits.push({ x: p.x, y: p.y, w: 6, i }));
      const lit = i === hover || i === zoom;
      g.strokeStyle = lit ? "#ffffff" : "rgba(244, 244, 242, 0.55)";
      g.lineWidth = (lit ? 2.6 : 1.8) * Math.min(2.5, Math.sqrt(cur.zoom));
      g.shadowColor = "rgba(214, 226, 240, 0.95)";
      g.shadowBlur = lit ? 18 : 0;
      g.beginPath();
      pts.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
    g.shadowBlur = 0;
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (document.documentElement.classList.contains("reel-open")) return; // held still under the photos
    const box = section.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) return;
    if (!seen && box.top < window.innerHeight * 0.6) seen = true; // rises in the first time it shows

    // Canvas size, in device pixels.
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    L = W * 0.78;

    const goal = seen ? tgt : { ...tgt, pitch: 80, py: 200, op: 0 };
    for (const key in goal) cur[key] += (goal[key] - cur[key]) * (key === "op" ? 0.06 : 0.12);
    bob = Math.sin(t / 1700) * 5; // a slow float, like something hanging in the air
    V = { W, H, cy: Math.cos(rad(cur.yaw)), sy: Math.sin(rad(cur.yaw)), cp: Math.cos(rad(cur.pitch)), sp: Math.sin(rad(cur.pitch)) };

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalAlpha = cur.op;
    drawTube();

    // Events: ease each toward its spot, then a stalk from the dot to the photo.
    const zk = cur.zk;
    const fade = (c) => (zoom >= 0 && c.term !== zoom ? 0.08 : 1);
    for (const c of cards) {
      for (const key of ["dx", "depth", "rise"]) c.now[key] += (c.goal[key] - c.now[key]) * 0.12;
      const base = curve(c.s);
      const sway = Math.sin(t / 1300 + c.phase) * 4; // each one drifts on its own
      c.dot = project(base);
      c.at = project({ x: base.x + c.now.dx * zk, y: base.y + c.now.depth * zk, z: base.z + (c.now.rise + sway) * zk });
    }
    separate();
    g.lineWidth = 1.2;
    for (const c of cards) {
      g.globalAlpha = cur.op * fade(c) * 0.55;
      g.strokeStyle = "#e8ebee";
      g.beginPath();
      g.moveTo(c.dot.x, c.dot.y);
      g.lineTo(c.at.x + c.off.x, c.at.y + c.off.y);
      g.stroke();
    }
    for (const c of cards) {
      const r = Math.max(2.5, 4.5 * Math.sqrt(c.dot.k));
      g.globalAlpha = cur.op * fade(c);
      g.fillStyle = "#f4f4f2";
      g.beginPath();
      g.arc(c.dot.x, c.dot.y - R * 0.6 * c.dot.k, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // The photos and text, placed over the canvas: bottom centre on the stalk's end.
    for (const c of cards) {
      const s = cur.cs * (c.at.k / cur.zoom) * Math.sqrt(cur.zoom / cur.mz);
      c.card.style.transform = `translate(${(c.at.x + c.off.x).toFixed(1)}px, ${(c.at.y + c.off.y).toFixed(1)}px) scale(${s.toFixed(3)}) translate(-50%, -100%)`;
      c.card.style.zIndex = String(Math.round(2000 + c.at.d));
      c.card.style.opacity = (cur.op * fade(c)).toFixed(3);
    }
    // Semester buttons stay out of sight (they only show for the keyboard), kept by their piece of the line.
    terms.forEach((term, i) => {
      const m = curve((i + 0.5) / n);
      const p = project({ x: m.x, y: m.y + L * 0.06, z: m.z - 6 });
      const h = term.querySelector(".tl__term-h");
      h.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 0) scale(${Math.min(1.6, Math.sqrt(p.k)).toFixed(3)})`;
      h.style.opacity = (cur.op * (zoom >= 0 && zoom !== i ? 0.15 : 1)).toFixed(3);
    });
  }

  // Photos that land on each other get pushed apart on screen, a little at a time, so the
  // set spreads out at any angle and zoom. Each nudge eases in and drifts back when there
  // is room again; the stalk follows the photo, so it still points at its date.
  function separate() {
    const GAP = 14;
    const live = cards.filter((c) => zoom < 0 || c.term === zoom);
    for (const c of live) {
      if (!c.size) c.size = { w: c.card.offsetWidth, h: c.card.offsetHeight };
      const k = cur.cs * (c.at.k / cur.zoom) * Math.sqrt(cur.zoom / cur.mz);
      c.w = c.size.w * k;
      c.h = c.size.h * k;
      c.want.x *= 0.97; // drift home when there is room
      c.want.y *= 0.97;
    }
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          const a = live[i];
          const b = live[j];
          const ax = a.at.x + a.want.x;
          const ay = a.at.y + a.want.y - a.h / 2;
          const bx = b.at.x + b.want.x;
          const by = b.at.y + b.want.y - b.h / 2;
          const ox = (a.w + b.w) / 2 + GAP - Math.abs(ax - bx);
          const oy = (a.h + b.h) / 2 + GAP - Math.abs(ay - by);
          if (ox <= 0 || oy <= 0) continue;
          // Push along the shorter way out, half each.
          if (ox < oy) {
            const d = (ox / 2) * (ax < bx ? -1 : 1);
            a.want.x += d;
            b.want.x -= d;
          } else {
            const d = (oy / 2) * (ay < by ? -1 : 1);
            a.want.y += d;
            b.want.y -= d;
          }
        }
      }
      // Keep every photo on screen, and below the heading when not zoomed in.
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const top = zoom < 0 ? 215 : 90;
      for (const c of live) {
        const x = c.at.x + c.want.x;
        const y = c.at.y + c.want.y;
        if (x - c.w / 2 < 16) c.want.x += 16 - (x - c.w / 2);
        if (x + c.w / 2 > W - 16) c.want.x -= x + c.w / 2 - (W - 16);
        if (y - c.h < top) c.want.y += top - (y - c.h);
        if (y > H - 16) c.want.y -= y - (H - 16);
      }
    }
    for (const c of cards) {
      c.off.x += (c.want.x - c.off.x) * 0.15;
      c.off.y += (c.want.y - c.off.y) * 0.15;
    }
  }

  // Which semester is under the pointer: the nearest drawn point of the tube, within reach.
  function hitTest(e) {
    const b = stage.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    let best = -1;
    let dist = Infinity;
    for (const h of hits) {
      const d = Math.hypot(h.x - x, h.y - y) - h.w;
      if (d < dist) {
        dist = d;
        best = h.i;
      }
    }
    return dist < 16 ? best : -1;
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
    tgt.zoom = clamp(tgt.zoom * k, 0.45, 8);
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
    drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!model) return;
    if (!pointers.has(e.pointerId)) {
      setHover(e.target.closest(".tl__zoom") ? zooms.indexOf(e.target.closest(".tl__zoom")) : hitTest(e));
      return;
    }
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
      setHover(-1);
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
      tgt.yaw -= dx * 0.3; // the near side follows the hand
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
  stage.addEventListener("pointerleave", () => !drag && setHover(-1));
  stage.addEventListener("contextmenu", (e) => model && e.preventDefault());
  // A drag that ends somewhere is not a click there; a plain click on a semester opens it.
  stage.addEventListener(
    "click",
    (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
        return;
      }
      if (!model || e.target.closest(".tl__zoom, .tl__card")) return; // a card opens its photos
      const i = hitTest(e);
      if (i >= 0) setZoom(zoom === i ? -1 : i);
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
