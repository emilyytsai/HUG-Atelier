/*
 * Event photos. A click on any event in the ASI timeline opens its photos on the inside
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
  const title = dialog.querySelector(".reel__title");
  const date = dialog.querySelector(".reel__date");
  const poster = dialog.querySelector(".reel__poster");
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
  let s = 0; // position along the strip of photos, in photos
  let push = 0; // eased extra movement from the keys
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
      pool.push({ strips, url: "" });
    }
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    if (!drag && !still.matches) s += SPEED * dt;
    const k = push * 0.12;
    s += k;
    push -= k;

    const vw = window.innerWidth;
    const w = vw < 700 ? vw * 0.72 : Math.min(600, vw * 0.4);
    const h = (w * 2) / 3;
    const R = (w * 1.08) / rad(STEP);
    const P = R * 0.9;
    stage.style.perspective = P.toFixed(0) + "px";
    const sw = w / STRIPS;
    const span = (w / R) * (180 / Math.PI); // degrees one photo covers
    const n = urls.length;
    const base = Math.floor(s);
    pool.forEach((card, c) => {
      const i = base - 6 + c;
      const centre = (i - s) * STEP;
      const show = Math.abs(centre) < 78;
      const url = urls[((i % n) + n) % n];
      if (show && card.url !== url) {
        card.url = url;
        card.strips.forEach((el) => (el.style.backgroundImage = `url("${url}")`));
      }
      card.strips.forEach((el, j) => {
        if (!show) {
          el.style.visibility = "hidden";
          return;
        }
        const a = rad(centre + ((j + 0.5) / STRIPS - 0.5) * span);
        el.style.visibility = "visible";
        el.style.width = (sw + 1).toFixed(1) + "px";
        el.style.height = h.toFixed(1) + "px";
        el.style.marginLeft = (-(sw + 1) / 2).toFixed(1) + "px";
        el.style.marginTop = (-h / 2).toFixed(1) + "px";
        el.style.backgroundSize = `${w.toFixed(1)}px ${h.toFixed(1)}px`;
        el.style.backgroundPosition = `${(-j * sw).toFixed(1)}px 0`;
        el.style.transform = `translate3d(${(R * Math.sin(a)).toFixed(1)}px, 0, ${(P - R * Math.cos(a)).toFixed(1)}px) rotateY(${(-a * 180 / Math.PI).toFixed(2)}deg)`;
      });
    });
  }

  function open(ev, from) {
    const slug = ev.dataset.slug;
    const count = Number(ev.dataset.count || 0);
    const time = ev.querySelector("time");
    const [y, m, d] = time.getAttribute("datetime").split("-").map(Number);
    title.textContent = ev.querySelector(".tl__title").textContent;
    date.textContent = `${MONTHS[m - 1]} ${d}, ${y}`;
    opener = from;
    urls = [];
    for (let k = 1; k <= count; k++) urls.push(`${BASE}${slug}/${String(k).padStart(2, "0")}.jpg`);
    // A short set repeats round the cylinder so it never runs out.
    while (urls.length && urls.length < 14) urls = urls.concat(urls.slice(0, count));
    const none = !count;
    stage.hidden = none;
    poster.hidden = !none;
    if (none) {
      poster.src = ev.querySelector(".tl__thumb img").getAttribute("src");
      poster.alt = "Event poster for " + title.textContent;
    }
    dialog.setAttribute("aria-label", `${title.textContent}, ${date.textContent}`);
    s = 0;
    push = 0;
    last = 0;
    pool.forEach((c) => (c.url = ""));
    dialog.showModal();
    root.classList.add("case-lock", "reel-open");
    requestAnimationFrame(() => dialog.classList.add("is-open"));
    cancelAnimationFrame(raf);
    if (!none) raf = requestAnimationFrame(frame);
  }

  function shut() {
    if (!dialog.open) return;
    cancelAnimationFrame(raf);
    dialog.classList.remove("is-open");
    dialog.close();
    root.classList.remove("case-lock", "reel-open");
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }

  // Every event card in the timeline opens its photos.
  document.querySelectorAll(".tl__event").forEach((ev) => {
    const card = ev.querySelector(".tl__card");
    const name = ev.querySelector(".tl__title").textContent;
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-label", "See the photos from " + name);
    card.addEventListener("click", () => open(ev, card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open(ev, card);
      }
    });
  });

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
    if (!e.target.closest(".reel__head, .reel__poster, .reel__close")) shut();
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") push += 1;
    if (e.key === "ArrowLeft") push -= 1;
  });
  stage.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX };
    moved = false;
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) moved = true;
    drag.x = e.clientX;
    s -= dx / Math.min(600, window.innerWidth * 0.4);
  });
  window.addEventListener("pointerup", () => (drag = null));
  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      s += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.0025;
    },
    { passive: false },
  );

  buildPool();
})();
