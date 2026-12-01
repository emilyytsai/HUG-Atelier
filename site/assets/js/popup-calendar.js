/*
 * Pop-up shop hours. A floating calendar button opens a panel showing two weeks
 * of the Titan Student Union pop-up as open or closed days, with the open hours.
 * The schedule is read off the shop calendar and flattened to open/closed here;
 * no staffing or coverage detail is shown. The panel opens on its own once the
 * page has loaded, and the button reopens it.
 *
 * CSP here is strict (script-src 'self', Trusted Types), so the DOM is built with
 * createElement and textContent only, never innerHTML, and nothing runs inline.
 */
(() => {
  "use strict";

  const fab = document.getElementById("hours-fab");
  const dialog = document.getElementById("hours-dialog");
  const weeksBox = document.getElementById("hours-weeks");
  if (!fab || !dialog || !weeksBox) return;

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Two Sunday-to-Saturday weeks covering the pop-up. Each day carries the actual
  // open windows read off the shop calendar's coverage (uncovered and cancelled
  // blocks dropped, overlaps merged, no names). An empty list means closed.
  const schedule = [
    { date: "2026-11-29", open: [] },
    { date: "2026-11-30", open: ["9 – 11:30 AM", "1 – 5 PM"] },
    { date: "2026-12-01", open: [] },
    { date: "2026-12-02", open: ["9 – 11:30 AM", "2:30 – 7 PM"] },
    { date: "2026-12-03", open: ["9 AM – 3 PM"] },
    { date: "2026-12-04", open: ["9 AM – 4 PM"] },
    { date: "2026-12-05", open: [] },
    { date: "2026-12-06", open: [] },
    { date: "2026-12-07", open: ["9 – 11:30 AM", "1 – 5 PM"] },
    { date: "2026-12-08", open: ["9 AM – 7 PM"] },
    { date: "2026-12-09", open: ["9 – 11:30 AM", "2:30 – 7 PM"] },
    { date: "2026-12-10", open: ["9 AM – 7 PM"] },
    { date: "2026-12-11", open: ["9 AM – 4 PM"] },
    { date: "2026-12-12", open: [] },
  ];

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const pad = (x) => String(x).padStart(2, "0");
  const todayISO = (() => {
    const n = new Date();
    return n.getFullYear() + "-" + pad(n.getMonth() + 1) + "-" + pad(n.getDate());
  })();

  const parse = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const label = (iso) => {
    const [, m, d] = iso.split("-").map(Number);
    return MONTHS[m - 1] + " " + d;
  };

  function dayCell(day) {
    const dt = parse(day.date);
    const open = day.open.length > 0;
    const cell = document.createElement("div");
    cell.className = "hours-day " + (open ? "is-open" : "is-closed");
    if (day.date === todayISO) cell.classList.add("is-today");

    const head = document.createElement("div");
    head.className = "hours-day-head";
    const dow = document.createElement("span");
    dow.className = "hours-dow";
    dow.textContent = DOW[dt.getDay()];
    const num = document.createElement("span");
    num.className = "hours-date";
    num.textContent = String(dt.getDate());
    head.append(dow, num);

    const info = document.createElement("div");
    info.className = "hours-day-info";
    const status = document.createElement("span");
    status.className = "hours-status";
    status.textContent = open ? "Open" : "Closed";
    info.appendChild(status);
    day.open.forEach((span) => {
      const time = document.createElement("span");
      time.className = "hours-time";
      time.textContent = span;
      info.appendChild(time);
    });

    cell.append(head, info);
    return cell;
  }

  function build() {
    for (let i = 0; i < schedule.length; i += 7) {
      const chunk = schedule.slice(i, i + 7);
      const week = document.createElement("section");
      week.className = "hours-week";

      const range = document.createElement("p");
      range.className = "hours-week-range";
      range.textContent = label(chunk[0].date) + " – " + label(chunk[chunk.length - 1].date);
      week.appendChild(range);

      const grid = document.createElement("div");
      grid.className = "hours-grid";
      chunk.forEach((day) => grid.appendChild(dayCell(day)));
      week.appendChild(grid);

      weeksBox.appendChild(week);
    }
  }

  // ---------------------------------------------------------------- open/close
  let lastFocus = null;

  function focusable() {
    return Array.from(dialog.querySelectorAll("button:not([disabled])")).filter((el) => el.offsetParent !== null);
  }

  function open() {
    if (!dialog.hidden) return;
    lastFocus = document.activeElement;
    dialog.hidden = false;
    document.body.classList.add("hours-locked");
    fab.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => dialog.classList.add("is-open"));
    const close = document.getElementById("hours-close");
    if (close) close.focus();
  }

  function close() {
    if (dialog.hidden) return;
    dialog.classList.remove("is-open");
    fab.setAttribute("aria-expanded", "false");
    document.body.classList.remove("hours-locked");
    const finish = () => {
      dialog.hidden = true;
      if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    };
    if (reduce.matches) finish();
    else setTimeout(finish, 360);
  }

  // Keep the keyboard inside the open panel.
  dialog.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const items = focusable();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  fab.addEventListener("click", () => (dialog.hidden ? open() : close()));
  dialog.querySelectorAll("[data-hours-close]").forEach((el) => el.addEventListener("click", close));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !dialog.hidden) close();
  });

  build();

  // Open on its own once the entrance is done: wait for the loader to clear, then
  // let the logo's entrance play a beat before the panel eases in.
  let opened = false;
  const autoOpen = () => {
    if (opened) return;
    opened = true;
    open();
  };
  const loader = document.getElementById("loader");
  if (loader && !loader.hidden && !loader.classList.contains("is-done")) {
    const obs = new MutationObserver(() => {
      if (loader.hidden || loader.classList.contains("is-done")) {
        obs.disconnect();
        setTimeout(autoOpen, 650);
      }
    });
    obs.observe(loader, { attributes: true, attributeFilter: ["class", "hidden"] });
    setTimeout(() => {
      obs.disconnect();
      autoOpen();
    }, 8000); // a safety net if the loader never reports done
  } else {
    setTimeout(autoOpen, 900);
  }
})();
