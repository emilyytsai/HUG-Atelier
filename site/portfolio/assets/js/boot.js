/* Runs in <head> before the first paint (the site's policy allows no inline
   script, so the kit's one-line head hooks live here):
   - m-enter: the hero's words may wait for their entrance, 700 ms at most (m-enter-done);
   - mo-js / mo-safe: the moment loader's marks; after 2.5 s anything a moment has not
     finished is shown. */
(() => {
  const html = document.documentElement;
  html.classList.remove("no-js");
  html.classList.add("js", "mo-js");
  if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
    html.classList.add("m-enter");
  }
  // The 3D view is the default on wide screens (fly.js): hide the flat page until it is built, 1.5 s at most.
  try {
    if (window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)").matches && localStorage.getItem("roby-portfolio-view") !== "flat") {
      html.classList.add("pre-3d");
      setTimeout(() => html.classList.remove("pre-3d"), 1500);
    }
  } catch (e) {}
  setTimeout(() => html.classList.add("m-enter-done"), 700);
  setTimeout(() => html.classList.add("mo-safe"), 2500);
})();
