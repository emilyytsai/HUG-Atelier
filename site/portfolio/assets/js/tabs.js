/*
 * Tabs in the Academics section. Click a tab, or use the arrow keys, Home and End, to
 * show its panel. Only the chosen tab sits in the tab order.
 */
(() => {
  "use strict";

  document.querySelectorAll("[data-tabs]").forEach((box) => {
    const tabs = Array.from(box.querySelectorAll('[role="tab"]'));
    // Every panel takes the height of the tallest, so switching tabs never moves the page.
    const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
    const fit = () => {
      let max = 0;
      box.style.removeProperty("--panels"); // measure each panel at its own height
      panels.forEach((p) => {
        const was = p.hidden;
        p.hidden = false;
        max = Math.max(max, p.offsetHeight);
        p.hidden = was;
      });
      box.style.setProperty("--panels", max + "px");
    };
    fit();
    window.addEventListener("resize", fit);
    if (document.fonts) document.fonts.ready.then(fit);
    const pick = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => pick(t, false));
      t.addEventListener("keydown", (e) => {
        let j = -1;
        if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") j = 0;
        if (e.key === "End") j = tabs.length - 1;
        if (j < 0) return;
        e.preventDefault();
        pick(tabs[j], true);
      });
    });
  });
})();
