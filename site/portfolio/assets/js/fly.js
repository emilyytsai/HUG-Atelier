/*
 * 3D view: the "View in 3D" button in the nav turns the page into a fly-through.
 * Each section becomes a panel standing in depth; scrolling moves the camera from
 * one panel to the next. The flat page stays the default and comes back with
 * "Exit 3D". Offered on wide screens with motion allowed; the choice is kept.
 * DOM only (the site's policy allows no innerHTML), every node goes back where it was.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const button = document.getElementById("view-toggle");
  if (!button) return;
  const label = button.querySelector(".nav__view-label") || button;

  const allowed = window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
  const KEY = "roby-portfolio-view";
  const GAP = 1500; // px of depth between panels
  const names = ["Roby Ho", "About", "Projects", "Experience", "Contact"];

  let on = false;
  let panels = [];
  let marks = [];
  let fly = null;
  let world = null;
  let track = null;
  let rail = null;
  let hint = null;
  let cam = 0;
  let raf = 0;
  let current = -1;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const step = () => window.innerHeight * 1.1;
  const el = (tag, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  };

  function sectionInView() {
    const mid = window.innerHeight / 2;
    const list = Array.from(document.querySelectorAll("main > section, footer.closing"));
    const i = list.findIndex((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= mid && r.bottom > mid;
    });
    return Math.max(0, i);
  }

  function goTo(i, smooth = true) {
    window.scrollTo({ top: i * step(), behavior: smooth ? "smooth" : "auto" });
  }

  function enter(save = true) {
    if (on || !allowed.matches) return;
    const start = sectionInView();
    panels = Array.from(document.querySelectorAll("main > section, footer.closing"));
    marks = panels.map((p) => {
      const m = document.createComment("fly");
      p.before(m);
      return m;
    });

    fly = el("div", "fly");
    fly.setAttribute("aria-hidden", "false");
    fly.append(el("div", "fly__glow"), el("div", "fly__floor"));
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
      const label = el("span");
      label.textContent = names[i] || "Section " + (i + 1);
      b.append(label, dot);
      b.addEventListener("click", () => goTo(i));
      rail.append(b);
    });
    fly.append(rail);

    hint = el("p", "fly__hint");
    hint.textContent = "Scroll to move through the page";
    fly.append(hint);

    track = el("div", "fly__track");
    panels.forEach(() => track.append(el("div", "fly__stop")));

    document.body.append(fly, track);
    root.classList.add("is-3d");
    root.dataset.tone = "dark";
    on = true;
    label.textContent = "Exit 3D";
    if (save) localStorage.setItem(KEY, "3d");

    cam = start;
    goTo(start, false);
    loop();
  }

  function leave(save = true) {
    if (!on) return;
    const at = current < 0 ? 0 : current;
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
    current = -1;
    label.textContent = "View in 3D";
    if (save) localStorage.removeItem(KEY);
    if (panels[at]) panels[at].scrollIntoView({ block: "start" });
    window.dispatchEvent(new Event("scroll"));
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const target = clamp(window.scrollY / step(), 0, panels.length - 1);
    cam += (target - cam) * 0.1;
    if (Math.abs(target - cam) < 0.0005) cam = target;

    const vw = window.innerWidth;
    panels.forEach((p, i) => {
      const d = i - cam; // > 0: ahead of the camera, < 0: flown past
      const side = i % 2 ? 1 : -1;
      const ahead = Math.max(d, 0);
      const weave = Math.min(ahead, 1);
      const z = d > 0 ? -d * GAP : -d * GAP * 0.5;
      const x = side * weave * vw * 0.22;
      const ry = -side * weave * 14;
      const opacity = d > 0 ? clamp(1 - (d - 1.4) / 1.2, 0, 1) : clamp(1 + d / 0.4, 0, 1);
      p.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(var(--fly-rest))`;
      p.style.opacity = opacity.toFixed(3);
      p.style.visibility = opacity < 0.01 ? "hidden" : "visible";
      p.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
    });
    fly.style.setProperty("--cam", cam.toFixed(4));

    const now = Math.round(cam);
    if (now !== current) {
      current = now;
      panels.forEach((p, i) => {
        p.inert = i !== now;
        p.classList.toggle("is-current", i === now);
      });
      Array.from(rail.children).forEach((b, i) => (i === now ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
      const id = panels[now] && panels[now].id;
      document.querySelectorAll(".nav__links a[href^='#']").forEach((a) =>
        a.hash === "#" + id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"),
      );
    }
    if (window.scrollY > 40) hint.classList.add("is-gone");
  }

  // Page links fly to their panel instead of scrolling the flat page.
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

  button.addEventListener("click", () => (on ? leave() : enter()));
  allowed.addEventListener("change", () => {
    if (!allowed.matches) leave(false);
  });
  window.addEventListener("keydown", (e) => {
    if (!on || e.target.closest("input, textarea, dialog")) return;
    if (e.key === "ArrowDown" || e.key === "PageDown") {
      e.preventDefault();
      goTo(Math.min(current + 1, panels.length - 1));
    } else if (e.key === "ArrowUp" || e.key === "PageUp") {
      e.preventDefault();
      goTo(Math.max(current - 1, 0));
    }
  });

  if (localStorage.getItem(KEY) === "3d" && allowed.matches) {
    // After the hero's entrance, so the first paint is the flat page as built.
    setTimeout(() => enter(false), 750);
  }
})();
