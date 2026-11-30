/*
 * The portrait in the hero opens full size over the blurred page; Esc, the close button
 * or a click anywhere closes it. Same fade as the event photos.
 */
(() => {
  "use strict";

  const open = document.getElementById("photo-open");
  const dialog = document.getElementById("photo");
  if (!open || !dialog) return;
  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let closing = 0;

  function show() {
    if (closing) {
      clearTimeout(closing);
      closing = 0;
      if (dialog.open) dialog.close();
    }
    dialog.showModal();
    root.classList.add("case-lock", "reel-open");
    requestAnimationFrame(() => dialog.classList.add("is-open"));
  }

  function shut() {
    if (!dialog.open || closing) return;
    dialog.classList.remove("is-open");
    root.classList.remove("reel-open");
    closing = setTimeout(
      () => {
        closing = 0;
        dialog.close();
        root.classList.remove("case-lock");
        open.focus({ preventScroll: true });
      },
      still.matches ? 0 : 420,
    );
  }

  open.addEventListener("click", show);
  dialog.addEventListener("click", shut);
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      shut();
    }
  });
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    shut();
  });
})();
