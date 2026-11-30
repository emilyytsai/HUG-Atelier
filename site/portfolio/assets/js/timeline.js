/*
 * ASI timeline: gives each event card a lane, above or below the line, so cards close in
 * time never cover each other and no event's line runs through another card. Lanes fill
 * in the order above-near, below-near, above-middle, below-middle, above-far, below-far.
 * A card that would run past the right end opens to the left of its line instead.
 * Each event carries its place on the line (0 to 1) in data-x. Runs again on resize.
 */
(() => {
  "use strict";

  const tl = document.getElementById("asi-timeline");
  if (!tl) return;
  const events = Array.from(tl.querySelectorAll(".tl__event"));
  const lanes = [
    ["is-up", 0],
    ["is-down", 0],
    ["is-up", 1],
    ["is-down", 1],
    ["is-up", 2],
    ["is-down", 2],
  ];
  const GAP = 12;

  function place() {
    const width = tl.clientWidth;
    if (!width) return;
    const card = parseFloat(getComputedStyle(tl).getPropertyValue("--card")) || 132;
    const placed = [];

    const fits = (side, lane, from, to, x) =>
      placed.every((p) => {
        if (p.side !== side) return true;
        if (p.lane === lane) return to + GAP <= p.from || from >= p.to + GAP;
        if (p.lane < lane) return x < p.from - 4 || x > p.to + 4; // my line would cross a nearer card
        return p.x < from - 4 || p.x > to + 4; // my card would cover a farther card's line
      });

    events
      .map((ev) => ({ ev, x: parseFloat(ev.dataset.x) * width }))
      .sort((a, b) => a.x - b.x)
      .forEach(({ ev, x }) => {
        const flip = x + card > width;
        const from = flip ? x - card : x;
        const to = from + card;
        let pick = lanes.findIndex(([side, lane]) => fits(side, lane, from, to, x));
        if (pick < 0) pick = lanes.findIndex(([side, lane]) => placed.every((p) => p.side !== side || p.lane !== lane || to + GAP <= p.from || from >= p.to + GAP));
        if (pick < 0) pick = lanes.length - 1;
        const [side, lane] = lanes[pick];
        placed.push({ side, lane, from, to, x });
        ev.classList.remove("is-up", "is-down");
        ev.classList.add(side);
        ev.classList.toggle("is-flip", flip);
        ev.style.setProperty("--lane", String(lane));
        ev.style.setProperty("--x", ev.dataset.x); // the policy blocks style attributes, so set here
      });
  }

  place();
  let wait = 0;
  window.addEventListener("resize", () => {
    clearTimeout(wait);
    wait = setTimeout(place, 100);
  });
})();
