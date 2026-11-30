/*
 * Word highlight on the home descriptor, the ASI and Academics headings and the closing thank-you. Each word starts dim and
 * lights up as the page scrolls (the same scrub as the About statement). On landing, the
 * home descriptor's light first sweeps across every word, then settles back to where the
 * scroll has it. Under reduced motion every word is lit.
 * DOM only: the policy allows no innerHTML.
 */
(() => {
  "use strict";

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const FROM = 0.92; // the text's top at this share of the screen lights the first word
  const TO = 0.5; // its bottom at this share lights the last

  // Wrap every word in a span, keeping any bold keyword wrappers around them.
  function split(text) {
    const words = [];
    const walk = (node) => {
      Array.from(node.childNodes).forEach((ch) => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.append(part);
            } else {
              const w = document.createElement("span");
              w.className = "mo-w";
              w.textContent = part;
              frag.append(w);
              words.push(w);
            }
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) {
          walk(ch);
        }
      });
    };
    walk(text);
    text.classList.add("mo-wh");
    return words;
  }

  function scrub(text, sweep) {
    const words = split(text);
    const N = words.length;
    let shown = -1;
    const paint = (k) => {
      const n = Math.round(k);
      if (n === shown) return;
      shown = n;
      words.forEach((w, i) => w.classList.toggle("is-on", i < n));
    };
    if (still.matches) {
      paint(N);
      return;
    }

    // Where the scroll puts the light, in words.
    const target = () => {
      const r = text.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * FROM;
      const end = vh * TO;
      const t = Math.min(1, Math.max(0, (start - r.top) / Math.max(1, start - end + r.height)));
      return t * N;
    };

    const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
    const UP = 1300;
    const HOLD = 180;
    const DOWN = 900;
    let t0 = 0;
    let k = sweep ? 0 : target();
    paint(k);

    function frame(now) {
      requestAnimationFrame(frame);
      if (!sweep) {
        k += (target() - k) * 0.25;
      } else {
        if (!t0) t0 = now;
        const e = now - t0;
        if (e < UP) {
          k = ease(e / UP) * N; // the sweep across every word
        } else if (e < UP + HOLD) {
          k = N;
        } else if (e < UP + HOLD + DOWN) {
          const p = ease((e - UP - HOLD) / DOWN);
          k = N + (target() - N) * p; // back to where the scroll has it
        } else {
          k += (target() - k) * 0.25; // then it follows the scroll
        }
      }
      paint(k);
    }
    // The home descriptor starts once the hero's entrance has begun.
    if (sweep) setTimeout(() => requestAnimationFrame(frame), 650);
    else requestAnimationFrame(frame);
  }

  const lead = document.querySelector("#top .hero__lead");
  if (lead) scrub(lead, true);
  const asi = document.getElementById("asi-h");
  if (asi) scrub(asi, false);
  const acad = document.getElementById("academics-h");
  if (acad) scrub(acad, false);
  const thanks = document.getElementById("contact-h");
  if (thanks) scrub(thanks, false);
})();
