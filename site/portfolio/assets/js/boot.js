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
  setTimeout(() => html.classList.add("m-enter-done"), 700);
  setTimeout(() => html.classList.add("mo-safe"), 2500);
})();
