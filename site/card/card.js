/* Builds the downloadable contact card and wires the copy button.
   No innerHTML, so it passes the site's Trusted-Types CSP. */
(() => {
  "use strict";

  // One vCard for Roby. Phone in full international form so it saves clean.
  const vcard = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:Ho;Roby;;;",
    "FN:Roby Ho",
    "ORG:HUG Atelier",
    "TEL;TYPE=CELL:+18189438832",
    "EMAIL;TYPE=INTERNET:robyhobusiness@gmail.com",
    "URL:https://hug-atelier.vercel.app",
    "X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/huggesu",
    "NOTE:Instagram @huggesu  ·  Discord hug4",
    "END:VCARD",
    "",
  ].join("\r\n");

  const save = document.getElementById("save");
  if (save) {
    const blob = new Blob([vcard], { type: "text/vcard;charset=utf-8" });
    save.href = URL.createObjectURL(blob);
  }

  // Discord has no tidy link, so the row copies the handle instead.
  const toast = document.getElementById("toast");
  let hide = 0;
  function flash() {
    if (!toast) return;
    toast.hidden = false;
    clearTimeout(hide);
    hide = setTimeout(() => {
      toast.hidden = true;
    }, 1400);
  }
  document.querySelectorAll("[data-copy]").forEach((el) =>
    el.addEventListener("click", async () => {
      const text = el.getAttribute("data-copy");
      try {
        await navigator.clipboard.writeText(text);
        flash();
      } catch (e) {
        /* clipboard blocked: leave the handle on screen to copy by hand */
      }
    }),
  );
})();
