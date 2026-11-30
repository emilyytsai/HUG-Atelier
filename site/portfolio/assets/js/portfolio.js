/*
 * Roby Ho portfolio. Every word is in index.html; this file only adds behaviour:
 * the phone menu, the nav's tone, the hero's entrance and zoom, and the case
 * study a project card opens into.
 * The statement moment in #academics is run by assets/moments/ (tasteskill kit).
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");

  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  // ------------------------------------------------------------- phone menu
  const toggle = $("#nav-toggle");
  const setMenu = (open) => {
    root.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  $("#nav-links").addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.classList.contains("menu-open")) {
      setMenu(false);
      toggle.focus();
    }
  });

  // ------------------------------------------------------------ case study
  const dialog = $("#case");
  const panel = $("#case-panel");
  const content = $("#case-content");
  let opener = null;

  // The transform that puts the panel exactly over the card it opens from.
  function fromCard(card) {
    const a = card.getBoundingClientRect();
    const b = panel.getBoundingClientRect();
    const dx = a.left + a.width / 2 - (b.left + b.width / 2);
    const dy = a.top + a.height / 2 - (b.top + b.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})`;
  }

  // The photo reel at the top of a case: the project's photos slide past on their own,
  // every 3.5 s, the neighbours peeking in at the sides. Arrows or a click on a neighbour
  // move it; the pointer on it holds it. Reduced motion holds it still.
  let reelTimer = 0;
  function buildReel(box) {
    const base = box.dataset.base;
    const n = Number(box.dataset.count || 0);
    if (!n) return;
    const slides = [];
    for (let k = 1; k <= n; k++) {
      const im = document.createElement("img");
      im.className = "case__slide";
      im.src = base + String(k).padStart(2, "0") + ".jpg";
      im.alt = "";
      im.width = 900;
      im.height = 600;
      im.decoding = "async";
      box.append(im);
      slides.push(im);
    }
    const prev = document.createElement("button");
    const next = document.createElement("button");
    prev.type = next.type = "button";
    prev.className = "case__arrow case__arrow--prev";
    next.className = "case__arrow case__arrow--next";
    prev.setAttribute("aria-label", "Previous photo");
    next.setAttribute("aria-label", "Next photo");
    prev.textContent = "‹";
    next.textContent = "›";
    box.append(prev, next);
    let cur = 0;
    let held = false;
    const place = () =>
      slides.forEach((im, k) => {
        let d = k - cur;
        if (d > n / 2) d -= n;
        if (d < -n / 2) d += n;
        im.dataset.pos = d === 0 ? "0" : d === -1 ? "-1" : d === 1 ? "1" : d < 0 ? "-far" : "far";
      });
    const go = (k) => {
      cur = (k + n) % n;
      place();
    };
    prev.addEventListener("click", () => go(cur - 1));
    next.addEventListener("click", () => go(cur + 1));
    box.addEventListener("click", (e) => {
      const im = e.target.closest(".case__slide");
      if (im && im.dataset.pos === "-1") go(cur - 1);
      if (im && im.dataset.pos === "1") go(cur + 1);
    });
    box.addEventListener("pointerenter", () => (held = true));
    box.addEventListener("pointerleave", () => (held = false));
    place();
    clearInterval(reelTimer);
    if (motion.matches && n > 1) reelTimer = setInterval(() => !held && !document.hidden && go(cur + 1), 3500);
  }

  // `from` is where the panel grows out of: the card itself, or the hero's photo reel.
  function openCase(card, from = card) {
    const tpl = card.parentElement.querySelector("template");
    if (!tpl) return;
    opener = from;
    content.replaceChildren(tpl.content.cloneNode(true));
    const title = content.querySelector(".case__title");
    if (title) title.id = "case-h";
    const reel = content.querySelector(".case__reel");
    if (reel) buildReel(reel);
    panel.scrollTop = 0;
    dialog.showModal();
    root.classList.add("case-lock", "case-open");
    requestAnimationFrame(() => dialog.classList.add("is-open"));
    if (motion.matches) {
      panel.animate([{ transform: fromCard(from) }, { transform: "none" }], {
        duration: 560,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    }
  }

  function closeCase() {
    if (!dialog.open || dialog.dataset.closing) return;
    dialog.classList.remove("is-open");
    root.classList.remove("case-open");
    clearInterval(reelTimer);
    const done = () => {
      delete dialog.dataset.closing;
      dialog.close();
      root.classList.remove("case-lock");
    };
    if (motion.matches && opener && opener.isConnected) {
      dialog.dataset.closing = "1";
      panel
        .animate([{ transform: "none", opacity: 1 }, { transform: fromCard(opener), opacity: 0 }], {
          duration: 320,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
        })
        .finished.then(done, done);
    } else {
      done();
    }
  }

  $$(".card__btn").forEach((card) => card.addEventListener("click", () => openCase(card)));
  $("#case-close").addEventListener("click", closeCase);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeCase();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeCase();
  });

  // ----------------------------------------------------------- page links
  // Nav, footer and hero links glide to their section; reduced motion keeps the jump.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains("skip") || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const target = a.hash.length > 1 ? document.getElementById(a.hash.slice(1)) : null;
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: motion.matches ? "smooth" : "auto", block: "start" });
    history.pushState(null, "", a.hash);
  });

  // ------------------------------------------------------------ hero reel
  // The project photos cross-fade behind the headline every 5 s (never under reduced
  // motion, never in a hidden tab). A click on the ground opens the case on show.
  const cards = $$(".card__btn");
  const slides = $$(".reel__img");
  const dots = $$(".reel__dot");
  const hero = $("#top");
  const pause = $("#reel-pause");
  const now = $("#reel-now");
  let shown = 0;
  let timer = 0;
  let paused = !motion.matches;
  // A phone has no room for the controls, so its photo stays put.
  const phone = window.matchMedia("(max-width: 639px)");

  function show(i) {
    shown = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("is-on", k === shown));
    dots.forEach((d, k) => (k === shown ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
    const title = cards[shown] && cards[shown].querySelector(".card__title");
    if (title && now) now.textContent = title.textContent;
  }
  function play() {
    clearInterval(timer);
    pause.setAttribute("aria-pressed", String(paused));
    pause.querySelector(".sr-only").textContent = paused ? "Play the photos" : "Pause the photos";
    if (!paused && !document.hidden && !phone.matches) timer = setInterval(() => show(shown + 1), 5000);
  }
  if (slides.length && hero) {
    // A click anywhere on the hero but its words and controls opens the case on show.
    hero.classList.add("has-reel");
    hero.addEventListener("click", (e) => {
      if (e.target.closest("a, button, dl, h1, p")) return;
      if (cards[shown]) openCase(cards[shown], hero);
    });
    hero.addEventListener("pointerover", (e) => hero.classList.toggle("is-reel-hover", !e.target.closest("a, button, dl, h1, p")));
    hero.addEventListener("pointerleave", () => hero.classList.remove("is-reel-hover"));
    dots.forEach((d, k) =>
      d.addEventListener("click", () => {
        show(k);
        play();
      }),
    );
    pause.addEventListener("click", () => {
      paused = !paused;
      play();
    });
    document.addEventListener("visibilitychange", play);
    phone.addEventListener("change", play);
    motion.addEventListener("change", () => {
      if (!motion.matches) paused = true;
      play();
    });
    play();
  }

  // ------------------------------------------------------------ scroll loop
  const nav = $("#nav");
  const tones = $$("main > section, footer.closing");
  const navLinks = $$(".nav__links a[href^='#']");
  const themeMeta = $('meta[name="theme-color"]');
  let ticking = false;

  function frame() {
    ticking = false;
    // Read everything first, then write, so the browser lays the page out once a frame.
    const y = window.scrollY;
    const vh = window.innerHeight;
    const heroH = hero.offsetHeight;
    const navH = nav.offsetHeight;
    const under = navH / 2;
    const mid = vh / 2;
    let tone = null;
    for (const s of tones) {
      const r = s.getBoundingClientRect();
      if (r.top <= under && r.bottom > under) {
        tone = s.classList.contains("tone-dark") ? "dark" : "light";
        break;
      }
    }
    const current = navLinks.map((a) => {
      const t = document.getElementById(a.hash.slice(1));
      const r = t && t.getBoundingClientRect();
      return !!(r && r.top <= mid && r.bottom > mid);
    });

    // Hero zoom: as the first screen scrolls away the headline grows toward the reader.
    hero.style.setProperty("--p", motion.matches ? clamp(y / (heroH * 0.85)).toFixed(4) : "0");
    nav.classList.toggle("is-solid", y > heroH - navH - 1);
    // The nav takes the tone of the section under it.
    if (tone && root.dataset.tone !== tone) {
      root.dataset.tone = tone;
      themeMeta.content = tone === "dark" ? "#0E0F11" : "#F4F4F2";
    }
    // The section in the middle of the screen is marked in the nav.
    navLinks.forEach((a, i) => (current[i] ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  }
  const request = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(frame);
    }
  };
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  motion.addEventListener("change", request);
  frame();

  // The hero's entrance: start it on the frame after the first paint (boot.js caps the wait at 700 ms).
  requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add("is-entered")));
})();
