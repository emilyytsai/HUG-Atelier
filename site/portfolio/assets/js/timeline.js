/*
 * ASI timeline layout. Each event carries its place on the line (0 to 1) in data-x;
 * the semesters share the line equally.
 *
 * Model (wide landscape screens, motion allowed): the timeline floats as a 3D model in a
 * pinned stage. The line lies on a tilted plane and each event's card stands on a stalk
 * at its date: cards the flat layout puts above the line stand behind it, cards below
 * stand in front, and further lanes get taller stalks. The model rises in as the intro
 * scrolls away, turns slowly with the scroll and drifts on its own. A semester button
 * zooms in on that semester; "All semesters" or Esc zooms back out.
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
  const ease = (p) => 1 - Math.pow(1 - p, 3);
  const mix = (a, b, t) => a + (b - a) * t;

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
  let model = false;
  let zoom = -1;
  let raf = 0;
  let first = true;
  const cur = { tilt: 82, spin: -20, mx: 0, my: 160, ms: 1, zk: 1, cs: 1, op: 0 };

  function buildModel() {
    section.classList.add("has-model");
    tl.classList.add("is-model");
    zooms.forEach((b) => (b.disabled = false));
    across(); // lanes and sides, then lifted off the plane
    events.forEach((ev, i) => {
      const lane = parseInt(ev.style.getPropertyValue("--lane") || "0", 10) || 0;
      const behind = ev.classList.contains("is-up");
      const depth = behind ? -(50 + lane * 95) : 40 + lane * 80;
      const rise = 50 + lane * 45 + (i % 3) * 16;
      stand(ev, depth, rise);
      ev.dataset.depth = String(depth);
      ev.dataset.flip = ev.classList.contains("is-flip") ? "1" : "";
      ev.dataset.rise = String(rise);
    });
    first = true;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  // A card on its stalk: depth across the plane (negative: behind the line), rise off it.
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
    const ms = n * 0.86;
    const span = W * ms / n; // the semester's width on screen, zoomed
    const left = (i / n) * W * ms;
    const list = events
      .filter((ev) => Number(ev.dataset.term) === i)
      .map((ev) => ({ ev, x: parseFloat(ev.dataset.x) * W * ms }))
      .sort((a, b) => a.x - b.x);
    const rows = [list.filter((_, k) => k % 2 === 0), list.filter((_, k) => k % 2 === 1)];
    rows.forEach((row, r) =>
      row.forEach(({ ev, x }, k) => {
        ev.classList.remove("is-flip"); // placed from its left edge here
        const at = left + span * ((k + 0.5) / row.length) - 90; // card centred on its spot
        const lift = r === 0 ? [60, 80] : [-110, 280]; // front row low, back row high
        // Stored in plane units; the zoom shows them 1.25 times larger.
        stand(ev, lift[0] / 1.25, lift[1] / 1.25, (at - x) / 1.25);
      }),
    );
  }

  function dropModel() {
    cancelAnimationFrame(raf);
    setZoom(-1);
    section.classList.remove("has-model");
    tl.classList.remove("is-model");
    ["transform", "opacity", "--tilt", "--spin", "--zk", "--cs"].forEach((p) => tl.style.removeProperty(p));
    zooms.forEach((b) => (b.disabled = true));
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
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight;
    if (r.bottom < -40 || r.top > vh + 40) {
      if (zoom >= 0) setZoom(-1);
      return;
    }
    // e: the stage coming up under the intro; q: how far through the pinned stretch.
    const e = ease(clamp((vh - r.top) / vh, 0, 1));
    const q = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
    if (zoom >= 0 && (r.top > vh * 0.5 || r.bottom < vh * 0.5)) setZoom(-1);

    const want = {
      tilt: mix(82, 60, e) - 8 * q,
      spin: mix(-20, -6, e) + 14 * q + Math.sin(t / 2300) * 1.5,
      mx: 0,
      my: 70 + (1 - e) * 160 + Math.sin(t / 1700) * 6,
      ms: 1,
      zk: 1,
      cs: 0.74,
      op: e,
    };
    if (zoom >= 0) {
      const W = tl.offsetWidth;
      const ms = n * 0.86;
      want.ms = ms;
      want.mx = (0.5 - (zoom + 0.5) / n) * W * ms;
      want.tilt = 46;
      want.spin = 0;
      want.my = 120;
      want.zk = 1.25 / ms;
      want.cs = 1.35 / ms;
    }
    const k = first ? 1 : 0.1;
    first = false;
    for (const key in want) cur[key] += (want[key] - cur[key]) * k;

    tl.style.transform = `translate3d(${cur.mx.toFixed(1)}px, ${cur.my.toFixed(1)}px, 0) scale(${cur.ms.toFixed(4)}) rotateX(${cur.tilt.toFixed(2)}deg) rotateZ(${cur.spin.toFixed(2)}deg)`;
    tl.style.setProperty("--tilt", cur.tilt.toFixed(2) + "deg");
    tl.style.setProperty("--spin", cur.spin.toFixed(2) + "deg");
    tl.style.setProperty("--zk", cur.zk.toFixed(4));
    tl.style.setProperty("--cs", cur.cs.toFixed(4));
    tl.style.opacity = cur.op.toFixed(3);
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
