/*
 * ASI timeline layout. Each event carries its place on the line (0 to 1) in data-x;
 * the semesters share the line equally.
 *
 * Model (wide landscape screens, motion allowed): the timeline is a constellation, every
 * event a glowing star joined in date order by one unbroken line, each semester its own
 * cluster. Hovering a star shows its poster, clicking it opens its photos; clicking near a
 * cluster zooms in on that semester. Drag turns it, right-drag or Shift-drag moves it,
 * Ctrl + scroll or a pinch zooms; the page scroll never moves it.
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
  // The timeline as a constellation. Every event is a glowing star, placed along a winding
  // path in 3D with a little scatter, and one unbroken line joins the stars in date order.
  // Each semester's stars sit in their own cluster. Hovering a star shows its poster;
  // clicking it opens its photos. Hovering a cluster lights it; clicking empty sky by it
  // flies in, and the semester's posters fan out above their stars. Drawn on a canvas
  // from a small hand-rolled camera; the posters are page elements placed over it.
  let model = false;
  let zoom = -1; // focused semester, -1 for none
  let hover = -1;
  let star = null; // the star under the pointer
  let starsOnly = false; // posters hidden until their semester is hovered
  let starTimer = 0;
  let raf = 0;
  let seen = false;
  const stage = section.querySelector(".tl-scroll");
  const ctrl = document.getElementById("stage-ctrl");
  const starsBox = document.getElementById("stage-stars");
  const canvas = document.createElement("canvas");
  canvas.className = "tl__canvas";
  canvas.setAttribute("aria-hidden", "true");
  const g = canvas.getContext("2d");
  const rad = (d) => (d * Math.PI) / 180;
  const P = 1500; // camera distance, for perspective
  // Posters grow and shrink with the stage, as the constellation does, so their size
  // against it holds at any window width or browser zoom. 1440 wide is the reference.
  const fitOf = (w) => Math.min(1.8, Math.max(0.6, w / 1440));
  const GROW = 2.4; // a hovered poster grows this many times over
  const FILL = 0.84; // but never past this share of the screen's height
  const FZ = n * 0.82; // zoom that fills the screen with one semester
  const HOME = { yaw: -3, pitch: 60, zoom: 0.95, mz: 1, px: 0, py: 120, fx: 0, fy: 0, fz: 0, zk: 1, cs: 0.56, op: 1 };
  const tgt = { ...HOME };
  const cur = { ...HOME, pitch: 80, py: 200, op: 0 };
  let L = 1000; // length of the path, set from the stage width
  let cards = [];
  let chain = []; // the stars in date order
  let V = null; // this frame's camera
  let bob = 0;
  let hits = []; // projected points of the line and stars, for the pointer
  let labels = []; // where each semester's name was drawn, for the pointer

  // The path the stars follow: two slow waves across and two up and down.
  function curve(s) {
    const t = s * Math.PI * 2;
    return {
      x: (s - 0.5) * L,
      y: L * (0.075 * Math.sin(t * 1.1 + 0.6) + 0.03 * Math.sin(t * 2.6 + 2.1)),
      z: L * (0.028 * Math.sin(t * 1.8 + 1.3) + 0.012 * Math.sin(t * 4.1 + 0.4)),
    };
  }

  // A star: on the path, pushed off it a little so the shape reads as a constellation.
  function starAt(c) {
    const b = curve(c.s);
    return { x: b.x, y: b.y + L * 0.06 * c.jy, z: b.z + L * 0.04 * c.jz };
  }

  function project(p) {
    const x = p.x - cur.fx;
    const y = p.y - cur.fy;
    const z = p.z - cur.fz;
    const x1 = x * V.cy - y * V.sy;
    const y1 = x * V.sy + y * V.cy;
    const d = (y1 * V.cp + z * V.sp) * cur.zoom; // toward the viewer
    const k = (cur.zoom * P) / Math.max(120, P - d);
    return { x: V.W / 2 + cur.px + x1 * k, y: V.mid + cur.py + bob + (y1 * V.sp - z * V.cp) * k, k, d };
  }

  // An event's place on the path, drawn in toward the middle of its own semester, so the
  // semesters stand apart as clusters.
  function gather(x) {
    const i = Math.min(n - 1, Math.floor(x * n));
    const within = x * n - i;
    return (i + 0.5 + (within - 0.5) * 0.84) / n;
  }

  // Star colour by kind: Titan Cups gold, Titan XP blue, everything else violet.
  function tint(title) {
    if (/^Titan Cup/.test(title)) return [255, 206, 122];
    if (/^Titan XP/.test(title)) return [128, 214, 255];
    return [214, 162, 255];
  }

  function buildModel() {
    section.classList.add("has-model");
    tl.classList.add("is-model");
    stage.tabIndex = 0;
    tl.prepend(canvas);
    zooms.forEach((b) => (b.disabled = false));
    if (ctrl) ctrl.hidden = false;
    if (starsBox) starsBox.hidden = false;
    across(); // which side of the line each poster sits on, and how far out
    cards = events.map((ev, i) => {
      const lane = parseInt(ev.style.getPropertyValue("--lane") || "0", 10) || 0;
      const behind = ev.classList.contains("is-up");
      const home = {
        dx: (((i * 37) % 11) - 5) * 3, // a little scatter so nothing lines up
        depth: behind ? -(60 + lane * 85) : 50 + lane * 70,
        rise: 70 + lane * 55 + ((i * 53) % 4) * 18,
      };
      return {
        ev,
        card: ev.querySelector(".tl__card"),
        s: gather(parseFloat(ev.dataset.x)),
        term: Number(ev.dataset.term),
        color: tint(ev.querySelector(".tl__title").textContent),
        jy: Math.sin(i * 2.39 + 0.7),
        jz: Math.cos(i * 1.93 + 0.2),
        base: { ...home }, // the spot before overlaps are worked out
        home,
        goal: { ...home },
        now: { ...home },
        phase: i * 1.7,
        vis: 0, // how much of the poster shows, eased
        hot: false, // pointer or focus on it
        big: 0, // how far it has grown, eased
        off: { x: 0, y: 0 },
        want: { x: 0, y: 0 },
        size: null,
        at: null,
        dot: null,
      };
    });
    chain = [...cards].sort((a, b) => a.s - b.s);
    // A hovered or focused poster grows.
    cards.forEach((c) => {
      const on = () => (c.hot = true);
      const focusOn = () => {
        if (c.card.matches(":focus-visible")) c.hot = true;
      };
      const off = () => (c.hot = false);
      c.card.onpointerenter = on; // assigned, not added, so a rebuild replaces them
      c.card.onpointerleave = off;
      c.card.onfocus = focusOn;
      c.card.onblur = off;
    });
    setZoom(zoom);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function dropModel() {
    cancelAnimationFrame(raf);
    setZoom(-1);
    canvas.remove();
    cards.forEach((c) => ["transform", "z-index", "opacity", "pointer-events"].forEach((p) => c.card.style.removeProperty(p)));
    terms.forEach((t) => {
      const h = t.querySelector(".tl__term-h");
      h.style.removeProperty("transform");
      t.classList.remove("is-hover", "is-open");
    });
    cards = [];
    chain = [];
    section.classList.remove("has-model");
    tl.classList.remove("is-model");
    stage.removeAttribute("tabindex");
    zooms.forEach((b) => (b.disabled = true));
    if (ctrl) ctrl.hidden = true;
    if (starsBox) starsBox.hidden = true;
  }

  // Zoomed in, the semester's posters fan out above its stars in two rows, oldest first.
  function spread(i) {
    const zk = 1.25 / FZ;
    const a = curve(i / n + 0.02).x;
    const b = curve((i + 1) / n - 0.02).x;
    const list = cards.filter((c) => c.term === i).sort((p, q) => p.s - q.s);
    const rows = [list.filter((_, k) => k % 2 === 0), list.filter((_, k) => k % 2 === 1)];
    rows.forEach((row, r) =>
      row.forEach((c, k) => {
        const x = a + (b - a) * ((k + 0.5) / row.length);
        c.goal = { dx: (x - starAt(c).x) / zk, depth: r === 0 ? -20 : -150, rise: r === 0 ? 80 : 280 };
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

  // A star stays picked a moment after the pointer leaves it, so the pointer can reach its poster.
  function setStar(c) {
    clearTimeout(starTimer);
    if (c) star = c;
    else starTimer = setTimeout(() => (star = null), 260);
  }

  // The constellation: one line through every star in date order (brighter inside a lit
  // semester), then the stars, each a soft glow with a four-point flare.
  // Big faint semester names floating behind each cluster's stretch of the line.
  function drawLabels() {
    g.save();
    g.textAlign = "center";
    g.textBaseline = "middle";
    // Below the line, in the empty sky; each label no wider than its own semester's stretch.
    const at = (i) => {
      const m = curve((i + 0.5) / n);
      return project({ x: m.x, y: m.y + L * 0.05, z: m.z - L * 0.075 });
    };
    const pts = terms.map((_, i) => at(i));
    const W = V.W;
    terms.forEach((term, i) => {
      const p = pts[i];
      const gap = Math.min(
        i > 0 ? Math.abs(p.x - pts[i - 1].x) : Infinity,
        i < n - 1 ? Math.abs(pts[i + 1].x - p.x) : Infinity,
      );
      const lit = i === hover || i === zoom;
      let a = lit ? 0.3 : 0.13;
      if (zoom >= 0) a = zoom === i ? 0.16 : 0.04;
      const text = term.textContent.trim().toUpperCase();
      let size = Math.min(56, Math.max(12, 26 * p.k));
      const setFont = () => {
        g.font = `700 ${size.toFixed(1)}px "Archivo", sans-serif`; // Epic Pro demo has no numbers
        if ("letterSpacing" in g) g.letterSpacing = (size * 0.26).toFixed(1) + "px";
      };
      setFont();
      const room = Math.min(gap * 0.9, 2 * Math.min(p.x, W - p.x) - 24); // clear of the neighbours and the screen edge
      const w = g.measureText(text).width;
      if (zoom < 0 && room > 0 && w > room) {
        size = Math.max(10, (size * room) / w);
        setFont();
      }
      g.globalAlpha = cur.op * a;
      g.fillStyle = "#c9d0ff";
      g.shadowColor = "rgba(160, 170, 255, 0.8)";
      g.shadowBlur = lit ? 24 : 10;
      g.fillText(text, p.x, p.y);
      const tw = g.measureText(text).width;
      labels[i] = { x0: p.x - tw / 2 - 10, x1: p.x + tw / 2 + 10, y0: p.y - size * 0.8, y1: p.y + size * 0.8 };
    });
    g.restore();
  }

  // Each semester's area on screen: the box round its stars, padded, for an easy click.
  let areas = [];
  function measureAreas() {
    areas = terms.map((_, i) => {
      const pts = cards.filter((c) => c.term === i && c.dot).map((c) => c.dot);
      if (!pts.length) return null;
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      cards
        .filter((c) => c.term === i && c.vis > 0.3 && c.w)
        .forEach((c) => {
          xs.push(c.at.x + c.off.x - c.w / 2, c.at.x + c.off.x + c.w / 2);
          ys.push(c.at.y + c.off.y - c.h * 1.4, c.at.y + c.off.y);
        });
      return { i, x0: Math.min(...xs) - 46, x1: Math.max(...xs) + 46, y0: Math.min(...ys) - 70, y1: Math.max(...ys) + 46 };
    });
  }

  function drawSky(t) {
    hits = [];
    const zs = Math.min(2.4, Math.sqrt(cur.zoom));
    g.lineCap = "round";
    for (let k = 0; k < chain.length - 1; k++) {
      const a = chain[k];
      const b = chain[k + 1];
      const same = a.term === b.term;
      const lit = same && (a.term === hover || a.term === zoom);
      let alpha = lit ? 0.85 : same ? 0.4 : 0.26;
      if (zoom >= 0 && !(same && a.term === zoom)) alpha *= 0.3;
      g.globalAlpha = cur.op * alpha;
      g.strokeStyle = lit ? "#e6e9ff" : "#aab4ff";
      g.lineWidth = (lit ? 1.6 : 1) * zs;
      g.shadowColor = "rgba(170, 180, 255, 0.9)";
      g.shadowBlur = lit ? 14 : 0;
      g.beginPath();
      g.moveTo(a.dot.x, a.dot.y);
      g.lineTo(b.dot.x, b.dot.y);
      g.stroke();
      if (same) {
        for (let j = 0; j <= 10; j++) {
          hits.push({ x: a.dot.x + ((b.dot.x - a.dot.x) * j) / 10, y: a.dot.y + ((b.dot.y - a.dot.y) * j) / 10, w: 8, i: a.term });
        }
      }
    }
    g.shadowBlur = 0;
    g.globalCompositeOperation = "lighter";
    for (const c of cards) {
      const p = c.dot;
      const lit = c.term === hover || c.term === zoom;
      const tw = 0.82 + 0.18 * Math.sin(t / 650 + c.phase * 3);
      let r = (c === star ? 8 : lit ? 6.2 : 4.6) * Math.sqrt(p.k) * tw;
      if (zoom >= 0 && c.term !== zoom) r *= 0.7;
      const fade = zoom >= 0 && c.term !== zoom ? 0.35 : 1;
      const [cr, cg, cb] = c.color;
      g.globalAlpha = cur.op * fade;
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 5);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.12, `rgba(${cr},${cg},${cb},0.9)`);
      gr.addColorStop(0.4, `rgba(${cr},${cg},${cb},0.22)`);
      gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(p.x, p.y, r * 5, 0, Math.PI * 2);
      g.fill();
      // Flare.
      g.strokeStyle = `rgba(${cr},${cg},${cb},0.55)`;
      g.lineWidth = Math.max(0.8, r * 0.18);
      const f = r * (c === star ? 5 : 3.6);
      g.beginPath();
      g.moveTo(p.x - f, p.y);
      g.lineTo(p.x + f, p.y);
      g.moveTo(p.x, p.y - f);
      g.lineTo(p.x, p.y + f);
      g.stroke();
      hits.push({ x: p.x, y: p.y, w: r * 2, i: c.term });
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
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
    L = W * 0.86;
    if (settledW !== W) settle(W, H);

    const goal = seen ? tgt : { ...tgt, pitch: 80, py: 200, op: 0 };
    for (const key in goal) cur[key] += (goal[key] - cur[key]) * (key === "op" ? 0.06 : 0.12);
    bob = Math.sin(t / 1700) * 5; // a slow float
    V = { W, H, mid: Math.min(H, window.innerHeight) / 2, fit: fitOf(W), cy: Math.cos(rad(cur.yaw)), sy: Math.sin(rad(cur.yaw)), cp: Math.cos(rad(cur.pitch)), sp: Math.sin(rad(cur.pitch)) };

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    // Stars and posters: ease each poster toward its spot, then show it if wanted.
    const zk = cur.zk;
    for (const c of cards) {
      for (const key of ["dx", "depth", "rise"]) c.now[key] += (c.goal[key] - c.now[key]) * 0.12;
      const base = starAt(c);
      const sway = Math.sin(t / 1300 + c.phase) * 4;
      c.dot = project(base);
      c.at = project({ x: base.x + c.now.dx * zk, y: base.y + c.now.depth * zk, z: base.z + (c.now.rise + sway) * zk });
      // Constellation-only: just the hovered star's own poster shows; a hovered semester shows none.
      const show = zoom >= 0 ? c.term === zoom : starsOnly ? c === star : true;
      c.card.classList.toggle("is-told", starsOnly && zoom < 0 && c === star); // its text shows with it
      c.vis += ((show ? 1 : 0) - c.vis) * 0.18;
    }
    separate();
    measureAreas();
    drawLabels();
    drawSky(t);

    // Thin stalks from a star to its poster, while the poster shows.
    g.lineWidth = 1;
    g.strokeStyle = "#c9d0ff";
    for (const c of cards) {
      if (c.vis < 0.02) continue;
      g.globalAlpha = cur.op * c.vis * 0.5;
      g.beginPath();
      g.moveTo(c.dot.x, c.dot.y);
      g.lineTo(c.at.x + c.off.x, c.at.y + c.off.y);
      g.stroke();
    }
    g.globalAlpha = 1;

    // The posters, placed over the canvas: bottom centre on the stalk's end, leaning partway with the model.
    for (const c of cards) {
      c.big += ((c.hot && c.vis > 0.5 ? 1 : 0) - c.big) * 0.18;
      const s = cur.cs * V.fit * (c.at.k / cur.zoom) * Math.sqrt(cur.zoom / cur.mz) * (0.85 + 0.15 * c.vis) * (c.gf || 1);
      const sway = Math.sin(t / 1900 + c.phase) * 3;
      // The model's turn eases off toward a limit rather than stopping at it, and each poster
      // keeps its own lean on top, so they never all freeze at one angle.
      const own = Math.sin(c.phase * 2.3) * 5;
      const ry = 28 * Math.tanh((-cur.yaw * 0.35) / 28) - ((c.at.x - V.W / 2) / V.W) * 22 + sway + own;
      const rx = 22 * Math.tanh(((cur.pitch - 60) * 0.35) / 22) + Math.cos(t / 2300 + c.phase) * 2 + Math.cos(c.phase * 1.7) * 3;
      c.card.style.transform =
        `translate(${(c.at.x + c.off.x).toFixed(1)}px, ${(c.at.y + c.off.y).toFixed(1)}px) scale(${s.toFixed(3)}) ` +
        `perspective(900px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) translate(-50%, -100%)`;
      c.card.style.zIndex = String(Math.round(2000 + c.at.d + (c === star ? 5000 : 0)));
      c.card.style.opacity = (cur.op * c.vis).toFixed(3);
      c.card.style.pointerEvents = c.vis > 0.5 ? "auto" : "none";
    }
    // While a poster is enlarged, the heading steps aside.
    section.classList.toggle("is-peek", cards.some((c) => c.big > 0.25));
    // Semester buttons stay out of sight (they only show for the keyboard), kept by their cluster.
    terms.forEach((term, i) => {
      const m = curve((i + 0.5) / n);
      const p = project({ x: m.x, y: m.y + L * 0.07, z: m.z - 6 });
      const h = term.querySelector(".tl__term-h");
      h.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 0) scale(${Math.min(1.6, Math.sqrt(p.k)).toFixed(3)})`;
    });
  }

  // Keeps every showing poster on screen and below the heading, eased; the stalk follows.
  // Overlaps are worked out once, for the opening view, and kept as part of each poster's
  // place in the model. After that the posters move with the camera and never push each other.
  let settledW = 0;
  function settle(W, H) {
    if (cards.some((c) => !c.card.offsetWidth)) return; // not laid out yet; try next frame
    settledW = W;
    const keep = { ...cur };
    const keepV = V;
    const keepBob = bob;
    Object.assign(cur, HOME);
    bob = 0;
    V = { W, H, mid: Math.min(H, window.innerHeight) / 2, fit: fitOf(W), cy: Math.cos(rad(HOME.yaw)), sy: Math.sin(rad(HOME.yaw)), cp: Math.cos(rad(HOME.pitch)), sp: Math.sin(rad(HOME.pitch)) };
    const zk = HOME.zk;
    const list = cards.map((c) => {
      c.home = { ...c.base };
      if (!c.size) c.size = { w: c.card.offsetWidth, h: c.card.offsetHeight };
      const b = starAt(c);
      const p = project({ x: b.x + c.home.dx * zk, y: b.y + c.home.depth * zk, z: b.z + c.home.rise * zk });
      const k = HOME.cs * V.fit * (p.k / HOME.zoom) * Math.sqrt(HOME.zoom / HOME.mz);
      return { c, x: p.x, y: p.y, w: c.size.w * k, h: c.size.h * k, k: p.k, ox: 0, oy: 0 };
    });
    for (let pass = 0; pass < 120; pass++) {
      let moved = false;
      for (let a = 0; a < list.length; a++) {
        for (let b = a + 1; b < list.length; b++) {
          const A = list[a];
          const B = list[b];
          const dx = B.x + B.ox - (A.x + A.ox);
          const dy = B.y + B.oy - B.h / 2 - (A.y + A.oy - A.h / 2);
          const ox = (A.w + B.w) / 2 + 12 - Math.abs(dx);
          const oy = (A.h + B.h) / 2 + 12 - Math.abs(dy);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          if (ox < oy * 1.4) {
            const side = dx > 0 || (dx === 0 && B.c.s > A.c.s) ? 1 : -1;
            A.ox -= (ox / 2) * side;
            B.ox += (ox / 2) * side;
          } else {
            const side = dy > 0 ? 1 : -1;
            A.oy -= (oy / 2) * side;
            B.oy += (oy / 2) * side;
          }
        }
      }
      // Inside the screen too, so the edge never pushes one back onto another.
      for (const o of list) {
        const x = o.x + o.ox;
        const y = o.y + o.oy;
        if (x - o.w / 2 < 16) o.ox += 16 - (x - o.w / 2);
        if (x + o.w / 2 > W - 16) o.ox -= x + o.w / 2 - (W - 16);
        if (y - o.h < 200) o.oy += 200 - (y - o.h);
        if (y > H - 16) o.oy -= y - (H - 16);
      }
      if (!moved) break;
    }
    // Screen shifts back into the model: sideways is x, up and down is the poster's rise.
    list.forEach((o) => {
      o.c.home.dx += o.ox / (o.k * zk * V.cy);
      o.c.home.rise -= o.oy / (o.k * zk * V.cp);
      if (zoom < 0) o.c.goal = { ...o.c.home };
    });
    Object.assign(cur, keep);
    V = keepV;
    bob = keepBob;
  }

  function separate() {
    const live = cards.filter((c) => c.vis > 0.05);
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const top = zoom < 0 ? 200 : 90;
    for (const c of live) {
      if (!c.size) c.size = { w: c.card.offsetWidth, h: c.card.offsetHeight };
      const k = cur.cs * V.fit * (c.at.k / cur.zoom) * Math.sqrt(cur.zoom / cur.mz);
      c.w = c.size.w * k;
      c.h = c.size.h * k;
      c.want.x *= 0.97;
      c.want.y *= 0.97;
    }
    // Constellation-only: only the hovered star's own poster shows, so there is nothing to fan apart.
    if (starsOnly && zoom < 0) {
      const told = live.filter((c) => c === star && c.w).sort((p, q) => p.s - q.s);
      for (let pass = 0; pass < 3; pass++) {
        for (let a = 0; a < told.length; a++) {
          for (let b = a + 1; b < told.length; b++) {
            const A = told[a];
            const B = told[b];
            const dx = B.at.x + B.want.x - (A.at.x + A.want.x);
            const need = (A.w + B.w) / 2 + 18;
            if (Math.abs(dx) >= need) continue;
            const side = dx > 0 || (dx === 0 && b > a) ? 1 : -1;
            const push = ((need - Math.abs(dx)) / 2) * 0.5;
            A.want.x -= push * side;
            B.want.x += push * side;
          }
        }
      }
    }
    for (const c of live) {
      const x = c.at.x + c.want.x;
      const y = c.at.y + c.want.y;
      // Hovered, it grows, and stays on screen.
      const e = c.big * c.big * (3 - 2 * c.big);
      const fill = Math.min(GROW, (FILL * H) / c.h, (0.9 * W) / c.w);
      c.gf = 1 + (Math.max(1, fill) - 1) * e;
      const w = c.w * c.gf;
      const h = c.h * c.gf;
      const roof = top + (84 - top) * e;
      if (x - w / 2 < 16) c.want.x += 16 - (x - w / 2);
      if (x + w / 2 > W - 16) c.want.x -= x + w / 2 - (W - 16);
      if (y - h < roof) c.want.y += roof - (y - h);
      if (y > H - 16) c.want.y -= y - (H - 16);
    }
    for (const c of cards) {
      if (c.vis <= 0.05) c.gf = 1;
      c.off.x += (c.want.x - c.off.x) * 0.15;
      c.off.y += (c.want.y - c.off.y) * 0.15;
    }
  }

  // The star under the pointer, if any.
  function starTest(e) {
    const b = stage.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    let best = null;
    let dist = 18;
    for (const c of cards) {
      if (!c.dot || (zoom >= 0 && c.term !== zoom)) continue;
      const d = Math.hypot(c.dot.x - x, c.dot.y - y);
      if (d < dist) {
        dist = d;
        best = c;
      }
    }
    return best;
  }

  // Which semester is under the pointer: the nearest drawn point of its line or stars.
  function hitTest(e) {
    const b = stage.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    const inside = areas.filter((a) => a && x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1);
    if (inside.length) {
      // Overlapping areas: the one whose centre is nearest.
      inside.sort((p, q) => Math.hypot((p.x0 + p.x1) / 2 - x, (p.y0 + p.y1) / 2 - y) - Math.hypot((q.x0 + q.x1) / 2 - x, (q.y0 + q.y1) / 2 - y));
      return inside[0].i;
    }
    let best = -1;
    let dist = Infinity;
    for (const h of hits) {
      const d = Math.hypot(h.x - x, h.y - y) - h.w;
      if (d < dist) {
        dist = d;
        best = h.i;
      }
    }
    return dist < 34 ? best : -1;
  }

  // The semester whose name is under the pointer, if any.
  function labelTest(e) {
    const b = stage.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    return labels.findIndex((r) => r && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
  }

  // ------------------------------------------------------------- the mouse
  // Drag turns the model, right-drag or Shift-drag moves it, Ctrl + scroll (or a
  // trackpad pinch) zooms. A plain scroll still scrolls the page. Two fingers pinch.
  const pointers = new Map();
  let drag = null;
  let moved = false;
  let pinch = 0;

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
      if (e.target.closest(".tl__card")) {
        setStar(star); // on a showing poster: keep it
        return;
      }
      const s = starTest(e);
      setStar(s);
      const named = labelTest(e);
      setHover(e.target.closest(".tl__zoom") ? zooms.indexOf(e.target.closest(".tl__zoom")) : named >= 0 ? named : s ? s.term : hitTest(e));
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
  stage.addEventListener("pointerleave", () => {
    if (drag) return;
    setHover(-1);
    setStar(null);
  });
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
      if (!model || e.target.closest(".tl__zoom, .tl__card")) return; // a poster opens its photos
      const named = labelTest(e);
      if (named >= 0) {
        setZoom(zoom === named ? -1 : named); // a semester's name opens it
        return;
      }
      const s = starTest(e);
      if (s) {
        s.card.click(); // a star opens its photos too
        return;
      }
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
    const starsBtn = starsBox && starsBox.querySelector("[data-act=stars]");
    if (starsBtn)
      starsBtn.addEventListener("click", () => {
        starsOnly = !starsOnly;
        starsBtn.setAttribute("aria-pressed", String(starsOnly));
        section.classList.toggle("is-stars", starsOnly);
      });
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
