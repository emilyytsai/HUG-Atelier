/*
 * ASI timeline layout. Each event carries its place on the line (0 to 1) in data-x;
 * the four semesters share the line equally.
 *
 * Landscape: the line runs across the page. Each card gets a lane, above or below the
 * line, so cards close in time never cover each other and no line runs through another
 * card. Lanes fill above-near, below-near, above-middle, below-middle, above-far,
 * below-far. A card that would run past the right end opens to the left of its line.
 * The timeline is only as tall as the lanes it uses.
 *
 * Portrait: the line runs down the left. Each semester gets a band tall enough for its
 * events, each event its dot at its date, and each card a row to the right. Where events
 * crowd, a card is pushed down below the one before, with an angled line back to its dot.
 *
 * Runs again on resize and when the screen turns.
 */
(() => {
  "use strict";

  const tl = document.getElementById("asi-timeline");
  if (!tl) return;
  const events = Array.from(tl.querySelectorAll(".tl__event"));
  const terms = Array.from(tl.querySelectorAll(".tl__term"));
  const portrait = window.matchMedia("(orientation: portrait)");
  const lanes = [
    ["is-up", 0],
    ["is-down", 0],
    ["is-up", 1],
    ["is-down", 1],
    ["is-up", 2],
    ["is-down", 2],
  ];
  const GAP = 12;
  const n = terms.length;

  function clear() {
    tl.classList.remove("is-vertical");
    events.forEach((ev) => {
      ev.classList.remove("is-up", "is-down", "is-flip");
      ["--lane", "--y", "--len", "--ang", "--cx", "--cy", "--cw"].forEach((p) => ev.style.removeProperty(p));
      ev.style.setProperty("--x", ev.dataset.x); // the policy blocks style attributes, so set here
    });
    terms.forEach((t) => ["--top", "--h"].forEach((p) => t.style.removeProperty(p)));
  }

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
        const flip = x + card > width;
        const from = flip ? x - card : x;
        const to = from + card;
        let pick = lanes.findIndex(([side, lane]) => fits(side, lane, from, to, x));
        if (pick < 0) pick = lanes.findIndex(([side, lane]) => free(side, lane, from, to));
        if (pick < 0) pick = lanes.length - 1;
        const [side, lane] = lanes[pick];
        placed.push({ side, lane, from, to, x });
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

  function down() {
    tl.classList.add("is-vertical");
    const width = tl.clientWidth;
    const axis = 5;
    const cx = 28; // card column, from the line
    const cw = Math.max(160, width - axis - cx);
    const rowH = Math.max(...events.map((ev) => ev.querySelector(".tl__card").offsetHeight), 63);
    const row = rowH + 16;
    const head = 40; // room under each semester label

    // Events per semester, from where each sits on the shared line.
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
        const want = y - rowH / 2;
        const cardTop = Math.max(want, last + 16, top + head - 8);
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

  function place() {
    clear();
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
})();
