/*
 * Business-card popup. A floating button opens a 3D render of Roby's card.
 * The card sits still; a click turns it over with a smooth flip. Front and back
 * are built from the same design as /card. No innerHTML, so it clears the CSP.
 */
(() => {
  "use strict";

  const fab = document.getElementById("card-fab");
  const dialog = document.getElementById("card-dialog");
  const card = document.getElementById("c3d");
  if (!fab || !dialog || !card) return;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let turn = 0; // half-turns so far; each click adds one
  let open = false;
  let lastFocus = null;

  function face() {
    card.style.transform = `rotateY(${turn * 180}deg)`;
  }

  function show() {
    if (open) return;
    open = true;
    lastFocus = document.activeElement;
    dialog.hidden = false;
    document.body.classList.add("hours-locked");
    fab.setAttribute("aria-expanded", "true");
    // Always open showing the front, without animating the reset.
    turn = 0;
    card.classList.add("c3d--instant");
    face();
    void card.offsetWidth; // reflow so the class takes before it's removed
    card.classList.remove("c3d--instant");
    requestAnimationFrame(() => dialog.classList.add("is-open"));
    const close = document.getElementById("card-close");
    if (close) close.focus({ preventScroll: true });
  }

  function hide() {
    if (!open) return;
    open = false;
    dialog.classList.remove("is-open");
    fab.setAttribute("aria-expanded", "false");
    const finish = () => {
      dialog.hidden = true;
      document.body.classList.remove("hours-locked");
    };
    if (still.matches) finish();
    else setTimeout(finish, 360);
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }

  // A click (or tap, or Enter/Space) turns the card to its other side.
  function flip() {
    turn += 1;
    face();
  }
  card.addEventListener("click", flip);
  card.setAttribute("role", "button");
  card.tabIndex = 0;
  card.setAttribute("aria-label", "Flip the card over");
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flip();
    }
  });

  fab.addEventListener("click", () => (dialog.hidden ? show() : hide()));
  dialog.querySelectorAll("[data-card-close]").forEach((el) => el.addEventListener("click", hide));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !dialog.hidden) hide();
  });

  face();
})();
