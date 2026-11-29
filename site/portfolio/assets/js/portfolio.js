/*
 * Robyho portfolio. Fills the page from content.js and runs the scroll
 * scenes: the hero name zooming through, the summary lighting up word by
 * word, the projects riding sideways, cards opening into case studies.
 *
 * Text from content.js only ever goes in as plain text (textContent), never
 * as HTML; the site's Trusted Types policy would refuse HTML anyway.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  root.classList.replace("no-js", "js");

  const data = window.PORTFOLIO;
  if (!data || typeof data !== "object") {
    const note = document.createElement("p");
    note.className = "noscript";
    note.textContent = "content.js did not load. Check it for a missing comma or quote.";
    document.body.prepend(note);
    return;
  }

  // ---------------------------------------------------------------- helpers
  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
  const str = (v) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const list = (v) => (Array.isArray(v) ? v : []);
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const pad = (n) => String(n).padStart(2, "0");

  /** h("p", { class: "x" }, "text", childNode) */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k.startsWith("--")) el.style.setProperty(k, v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) {
      if (c == null || c === "") continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  // Links: https only, or files inside this portfolio. Nothing else is linked.
  function safeUrl(raw) {
    const s = str(raw).trim();
    if (s.startsWith("/portfolio/") && !s.includes("..")) return s;
    try {
      const u = new URL(s);
      return u.protocol === "https:" ? u.href : null;
    } catch {
      return null;
    }
  }

  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const wide = window.matchMedia("(min-width: 900px)");

  // --------------------------------------------------------------- content
  const name = str(data.name) || "Portfolio";
  document.title = `${name} · Portfolio`;
  $$("[data-name]").forEach((el) => (el.textContent = name));
  $("[data-role]").textContent = [str(data.role), str(data.focus)].filter(Boolean).join(" — ");
  $("[data-location]").textContent = str(data.location);
  $("[data-intro]").textContent = str(data.intro);

  // Hero name, one span per letter so each can rise in on its own.
  const heroName = $("#hero-name");
  heroName.textContent = "";
  heroName.setAttribute("aria-label", name);
  Array.from(name).forEach((ch, i) =>
    heroName.append(h("span", { class: "ch", "aria-hidden": "true", "--i": i }, ch === " " ? " " : ch)),
  );

  // Summary, one span per word.
  const summaryText = $("#summary-text");
  const words = str(data.summary).split(/\s+/).filter(Boolean);
  words.forEach((w, i) => {
    summaryText.append(h("span", { class: "w" }, w));
    if (i < words.length - 1) summaryText.append(" ");
  });
  const wordEls = $$(".w", summaryText);

  // Metrics.
  const metricsEl = $("#metrics");
  const metrics = list(data.metrics).slice(0, 4);
  metrics.forEach((m, i) => {
    const value = Number(m.value) || 0;
    const decimals = clamp(Number(m.decimals) || 0, 0, 3);
    const num = h("span", { "data-to": value, "data-dec": decimals }, (0).toFixed(decimals));
    metricsEl.append(
      h("div", { class: "metric", "--i": i }, h("dd", null, str(m.prefix), num, str(m.suffix)), h("dt", null, str(m.label))),
    );
  });
  // <dt> must come before <dd> in a <dl>; swap after building for clean markup.
  $$(".metric", metricsEl).forEach((m) => m.prepend(m.querySelector("dt")));

  // Education.
  const edu = data.education || {};
  $("#education").append(
    h(
      "div",
      null,
      h("h3", { class: "edu-degree" }, str(edu.degree)),
      h("p", { class: "edu-school" }, str(edu.school), edu.dates ? h("span", null, ` · ${str(edu.dates)}`) : null),
    ),
    h(
      "div",
      null,
      h("p", { class: "edu-detail" }, str(edu.detail)),
      h(
        "ul",
        { class: "tags", "aria-label": "Highlights" },
        list(edu.highlights).map((t) => h("li", null, str(t))),
      ),
    ),
  );

  // Projects.
  const projects = list(data.projects);
  const track = $("#projects");
  projects.forEach((p, i) => {
    const button = h(
      "button",
      { type: "button", class: "card-button", "data-index": i, "aria-haspopup": "dialog" },
      h("span", { class: "card-num chrome", "aria-hidden": "true" }, pad(i + 1)),
      h("span", { class: "card-meta" }, h("span", null, str(p.type)), h("span", null, str(p.year))),
      h("span", { class: "card-title" }, str(p.title)),
      h("span", { class: "card-result" }, str(p.result)),
      h("span", { class: "card-open" }, "Read the case", h("i", { "aria-hidden": "true" }, "+")),
    );
    track.append(h("li", { class: "card" }, button));
  });
  $("#rail-total").textContent = pad(projects.length);

  // Experience.
  const expList = $("#experience-list");
  list(data.experience).forEach((x, i) => {
    const bodyId = `exp-${i}`;
    expList.append(
      h(
        "li",
        { class: "exp-item reveal" },
        h(
          "button",
          { type: "button", class: "exp-head", "aria-expanded": i === 0 ? "true" : "false", "aria-controls": bodyId },
          h("span", { class: "exp-idx" }, pad(i + 1)),
          h("span", { class: "exp-role" }, str(x.role)),
          h("span", { class: "exp-org" }, str(x.org)),
          h("span", { class: "exp-dates" }, str(x.dates)),
          h("span", { class: "exp-sign", "aria-hidden": "true" }),
        ),
        h(
          "div",
          { class: "exp-body", id: bodyId },
          h("div", null, h("ul", null, list(x.points).map((pt) => h("li", null, str(pt))))),
        ),
      ),
    );
  });
  expList.addEventListener("click", (e) => {
    const head = e.target.closest(".exp-head");
    if (!head) return;
    head.setAttribute("aria-expanded", head.getAttribute("aria-expanded") === "true" ? "false" : "true");
  });

  // Contact.
  const contact = data.contact || {};
  const heading = $("[data-contact-heading]");
  str(contact.heading)
    .split(/\s+/)
    .filter(Boolean)
    .forEach((w, i, all) => {
      heading.append(h("span", { class: "line" }, h("span", { "--i": i, class: i === all.length - 1 ? "chrome" : null }, w)));
      if (i < all.length - 1) heading.append(" ");
    });
  $("[data-contact-note]").textContent = str(contact.note);

  const email = str(contact.email).trim();
  const mail = $("#contact-mail");
  const copy = $("#contact-copy");
  if (/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(email)) {
    mail.textContent = email;
    mail.href = `mailto:${email}`;
    copy.addEventListener("click", () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(email).then(
        () => {
          copy.textContent = "Copied";
          setTimeout(() => (copy.textContent = "Copy"), 1800);
        },
        () => {},
      );
    });
  } else {
    $(".contact-row").remove();
  }

  const linksEl = $("#contact-links");
  list(contact.links).forEach((l) => {
    const url = safeUrl(l.url);
    if (!url) return;
    const external = !url.startsWith("/portfolio/");
    linksEl.append(
      h(
        "li",
        null,
        h(
          "a",
          { href: url, target: external ? "_blank" : null, rel: external ? "noopener noreferrer" : null },
          str(l.label),
          h("i", { "aria-hidden": "true" }, "↗"),
        ),
      ),
    );
  });
  if (!linksEl.children.length) linksEl.remove();
  $("#year").textContent = new Date().getFullYear();

  // ---------------------------------------------------------- hero fitting
  // The name fills the width of the screen whatever its length.
  function fitHero() {
    heroName.style.setProperty("--fit", "100px");
    const w = heroName.scrollWidth || 1;
    const stage = heroName.parentElement;
    const cs = getComputedStyle(stage);
    const room = (stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 0.98;
    const size = Math.min((room / w) * 100, window.innerHeight * 0.5);
    heroName.style.setProperty("--fit", `${size.toFixed(1)}px`);
  }

  // ---------------------------------------------------------- project rail
  const rail = $("#rail");
  let railOverflow = 0;
  function layoutRail() {
    const pinned = motion.matches && wide.matches && projects.length > 1;
    rail.classList.toggle("is-pinned", pinned);
    if (!pinned) {
      rail.style.removeProperty("--rail-h");
      rail.style.removeProperty("--x");
      return;
    }
    railOverflow = Math.max(0, track.scrollWidth - window.innerWidth);
    rail.style.setProperty("--rail-h", `${Math.round(railOverflow + window.innerHeight)}px`);
  }
  function railHint(p) {
    const n = projects.length;
    $("#rail-count").textContent = pad(Math.min(n, Math.round(p * (n - 1)) + 1));
    rail.style.setProperty("--rail-p", p.toFixed(4));
  }
  track.addEventListener(
    "scroll",
    () => {
      if (rail.classList.contains("is-pinned")) return;
      const max = track.scrollWidth - track.clientWidth;
      railHint(max > 0 ? track.scrollLeft / max : 0);
    },
    { passive: true },
  );

  // Soft light that follows the pointer over a card.
  track.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".card-button");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  });

  // ------------------------------------------------------------ case study
  const dialog = $("#case");
  const panel = $("#case-panel");
  let opener = null;
  const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

  // Transform that makes the panel sit exactly over the card it came from.
  function fromCard(card) {
    const a = card.getBoundingClientRect();
    const b = panel.getBoundingClientRect();
    const dx = a.left + a.width / 2 - (b.left + b.width / 2);
    const dy = a.top + a.height / 2 - (b.top + b.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})`;
  }

  function openCase(i, card) {
    const p = projects[i];
    if (!p) return;
    opener = card;
    $("#case-meta").textContent = [pad(i + 1), str(p.type), str(p.year)].filter(Boolean).join("  ·  ");
    $("#case-title").textContent = str(p.title);
    $("#case-result").textContent = str(p.result);
    const body = $("#case-body");
    body.replaceChildren();
    for (const [label, key] of [
      ["Situation", "situation"],
      ["Approach", "approach"],
      ["Outcome", "outcome"],
    ]) {
      if (p[key]) body.append(h("dt", null, label), h("dd", null, str(p[key])));
    }
    $("#case-tags").replaceChildren(...list(p.tags).map((t) => h("li", null, str(t))));
    panel.scrollTop = 0;

    dialog.showModal();
    root.classList.add("case-lock");
    requestAnimationFrame(() => dialog.classList.add("is-open"));
    if (motion.matches) {
      panel.animate([{ transform: fromCard(card), opacity: 0.6 }, { transform: "none", opacity: 1 }], {
        duration: 700,
        easing: EASE,
      });
    }
  }

  function closeCase() {
    if (!dialog.open || dialog.dataset.closing) return;
    dialog.classList.remove("is-open");
    const done = () => {
      delete dialog.dataset.closing;
      dialog.close();
      root.classList.remove("case-lock");
    };
    if (motion.matches && opener && opener.isConnected) {
      dialog.dataset.closing = "1";
      panel
        .animate([{ transform: "none", opacity: 1 }, { transform: fromCard(opener), opacity: 0 }], {
          duration: 450,
          easing: "cubic-bezier(0.76, 0, 0.24, 1)",
        })
        .finished.then(done, done);
    } else {
      done();
    }
  }

  track.addEventListener("click", (e) => {
    const card = e.target.closest(".card-button");
    if (card) openCase(Number(card.dataset.index), card);
  });
  $("#case-close").addEventListener("click", closeCase);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeCase();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeCase();
  });

  // ------------------------------------------------------------ scroll loop
  const bar = $("#bar");
  const progress = $("#progress");
  const heroStage = $(".hero-stage");
  const summary = $("#about");
  const summaryStage = $(".summary-stage");
  const hero = $("#top");
  const tones = $$("[data-tone]");
  const navLinks = $$(".bar-nav a");
  const themeMeta = $('meta[name="theme-color"]');
  let lastY = window.scrollY;
  let ticking = false;
  let countedUp = false;

  // How far through a tall section the screen has travelled, 0 to 1.
  function through(el) {
    const r = el.getBoundingClientRect();
    const run = r.height - window.innerHeight;
    return run > 0 ? clamp(-r.top / run) : r.top <= 0 ? 1 : 0;
  }

  function countUp() {
    if (countedUp) return;
    countedUp = true;
    metricsEl.classList.add("in");
    for (const el of $$("[data-to]", metricsEl)) {
      const to = Number(el.dataset.to);
      const dec = Number(el.dataset.dec);
      if (!motion.matches) {
        el.textContent = to.toFixed(dec);
        continue;
      }
      const start = performance.now();
      const step = (now) => {
        const t = clamp((now - start) / 1600);
        el.textContent = (to * (1 - Math.pow(1 - t, 4))).toFixed(dec);
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }

  function frame() {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    progress.style.setProperty("--progress", max > 0 ? (y / max).toFixed(4) : "0");

    // Bar: clear over the hero, frosted after; tucks away while reading down.
    const heroEnd = hero.offsetHeight - vh;
    bar.classList.toggle("is-solid", y > heroEnd * 0.6);
    bar.classList.toggle("is-hidden", y > heroEnd && y > lastY + 2 && !root.classList.contains("case-lock"));
    if (y < lastY - 2 || y <= heroEnd) bar.classList.remove("is-hidden");
    lastY = y;

    if (motion.matches) {
      heroStage.style.setProperty("--p", through(hero).toFixed(4));
      const sp = through(summary);
      const lit = Math.round(wordEls.length * clamp((sp - 0.04) / 0.62));
      wordEls.forEach((w, i) => w.classList.toggle("lit", i < lit));
      if (sp > 0.7) countUp();
      summaryStage.style.setProperty("--p", sp.toFixed(4));

      if (rail.classList.contains("is-pinned")) {
        const rp = through(rail);
        rail.style.setProperty("--x", (rp * railOverflow).toFixed(1));
        railHint(rp);
      }
    }

    // Tone of whichever section crosses the middle of the screen.
    const mid = vh / 2;
    for (const s of tones) {
      const r = s.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) {
        if (root.dataset.tone !== s.dataset.tone) {
          root.dataset.tone = s.dataset.tone;
          themeMeta.content = s.dataset.tone === "light" ? "#F3F3F1" : "#0E0F11";
        }
        break;
      }
    }

    // Current section in the bar.
    let current = null;
    for (const a of navLinks) {
      const target = document.getElementById(a.hash.slice(1));
      if (target) {
        const r = target.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) current = a;
      }
    }
    navLinks.forEach((a) => (a === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  }

  function requestFrame() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(frame);
    }
  }

  // ---------------------------------------------------------------- reveal
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.05 },
  );
  $$(".reveal, .contact-title").forEach((el) => io.observe(el));

  // --------------------------------------------------------------- startup
  function layout() {
    fitHero();
    layoutRail();
    if (!motion.matches) {
      $$(".reveal, .contact-title").forEach((el) => el.classList.add("in"));
      wordEls.forEach((w) => w.classList.add("lit"));
      countUp();
    }
    requestFrame();
  }

  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", layout);
  motion.addEventListener("change", layout);
  wide.addEventListener("change", layout);
  layout();
  railHint(0);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    layout();
    requestAnimationFrame(() => root.classList.add("is-ready"));
  });
})();
