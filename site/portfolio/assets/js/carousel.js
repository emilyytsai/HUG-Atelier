/*
 * Event photos (and any other set, such as the certificates). A click on any event in the ASI timeline opens its photos on the inside
 * of a cylinder (after the Outpace Studios homepage): the viewer stands in the middle,
 * the photos curve round them and drift slowly past. Drag, the wheel or the arrow keys
 * move it; Esc, the close button or a click outside closes it. The timeline behind is
 * blurred. An event with no photos shows its poster instead.
 * Photos: /portfolio/assets/images/asi/<slug>/01.jpg ... (900 x 600), count in data-count.
 */
(() => {
  "use strict";

  const dialog = document.getElementById("reel");
  if (!dialog) return;
  const root = document.documentElement;
  const world = dialog.querySelector(".reel__world");
  const stage = dialog.querySelector(".reel__stage");
  const poster = dialog.querySelector(".reel__poster");
  const body = dialog.querySelector(".reel__body");
  const scroll = dialog.querySelector(".reel__scroll");
  const close = dialog.querySelector(".reel__close");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const BASE = "/portfolio/assets/images/asi/";
  const STEP = 24; // degrees of cylinder per photo
  const STRIPS = 6; // each photo is bent round the cylinder in this many strips
  const SPEED = 0.12; // photos per second, drifting
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const rad = (d) => (d * Math.PI) / 180;

  let urls = [];
  let pool = [];
  let s = 0; // drawn position along the strip of photos, in photos
  let goal = 0; // where it is heading; s eases toward it every frame
  let fling = 0; // speed left over from a drag, in photos per second
  let geo = null; // sizes, worked out once per screen size
  let raf = 0;
  let last = 0;
  let opener = null;
  let drag = null;
  let moved = false;

  // One card is STRIPS slices of the same photo, each turned to face the middle.
  function buildPool() {
    world.replaceChildren();
    pool = [];
    for (let c = 0; c < 13; c++) {
      const strips = [];
      for (let j = 0; j < STRIPS; j++) {
        const el = document.createElement("div");
        el.className = "reel__strip";
        world.append(el);
        strips.push(el);
      }
      pool.push({ strips, url: "", shown: undefined });
    }
  }

  // Sizes and strip layout: only when the screen size changes, not every frame.
  function layout() {
    const vw = window.innerWidth;
    const w = vw < 700 ? vw * 0.72 : Math.min(600, vw * 0.4);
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
    geo = { vw, w, R, P, span: (w / R) * (180 / Math.PI) };
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    if (!geo || geo.vw !== window.innerWidth) layout();
    // The drift, plus whatever a drag left behind, slowing down; s glides after goal.
    if (!drag) {
      goal += (still.matches ? 0 : SPEED) * dt + fling * dt;
      fling *= Math.pow(0.04, dt); // a flick dies away in about a second
    }
    s += (goal - s) * (1 - Math.pow(0.0004, dt)); // frame-rate independent easing

    const { R, P, span } = geo;
    const n = urls.length;
    const base = Math.floor(s);
    const seen = new Set();
    for (let i = base - 6; i <= base + 6; i++) {
      // Each photo keeps the same card the whole time it is on screen, so nothing swaps mid-view.
      const card = pool[((i % pool.length) + pool.length) % pool.length];
      seen.add(card);
      const centre = (i - s) * STEP;
      const show = Math.abs(centre) < 80;
      if (card.shown !== show) {
        card.shown = show;
        card.strips.forEach((el) => (el.style.visibility = show ? "visible" : "hidden"));
      }
      if (!show) continue;
      const url = urls[((i % n) + n) % n];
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

  // An ASI event: its photos, name and date.
  function openEvent(ev, from) {
    const time = ev.querySelector("time");
    const [y, m, d] = time.getAttribute("datetime").split("-").map(Number);
    open(
      {
        base: BASE + ev.dataset.slug + "/",
        count: Number(ev.dataset.count || 0),
        title: ev.querySelector(".tl__title").textContent,
        sub: `${MONTHS[m - 1]} ${d}, ${y}`,
        poster: ev.querySelector(".tl__thumb img").getAttribute("src"),
        body: ev.querySelector("template.tl__case"),
      },
      from,
    );
  }

  // Any set of images: base folder, how many, a title and a line under it.
  function open(set, from) {
    const count = set.count;
    // The panel below the photos: the title and date, then the write-up if the event
    // has one. Cloned from the event's own <template> (no innerHTML, so it passes the
    // page's Trusted-Types policy). The stage is sized to sit above this panel.
    body.replaceChildren();
    const h = document.createElement("h3");
    h.className = "reel__title";
    h.textContent = set.title;
    const d = document.createElement("p");
    d.className = "reel__date";
    d.textContent = set.sub;
    body.append(h, d);
    if (set.body && set.body.content) body.append(set.body.content.cloneNode(true));
    body.hidden = false;
    if (closing) {
      clearTimeout(closing);
      closing = 0;
      if (dialog.open) dialog.close();
    }
    opener = from;
    urls = [];
    for (let k = 1; k <= count; k++) urls.push(`${set.base}${String(k).padStart(2, "0")}.jpg`);
    // A short set repeats round the cylinder so it never runs out.
    while (urls.length && urls.length < 14) urls = urls.concat(urls.slice(0, count));
    const none = !count;
    poster.hidden = !none;
    if (none) {
      poster.src = set.poster;
      poster.alt = "Event poster for " + set.title;
    }
    dialog.setAttribute("aria-label", `${set.title}, ${set.sub}`);
    s = 0;
    goal = 0;
    fling = 0;
    last = 0;
    geo = null;
    pool.forEach((c) => {
      c.url = "";
      c.shown = undefined;
    });
    [...new Set(urls)].forEach((u) => {
      const im = new Image();
      im.src = u;
      if (im.decode) im.decode().catch(() => {});
    });
    dialog.showModal();
    root.classList.add("case-lock", "reel-open");
    if (scroll) scroll.scrollTop = 0; // always open showing the carousel
    requestAnimationFrame(() => dialog.classList.add("is-open"));
    cancelAnimationFrame(raf);
    if (!none) raf = requestAnimationFrame(frame);
  }

  // Closing fades it all out first (the photos shrink back, the page un-blurs), then shuts.
  let closing = 0;
  function shut() {
    if (!dialog.open || closing) return;
    dialog.classList.remove("is-open");
    root.classList.remove("reel-open");
    const done = () => {
      closing = 0;
      cancelAnimationFrame(raf);
      dialog.close();
      root.classList.remove("case-lock");
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
    closing = setTimeout(done, still.matches ? 0 : 420);
  }

  // Every event card in the timeline opens its photos.
  document.querySelectorAll(".tl__event").forEach((ev) => {
    const card = ev.querySelector(".tl__card");
    const name = ev.querySelector(".tl__title").textContent;
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-label", "See the photos from " + name);
    card.addEventListener("click", () => openEvent(ev, card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openEvent(ev, card);
      }
    });
  });

  // Any other button can open a set: data-reel-base, data-count, data-reel-title, data-reel-sub.
  document.querySelectorAll("[data-reel-base]").forEach((b) =>
    b.addEventListener("click", () =>
      open({ base: b.dataset.reelBase, count: Number(b.dataset.count || 0), title: b.dataset.reelTitle || "", sub: b.dataset.reelSub || "", poster: "" }, b),
    ),
  );

  close.addEventListener("click", shut);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    shut();
  });
  dialog.addEventListener("click", (e) => {
    if (moved) {
      moved = false;
      return;
    }
    if (!e.target.closest(".reel__poster, .reel__close, .reel__body")) shut();
  });
  // A write-up can carry a button that jumps to a Proudest Projects case. It behaves
  // like a nav link: close the reel, glide down to the Projects section, and once the
  // page settles there, open that project's case. No jump.
  body.addEventListener("click", (e) => {
    const link = e.target.closest("[data-project]");
    if (!link) return;
    const target = document.getElementById(link.getAttribute("data-project"));
    const section = document.getElementById("projects");
    shut();
    if (!target || !section) return;
    setTimeout(
      () => {
        if (still.matches) {
          section.scrollIntoView({ block: "start" });
          target.click();
          return;
        }
        section.scrollIntoView({ behavior: "smooth", block: "start" });
        // Open the case once the smooth scroll finishes. scrollend where supported,
        // a timer as the fallback, whichever lands first.
        let done = false;
        const openIt = () => {
          if (done) return;
          done = true;
          window.removeEventListener("scrollend", openIt);
          target.click();
        };
        window.addEventListener("scrollend", openIt);
        setTimeout(openIt, 1600);
      },
      still.matches ? 0 : 460,
    );
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      // Caught here so the browser does not shut the dialog before it fades.
      e.preventDefault();
      shut();
      return;
    }
    if (e.key === "ArrowRight") goal = Math.round(goal) + 1;
    if (e.key === "ArrowLeft") goal = Math.round(goal) - 1;
  });
  // Drag: the strip follows the hand, and a flick carries on and slows down.
  stage.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, t: performance.now(), v: 0 };
    fling = 0;
    moved = false;
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const now = performance.now();
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) moved = true;
    const step = -dx / (geo ? geo.w : 500);
    goal += step;
    const dt = Math.max(1, now - drag.t) / 1000;
    drag.v = drag.v * 0.6 + (step / dt) * 0.4;
    drag.x = e.clientX;
    drag.t = now;
  });
  window.addEventListener("pointerup", () => {
    if (!drag) return;
    fling = performance.now() - drag.t < 80 ? Math.max(-6, Math.min(6, drag.v)) : 0;
    drag = null;
  });
  stage.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // a vertical wheel scrolls down to the write-up
      e.preventDefault();
      goal += e.deltaX * 0.0025;
    },
    { passive: false },
  );

  buildPool();
})();
