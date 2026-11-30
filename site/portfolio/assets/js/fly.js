/*
 * 3D view (after the Expo Mode of Shopify Editions), offered on wide screens with motion
 * allowed; the flat page is the default. The whole page becomes one sheet: near the viewer it lies back on the
 * floor, and further up it curves smoothly into a wall ahead. The scroll slides the
 * sheet away and up the curve.
 *
 * How: each section is cut into thin strips (copies of it, each showing one slice), and
 * every strip takes its own angle along the curve, so the sheet bends evenly and the
 * sections run on into one another. The real page stays in place underneath, invisible:
 * it keeps the scroll, the links and the screen readers, and a click on a strip is passed
 * to the same spot on the real page.
 *
 * One button, fixed bottom left, switches views; the flat page bends into the sheet or
 * straightens back out, at the same scroll position. The choice is kept. Narrow screens
 * and reduced motion get the flat page and no switch.
 * DOM only (the site's policy allows no innerHTML).
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const sw = document.getElementById("view-switch");
  if (!sw) return;
  const label = sw.querySelector(".view-switch__label") || sw;

  const allowed = window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
  const KEY = "roby-portfolio-view";
  const SLICES = 14; // strips per section
  const REST = 0.66; // the sheet's size, against the full screen
  const PERSPECTIVE = 1500; // px, matches .fly in the CSS
  const LEAN = 58; // degrees from the floor at the reading point
  const FLOOR = 26; // degrees from the floor nearest the viewer
  const BEND = 34; // degrees the sheet turns per screen of page
  const LIFT = 70; // px the reading point sits below the middle of the screen
  const MORPH_MS = 800;
  const STEP = 6; // px, the curve's table step

  let on = false;
  let busy = false;
  let sections = [];
  let tops = [];
  let strips = [];
  let pins = []; // ASI timeline cards standing up off the sheet
  let fly = null;
  let world = null;
  let rail = null;
  let hint = null;
  let view = 0; // the smoothed scroll the sheet follows
  let raf = 0;
  let current = -1;
  let morph = 0; // 0: the flat page, 1: the curved sheet
  let anim = null;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const smooth = (t) => t * t * (3 - 2 * t);
  const rad = (d) => (d * Math.PI) / 180;
  const el = (tag, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  };
  const getSections = () => Array.from(document.querySelectorAll("main > section, body > footer.closing"));

  function setLabel(is3d) {
    label.textContent = is3d ? "Flat view" : "3D view";
    sw.title = label.textContent; // the button shows only its icon
  }

  function goTo(i) {
    if (tops[i] !== undefined) window.scrollTo({ top: tops[i], behavior: "smooth" });
  }

  // A click on a strip lands on the same element of the real page.
  function forward(e) {
    const strip = e.currentTarget;
    const copy = strip.firstChild;
    const source = sections[Number(strip.dataset.section)];
    if (!copy || !source) return;
    if (e.target.closest("a[href]")) return; // links work on their own
    e.preventDefault();
    e.stopPropagation();
    const all = copy === e.target ? null : Array.from(copy.querySelectorAll("*"));
    const twin = all ? source.querySelectorAll("*")[all.indexOf(e.target)] : source;
    if (twin) twin.click();
  }

  function build() {
    sections = getSections();
    tops = sections.map((s) => Math.round(s.getBoundingClientRect().top + window.scrollY));
    strips = [];
    world.replaceChildren();
    sections.forEach((s, i) => {
      const h = s.offsetHeight;
      const count = Math.max(SLICES, Math.round(h / 64)); // a tall section gets more strips
      const slice = h / count;
      for (let k = 0; k < count; k++) {
        const strip = el("div", "fly__strip");
        strip.dataset.section = String(i);
        strip.style.height = (slice + 2).toFixed(2) + "px";
        strip.style.marginTop = (-(slice + 2) / 2).toFixed(2) + "px";
        const copy = s.cloneNode(true);
        copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
        copy.querySelectorAll("a, button").forEach((n) => (n.tabIndex = -1));
        copy.setAttribute("aria-hidden", "true");
        copy.classList.add("fly__copy", "is-entered");
        copy.style.setProperty("--p", "0");
        copy.style.top = (-(k * slice) - 1).toFixed(2) + "px";
        copy.style.height = h + "px";
        strip.append(copy);
        strip.addEventListener("click", forward);
        world.append(strip);
        strips.push({ el: strip, v: tops[i] + (k + 0.5) * slice });
      }
    });
    buildPins();
  }

  // The ASI timeline: its line and dots stay flat on the sheet, and each event's card
  // stands up off it on a stalk. Cards the flat layout put above the line stand behind
  // it, cards below stand in front, and the further a card's lane, the taller its stalk.
  function buildPins() {
    pins = [];
    const tl = document.getElementById("asi-timeline");
    fly.classList.remove("has-pins");
    if (!tl || tl.classList.contains("is-vertical")) return;
    fly.classList.add("has-pins");
    Array.from(tl.querySelectorAll(".tl__event")).forEach((ev, i) => {
      const d = ev.querySelector(".tl__dot").getBoundingClientRect();
      const lane = parseInt(ev.style.getPropertyValue("--lane") || "0", 10) || 0;
      const behind = ev.classList.contains("is-up");
      const stalk = el("div", "fly__stalk");
      const flag = el("div", "fly__flag tone-light");
      const card = ev.querySelector(".tl__card").cloneNode(true);
      flag.append(card);
      world.append(stalk, flag);
      pins.push({
        stalk,
        flag,
        x: d.left + d.width / 2 - window.innerWidth / 2,
        v: d.top + d.height / 2 + window.scrollY,
        rise: 70 + lane * 95 + (i % 4) * 34,
        depth: behind ? 90 + lane * 160 : -(70 + lane * 120),
        flip: ev.classList.contains("is-flip"),
        h: 0,
        w: 0,
      });
    });
  }

  function enter() {
    if (on || busy || !allowed.matches) return;
    fly = el("div", "fly");
    fly.append(el("div", "fly__ground"), el("div", "fly__glow"), el("div", "fly__floor"));
    world = el("div", "fly__world");
    fly.append(world);
    build();

    rail = el("nav", "fly__rail");
    rail.setAttribute("aria-label", "Chapters");
    sections.forEach((s, i) => {
      const b = el("button", "fly__chapter");
      b.type = "button";
      const dot = el("i");
      dot.setAttribute("aria-hidden", "true");
      const name = el("span");
      name.textContent = s.dataset.chapter || "Section " + (i + 1);
      b.append(name, dot);
      b.addEventListener("click", () => goTo(i));
      rail.append(b);
    });
    fly.append(rail);

    hint = el("p", "fly__hint");
    hint.textContent = "Scroll to move along the page";
    fly.append(hint);

    document.body.append(fly);
    root.classList.add("is-3d");
    root.classList.remove("pre-3d");
    root.dataset.tone = "dark";
    on = true;
    busy = true;
    setLabel(true);

    view = window.scrollY;
    current = -1;
    morph = 0;
    anim = { from: 0, to: 1, start: performance.now(), done: () => (busy = false) };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function leave() {
    if (!on || busy) return;
    busy = true;
    anim = { from: morph, to: 0, start: performance.now(), done: restore };
  }

  function restore() {
    cancelAnimationFrame(raf);
    fly.remove();
    root.classList.remove("is-3d");
    on = false;
    busy = false;
    current = -1;
    strips = [];
    pins = [];
    setLabel(false);
    window.dispatchEvent(new Event("scroll"));
  }

  // The sheet's angle from the floor at distance u along it from the reading point
  // (u > 0: further up the page, away; u < 0: further down, nearer).
  function angle(u, vh) {
    // One continuous bend from the floor near the viewer to the wall ahead: the angle
    // eases in and out (smoothstep), so the sheet curves everywhere and never kinks.
    // The reading point sits at the middle of the bend, leaning LEAN degrees.
    const lo = -(LEAN - FLOOR) / BEND; // screens below the reading point where it meets the floor
    const hi = (90 - LEAN) / BEND; // screens above it where it stands upright
    const curve = FLOOR + (90 - FLOOR) * smooth(clamp((u / vh - lo) / (hi - lo), 0, 1));
    return 90 + (curve - 90) * morph;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);

    if (anim) {
      const p = clamp((now - anim.start) / MORPH_MS, 0, 1);
      morph = anim.from + (anim.to - anim.from) * ease(p);
      if (p >= 1) {
        const done = anim.done;
        anim = null;
        if (done) done();
        if (!on) return;
      }
    }

    view += (window.scrollY - view) * 0.14;
    if (Math.abs(window.scrollY - view) < 0.3) view = window.scrollY;

    const vh = window.innerHeight;
    const reading = view + vh / 2;
    const scale = 1 + (REST - 1) * morph;
    const lift = LIFT * morph;

    // Walk the curve both ways from the reading point into a table of positions.
    const back = Math.ceil((2.2 * vh) / STEP);
    const ahead = Math.ceil((3.2 * vh) / STEP);
    const ys = new Float64Array(back + ahead + 1);
    const zs = new Float64Array(back + ahead + 1);
    const as = new Float64Array(back + ahead + 1);
    as[back] = angle(0, vh);
    for (let j = 1; j <= ahead; j++) {
      const a = angle((j - 0.5) * STEP, vh);
      ys[back + j] = ys[back + j - 1] - Math.sin(rad(a)) * STEP;
      zs[back + j] = zs[back + j - 1] - Math.cos(rad(a)) * STEP;
      as[back + j] = angle(j * STEP, vh);
    }
    for (let j = 1; j <= back; j++) {
      const a = angle(-(j - 0.5) * STEP, vh);
      ys[back - j] = ys[back - j + 1] + Math.sin(rad(a)) * STEP;
      zs[back - j] = zs[back - j + 1] + Math.cos(rad(a)) * STEP;
      as[back - j] = angle(-j * STEP, vh);
    }

    const edge = vh / 2 + 160;
    // Where a point of the page (v, from the top) sits on the sheet: y, z and its angle.
    const sample = (v) => {
      const f = (reading - v) / STEP + back;
      const j = Math.floor(f);
      if (j < 0 || j >= ys.length - 1) return null;
      const t = f - j;
      return {
        y: lift + scale * (ys[j] + (ys[j + 1] - ys[j]) * t),
        z: scale * (zs[j] + (zs[j + 1] - zs[j]) * t),
        a: as[j] + (as[j + 1] - as[j]) * t,
      };
    };
    const seen = (p) => p && p.z < PERSPECTIVE - 260 && Math.abs(p.y * (PERSPECTIVE / (PERSPECTIVE - p.z))) <= edge;
    for (const s of strips) {
      const p = sample(s.v);
      if (!seen(p)) {
        s.el.style.visibility = "hidden";
        continue;
      }
      s.el.style.visibility = "visible";
      s.el.style.transform = `translate3d(0, ${p.y.toFixed(2)}px, ${p.z.toFixed(2)}px) rotateX(${(90 - p.a).toFixed(3)}deg) scale(${scale.toFixed(4)})`;
    }
    for (const pin of pins) {
      const dot = sample(pin.v);
      const base = sample(pin.v - pin.depth);
      if (!seen(dot) || !base) {
        pin.stalk.style.visibility = pin.flag.style.visibility = "hidden";
        continue;
      }
      if (!pin.h) {
        pin.h = pin.flag.offsetHeight;
        pin.w = pin.flag.offsetWidth;
      }
      // Out of the sheet: the normal at the base point (up on the floor, out of the wall).
      const rise = pin.rise * scale;
      const by = base.y - Math.cos(rad(base.a)) * rise;
      const bz = base.z + Math.sin(rad(base.a)) * rise;
      const x = pin.x * scale;
      const dy = by - dot.y;
      const dz = bz - dot.z;
      const len = Math.hypot(dy, dz);
      const card = scale * 0.85;
      const left = pin.flip ? x - pin.w * card : x; // a card near the right end opens to the left
      pin.stalk.style.visibility = pin.flag.style.visibility = "visible";
      pin.stalk.style.height = len.toFixed(1) + "px";
      pin.stalk.style.transform = `translate3d(${x.toFixed(1)}px, ${dot.y.toFixed(1)}px, ${dot.z.toFixed(1)}px) rotateX(${((Math.atan2(dz, dy) * 180) / Math.PI).toFixed(2)}deg)`;
      pin.flag.style.transform = `translate3d(${left.toFixed(1)}px, ${(by - pin.h * card).toFixed(1)}px, ${bz.toFixed(1)}px) scale(${card.toFixed(4)})`;
    }
    fly.style.setProperty("--cam", (view / vh).toFixed(4));
    fly.style.setProperty("--morph", morph.toFixed(4));

    let at = 0;
    tops.forEach((t, i) => {
      if (reading >= t) at = i;
    });
    if (at !== current) {
      current = at;
      Array.from(rail.children).forEach((b, i) => (i === at ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
      const id = sections[at] && sections[at].id;
      document.querySelectorAll(".nav__links a[href^='#']").forEach((a) =>
        a.hash === "#" + id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"),
      );
    }
    if (window.scrollY > 40) hint.classList.add("is-gone");
  }

  sw.addEventListener("click", () => {
    if (busy) return;
    if (on) {
      localStorage.removeItem(KEY);
      leave();
    } else {
      localStorage.setItem(KEY, "3d");
      enter();
    }
  });
  allowed.addEventListener("change", () => {
    if (!allowed.matches) {
      if (on) {
        anim = null;
        restore();
      }
    } else if (localStorage.getItem(KEY) === "3d") enter();
  });
  // A new window size changes every section's height: cut the strips again.
  let resizing = 0;
  window.addEventListener("resize", () => {
    if (!on) return;
    clearTimeout(resizing);
    resizing = setTimeout(() => on && build(), 200);
  });
  window.addEventListener("keydown", (e) => {
    if (!on || busy || e.target.closest("input, textarea, dialog")) return;
    if (e.key === "ArrowDown" || e.key === "PageDown") {
      e.preventDefault();
      goTo(Math.min(current + 1, sections.length - 1));
    } else if (e.key === "ArrowUp" || e.key === "PageUp") {
      e.preventDefault();
      goTo(Math.max(current - 1, 0));
    }
  });

  // Default: the flat page, unless the visitor picked 3D before.
  setLabel(false);
  if (allowed.matches && localStorage.getItem(KEY) === "3d") {
    enter();
  } else {
    root.classList.remove("pre-3d");
  }
})();
