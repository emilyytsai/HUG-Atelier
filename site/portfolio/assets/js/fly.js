/*
 * 3D view, the default on wide screens with motion allowed. The sections stand edge to
 * edge around the inside of a ring; the scroll turns the ring, so the next page swings
 * in from the right. Seen from inside, the near ends of the ring loom larger, so the
 * tops of the pages curve up toward the sides.
 * One button, fixed bottom left, switches between the ring and the flat page; the page
 * on show shrinks into the ring or grows back out to fill the screen. The choice is kept.
 * Narrow screens and reduced motion get the flat page and no switch.
 * DOM only (the site's policy allows no innerHTML); every node goes back where it was.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const sw = document.getElementById("view-switch");
  if (!sw) return;
  const label = sw.querySelector(".view-switch__label") || sw;

  const allowed = window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
  const KEY = "roby-portfolio-view";
  const REST = 0.74; // a page's size in the ring, against the full screen
  const ANGLE = 24; // degrees of ring per page
  const MORPH_MS = 750;
  const names = ["Roby Ho", "About", "Projects", "Experience", "Contact"];

  let on = false;
  let busy = false;
  let panels = [];
  let marks = [];
  let fly = null;
  let world = null;
  let track = null;
  let rail = null;
  let hint = null;
  let cam = 0;
  let lockCam = null;
  let raf = 0;
  let current = -1;
  let morph = 0; // 0: the page fills the screen, 1: it stands in the ring
  let anim = null;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const step = () => window.innerHeight * 1.1;
  const el = (tag, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  };
  const sections = () => Array.from(document.querySelectorAll("main > section, footer.closing"));

  function setLabel(is3d) {
    label.textContent = is3d ? "Flat view" : "3D view";
  }

  function sectionInView() {
    const mid = window.innerHeight / 2;
    const i = sections().findIndex((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= mid && r.bottom > mid;
    });
    return Math.max(0, i);
  }

  function goTo(i, smooth = true) {
    window.scrollTo({ top: i * step(), behavior: smooth ? "smooth" : "auto" });
  }

  function animate(to, done) {
    anim = { from: morph, to, start: performance.now(), done };
  }

  function enter(start) {
    if (on || busy || !allowed.matches) return;
    if (start === undefined) start = sectionInView();
    panels = sections();
    marks = panels.map((p) => {
      const m = document.createComment("fly");
      p.before(m);
      return m;
    });

    fly = el("div", "fly");
    fly.append(el("div", "fly__ground"), el("div", "fly__glow"), el("div", "fly__floor"));
    world = el("div", "fly__world");
    panels.forEach((p) => {
      p.classList.add("fly__panel");
      world.append(p);
    });
    fly.append(world);

    rail = el("nav", "fly__rail");
    rail.setAttribute("aria-label", "Chapters");
    panels.forEach((p, i) => {
      const b = el("button", "fly__chapter");
      b.type = "button";
      const dot = el("i");
      dot.setAttribute("aria-hidden", "true");
      const name = el("span");
      name.textContent = names[i] || "Section " + (i + 1);
      b.append(name, dot);
      b.addEventListener("click", () => goTo(i));
      rail.append(b);
    });
    fly.append(rail);

    hint = el("p", "fly__hint");
    hint.textContent = "Scroll to turn the pages";
    fly.append(hint);

    track = el("div", "fly__track");
    panels.forEach(() => track.append(el("div", "fly__stop")));

    document.body.append(fly, track);
    root.classList.add("is-3d");
    root.classList.remove("pre-3d");
    root.dataset.tone = "dark";
    on = true;
    busy = true;
    setLabel(true);

    cam = start;
    current = -1;
    morph = 0;
    goTo(start, false);
    animate(1, () => (busy = false));
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function leave() {
    if (!on || busy) return;
    busy = true;
    lockCam = Math.round(cam);
    animate(0, restore);
  }

  function restore() {
    const at = lockCam === null ? 0 : lockCam;
    cancelAnimationFrame(raf);
    panels.forEach((p, i) => {
      p.classList.remove("fly__panel", "is-current");
      p.removeAttribute("style");
      p.inert = false;
      marks[i].replaceWith(p);
    });
    fly.remove();
    track.remove();
    root.classList.remove("is-3d");
    on = false;
    busy = false;
    lockCam = null;
    current = -1;
    setLabel(false);
    if (panels[at]) panels[at].scrollIntoView({ block: "start" });
    window.dispatchEvent(new Event("scroll"));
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

    // The camera follows the scroll; it holds still while the page grows back out.
    if (lockCam !== null) {
      cam += (lockCam - cam) * 0.25;
    } else {
      const target = clamp(window.scrollY / step(), 0, panels.length - 1);
      cam += (target - cam) * 0.1;
      if (Math.abs(target - cam) < 0.0005) cam = target;
    }

    // Ring geometry: pages REST wide, touching edge to edge, ANGLE degrees apart.
    const vw = window.innerWidth;
    const scale = 1 + (REST - 1) * morph;
    const width = vw * scale;
    const radius = width / (2 * Math.sin((ANGLE * Math.PI) / 360));
    panels.forEach((p, i) => {
      const d = i - cam;
      const far = clamp(1 - (Math.abs(d) - 1.5) / 0.6, 0, 1);
      const opacity = Math.abs(d) < 0.5 ? 1 : far * morph;
      p.style.transform =
        `translateZ(${radius.toFixed(1)}px) rotateY(${(-d * ANGLE).toFixed(3)}deg) ` +
        `translateZ(${(-radius).toFixed(1)}px) scale(${scale.toFixed(4)})`;
      p.style.opacity = opacity.toFixed(3);
      p.style.visibility = opacity < 0.01 ? "hidden" : "visible";
      p.style.borderRadius = (28 * morph).toFixed(1) + "px";
    });
    fly.style.setProperty("--cam", cam.toFixed(4));
    fly.style.setProperty("--morph", morph.toFixed(4));

    const at = Math.round(cam);
    if (at !== current) {
      current = at;
      panels.forEach((p, i) => {
        p.inert = i !== at;
        p.classList.toggle("is-current", i === at);
      });
      Array.from(rail.children).forEach((b, i) => (i === at ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
      const id = panels[at] && panels[at].id;
      document.querySelectorAll(".nav__links a[href^='#']").forEach((a) =>
        a.hash === "#" + id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"),
      );
    }
    if (window.scrollY > 40) hint.classList.add("is-gone");
  }

  // Page links turn the ring to their page instead of scrolling the flat page.
  document.addEventListener(
    "click",
    (e) => {
      if (!on) return;
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const i = panels.findIndex((p) => "#" + p.id === a.hash);
      const to = a.hash === "#top" ? 0 : i;
      if (to < 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      goTo(to);
    },
    true,
  );

  sw.addEventListener("click", () => {
    if (busy) return;
    if (on) {
      localStorage.setItem(KEY, "flat");
      leave();
    } else {
      localStorage.removeItem(KEY);
      enter();
    }
  });
  allowed.addEventListener("change", () => {
    if (!allowed.matches) {
      if (on) {
        anim = null;
        lockCam = Math.round(cam);
        restore();
      }
    } else if (localStorage.getItem(KEY) !== "flat") enter();
  });
  window.addEventListener("keydown", (e) => {
    if (!on || busy || e.target.closest("input, textarea, dialog")) return;
    if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "ArrowRight") {
      e.preventDefault();
      goTo(Math.min(current + 1, panels.length - 1));
    } else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(Math.max(current - 1, 0));
    }
  });

  // Default: 3D, unless the visitor picked flat before. A link to a section opens on it.
  setLabel(false);
  if (allowed.matches && localStorage.getItem(KEY) !== "flat") {
    const hashed = location.hash ? sections().findIndex((s) => "#" + s.id === location.hash) : -1;
    enter(Math.max(0, hashed));
  } else {
    root.classList.remove("pre-3d");
  }
})();
