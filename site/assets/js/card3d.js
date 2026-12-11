/*
 * Business-card popup. A floating button opens a 3D render of Roby's card that
 * spins on its own and can be dragged to turn by hand. Front and back are built
 * from the same design as /card. No innerHTML, so it clears the Trusted-Types CSP.
 */
(() => {
  "use strict";

  const fab = document.getElementById("card-fab");
  const dialog = document.getElementById("card-dialog");
  const card = document.getElementById("c3d");
  const stage = dialog && dialog.querySelector(".c3d__stage");
  if (!fab || !dialog || !card || !stage) return;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SPIN = 0.25; // degrees per frame when it turns on its own

  let ry = -22; // turn around the vertical axis
  let rx = 6; // slight tilt for depth
  let raf = 0;
  let open = false;
  let drag = null;
  let lastFocus = null;

  function apply() {
    card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  }

  function frame() {
    if (!open) return;
    if (!drag && !still.matches) ry += SPIN;
    apply();
    raf = requestAnimationFrame(frame);
  }

  function show() {
    if (open) return;
    open = true;
    lastFocus = document.activeElement;
    dialog.hidden = false;
    document.body.classList.add("hours-locked");
    fab.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => dialog.classList.add("is-open"));
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    const close = document.getElementById("card-close");
    if (close) close.focus({ preventScroll: true });
  }

  function hide() {
    if (!open) return;
    open = false;
    dialog.classList.remove("is-open");
    fab.setAttribute("aria-expanded", "false");
    cancelAnimationFrame(raf);
    const finish = () => {
      dialog.hidden = true;
      document.body.classList.remove("hours-locked");
    };
    if (still.matches) finish();
    else setTimeout(finish, 360);
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }

  // Drag to turn the card by hand; it resumes spinning when let go.
  stage.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    ry += (e.clientX - drag.x) * 0.5;
    rx = Math.max(-28, Math.min(28, rx - (e.clientY - drag.y) * 0.3));
    drag.x = e.clientX;
    drag.y = e.clientY;
    apply();
  });
  const release = () => (drag = null);
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);

  fab.addEventListener("click", () => (dialog.hidden ? show() : hide()));
  dialog.querySelectorAll("[data-card-close]").forEach((el) => el.addEventListener("click", hide));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !dialog.hidden) hide();
  });

  apply();
})();
