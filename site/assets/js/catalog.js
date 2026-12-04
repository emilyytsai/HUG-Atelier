/* HUG Atelier: reads products.js into a clean collection and notes anything
   that looks wrong. Shared by the page (app.js) and by
   tools/check-products.mjs, so both always agree. No page access here. */
(function (root) {
  "use strict";

  const DEFAULT_BADGES = ["Luxury-Grade Silver", "Organic Shape", "Freshwater Pearls"];
  const PIECE_KEYS = ["name", "images", "image", "alt", "ref", "badges", "price", "hidden", "id", "orbit", "category", "collection", "sold"];
  const SETTING_KEYS = ["autoRotateSeconds", "photoSeconds", "idleReturnSeconds", "zoom"];
  const PHOTO = /^assets\/products\/(?:[^/]+\/)*[^/]+\.(?:webp|avif|jpe?g|png)$/i;

  // "Did you mean": typos in field names would otherwise be ignored silently.
  function distance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  }

  // A plain, deterministic hash (cyrb53): the same id always lands on the
  // same number, so the shelf order below is fixed across visits without
  // storing it anywhere.
  function hashId(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  // A fixed-but-shuffled order, stable across visits (seeded by each item's
  // own id, never Math.random), with the few priciest items pulled into the
  // middle so the shelf never opens on its cheapest handful.
  const shuffleKey = (id) => hashId(`hug-shelf-${id}`);
  function arrangeCentered(items, price, id, center) {
    const shuffled = (list) => list.slice().sort((a, b) => shuffleKey(id(a)) - shuffleKey(id(b)));
    if (items.length <= center) return shuffled(items);
    const top = items
      .slice()
      .sort((a, b) => price(b) - price(a))
      .slice(0, center);
    const topIds = new Set(top.map(id));
    const rest = shuffled(items.filter((it) => !topIds.has(id(it))));
    const mid = Math.floor(rest.length / 2);
    return [...rest.slice(0, mid), ...top, ...rest.slice(mid)];
  }

  function readCatalog(source, loadError) {
    // Serious notes mean something will not show; the rest are advice.
    const notes = [];
    const note = (text, serious = false) => notes.push({ text, serious });

    if (!source || typeof source !== "object") {
      note(
        loadError
          ? `products.js has a mistake${loadError.line ? ` near line ${loadError.line}` : ""}: usually a missing comma, bracket or straight quote " ${
              loadError.line
                ? "on that line or just above it"
                : "where you last edited. (Run npm run serve or npm run check-products to see the line number.)"
            } Nothing can show until it is fixed.`
          : "products.js did not load. Check that the file is next to index.html and is named products.js.",
        true,
      );
      source = null;
    }

    const checkKeys = (obj, known, where) => {
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
      Object.keys(obj).forEach((key) => {
        if (known.includes(key)) return;
        const near = known.find((k) => k.toLowerCase() === key.toLowerCase() || distance(k.toLowerCase(), key.toLowerCase()) <= 2);
        note(`${where}: "${key}" is not a known field${near ? `. Did you mean "${near}"?` : ". It is ignored."}`);
      });
    };

    const clampNum = (value, min, max, fallback, label) => {
      if (value === undefined) return fallback;
      const n = typeof value === "string" ? parseFloat(value) : Number(value);
      if (!Number.isFinite(n)) {
        note(`settings: ${label} should be a number, like ${fallback}. Using ${fallback}.`);
        return fallback;
      }
      const kept = Math.min(max, Math.max(min, n));
      if (kept !== n) note(`settings: ${label} goes from ${min} to ${max}. Using ${kept}.`);
      return kept;
    };

    // Long text is cut at a word, with a note, rather than mid-word.
    const cleanText = (value, max, where) => {
      if (typeof value === "number") value = String(value);
      if (typeof value !== "string") return "";
      const text = value.replace(/\s+/g, " ").trim();
      if (text.length <= max) return text;
      const cut = (text.slice(0, max + 1).replace(/\s+\S*$/, "") || text.slice(0, max)).replace(/[\s,;:.\-–—]+$/, "");
      if (where) note(`${where} is longer than ${max} characters and was shortened to "${cut}".`);
      return cut;
    };

    // A badge is plain text, or { label, at: [across, down] } pointing at a
    // spot on the main photo, both from 0 to 1.
    const cleanBadges = (value, where) => {
      if (value === undefined || value === null) return null;
      if (typeof value === "string") value = value.split(",");
      if (!Array.isArray(value)) {
        note(`${where}: badges should be a list like ["Luxury-Grade Silver", "Organic Shape"]. Using the default badges.`);
        return null;
      }
      const list = value
        .map((b) => {
          const label = cleanText(typeof b === "string" ? b : b && b.label, 40, `${where}: the badge`);
          if (!label) return null;
          let at = null;
          if (b && typeof b === "object" && b.at !== undefined) {
            const ok = Array.isArray(b.at) && b.at.length >= 2 && b.at.slice(0, 2).every((n) => Number.isFinite(Number(n)));
            if (!ok) note(`${where}: badge "${label}" has an "at" that is not [across, down], like [0.5, 0.2].`);
            else {
              const [x, y] = b.at.slice(0, 2).map(Number);
              if (x < 0 || x > 1 || y < 0 || y > 1) note(`${where}: badge "${label}": "at" numbers go from 0 to 1, like [0.5, 0.2].`);
              at = Object.freeze([Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
            }
          }
          return Object.freeze({ label, at });
        })
        .filter(Boolean);
      if (list.length > 8) note(`${where}: only the first 8 badges are shown.`);
      return list.slice(0, 8);
    };

    const slugify = (value) =>
      cleanText(value, 80)
        .replace(/[đĐ]/g, "d")
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "piece";

    // Photos must be image files inside assets/products/. Common slips are
    // forgiven (a bare file name, "./", "site/"); anything else (other sites,
    // data:, "..", odd characters) is refused before it reaches the page.
    const safeSrc = (value) => {
      if (typeof value !== "string") return null;
      let s = value.trim().replace(/^\.\//, "").replace(/^\/+/, "").replace(/^site\//, "");
      if (s && !s.includes("/")) s = `assets/products/${s}`;
      if (!s || s.length > 300 || /[\u0000-\u001f\u007f\\?#%"'<>`]/.test(s)) return null;
      if (s.split("/").some((part) => part === ".." || part === ".")) return null;
      return PHOTO.test(s) ? s : null;
    };

    if (source) checkKeys(source, ["settings", "defaultBadges", "categories", "pieces"], "products.js");
    const s = (source && source.settings) || {};
    checkKeys(s, SETTING_KEYS, "settings");
    const settings = Object.freeze({
      rotateMs: clampNum(s.autoRotateSeconds, 2, 60, 4, "autoRotateSeconds") * 1000,
      // 0 keeps the piece view on the main photo; otherwise 2 to 60 seconds.
      photoMs: [0, "0"].includes(s.photoSeconds) ? 0 : clampNum(s.photoSeconds, 2, 60, 4, "photoSeconds") * 1000,
      idleMs: clampNum(s.idleReturnSeconds, 0, 3600, 90, "idleReturnSeconds") * 1000,
      zoom: clampNum(s.zoom, 1.2, 4, 2, "zoom"),
    });

    // Categories: one carousel each, in this order, below the main carousel.
    const categories = [];
    const catByKey = new Map();
    const rawCats = source && source.categories;
    if (rawCats !== undefined && !Array.isArray(rawCats)) note('products.js: categories should be a list like ["Rings", "Earrings"].');
    (Array.isArray(rawCats) ? rawCats : []).forEach((c) => {
      const label = cleanText(c, 40, "A category name");
      const key = slugify(label);
      if (!label || catByKey.has(key)) return;
      const cat = { id: key, label, pieces: [] };
      catByKey.set(key, cat);
      categories.push(cat);
    });

    // Collections: pieces that share a design across jewelry types (a ring,
    // its earrings, its pendant), grouped by name, in the order each name is
    // first seen. Unlike categories, there is no list to declare up front.
    const collections = [];
    const collByKey = new Map();

    const pieces = [];
    const seen = new Set();
    const fallback = cleanBadges(source && source.defaultBadges, "defaultBadges") || cleanBadges(DEFAULT_BADGES, "");
    if (source && !Array.isArray(source.pieces)) note("products.js: pieces should be a list: pieces: [ { ... }, { ... }, ]", true);

    ((source && Array.isArray(source.pieces) && source.pieces) || []).forEach((p, n) => {
      const where = `Piece ${n + 1}${p && typeof p.name === "string" && p.name.trim() ? ` ("${p.name.trim()}")` : ""}`;
      if (!p || typeof p !== "object" || Array.isArray(p)) return note(`${where} is not a { ... } block. Skipped.`, true);
      if (p.hidden === true) return;
      checkKeys(p, PIECE_KEYS, where);
      if (p.hidden !== undefined && typeof p.hidden !== "boolean") note(`${where}: hidden should be true or false, without quotes.`);
      if (p.hidden === "true") return;

      const name = cleanText(p.name, 90, `${where}: the name`);
      if (!name) return note(`${where} has no name. Skipped.`, true);
      if (name.length > 40) note(`${where}: the name is ${name.length} characters and will wrap onto several lines. Under 30 reads best.`);

      let list = Array.isArray(p.images) ? p.images : typeof p.images === "string" ? p.images.split(",") : p.image ? [p.image] : [];
      list = list.filter((src) => !(typeof src === "string" && !src.trim()));
      list.forEach((src) => {
        if (safeSrc(src)) return;
        const text = JSON.stringify(src);
        if (typeof src === "string" && src.includes("\\")) note(`${where}: the photo ${text} uses \\. Use / instead, like "assets/products/name.webp".`, true);
        else note(`${where}: the photo ${text} was skipped. Photos are .webp, .jpg, .png or .avif files in assets/products/, written like "assets/products/name.webp".`, true);
      });
      const images = list.map(safeSrc).filter(Boolean);
      if (images.length > 12) note(`${where}: only the first 12 photos are shown.`);
      if (!images.length) return note(`${where} has no usable photo. Skipped.`, true);

      let id = slugify(p.id || name);
      for (let k = 2; seen.has(id); k++) id = `${slugify(p.id || name)}-${k}`;
      seen.add(id);
      const ref = typeof p.ref === "number" ? `Nº ${String(p.ref).padStart(3, "0")}` : cleanText(p.ref, 40, `${where}: ref`);

      // Optional light orbit: frames of the same photo with the light moving
      // around the piece. files names the frames with ## for the number.
      let orbit = null;
      if (p.orbit !== undefined) {
        const o = p.orbit || {};
        const frames = Math.round(Number(o.frames));
        const files = typeof o.files === "string" ? o.files : "";
        if (!Number.isFinite(frames) || frames < 2 || frames > 72 || !files.includes("##")) {
          note(`${where}: orbit should look like { frames: 24, files: "assets/products/name-orbit-##.webp" }. Ignored.`);
        } else {
          const list = Array.from({ length: frames }, (_, f) => safeSrc(files.replace("##", String(f).padStart(2, "0"))));
          if (list.every(Boolean)) orbit = Object.freeze(list);
          else note(`${where}: the orbit files ${JSON.stringify(files)} are not usable photo paths. Ignored.`);
        }
      }
      let category = null;
      if (p.category !== undefined) {
        const label = cleanText(p.category, 40);
        category = catByKey.get(slugify(label)) || null;
        if (!category) {
          const names = categories.map((c) => c.label).join(", ");
          note(`${where}: category "${label}" is not in the categories list${names ? ` (${names})` : ""}.`);
        }
      }
      if (category) category.pieces.push(pieces.length);

      let collection = null;
      if (p.collection !== undefined) {
        const label = cleanText(p.collection, 60, `${where}: collection`);
        if (label) {
          const key = slugify(label);
          collection = collByKey.get(key);
          if (!collection) {
            // The grouping name is "Sun Blossom"; its title on screen reads
            // "Sun Blossom Collection".
            collection = { id: key, label: `${label} Collection`, pieces: [] };
            collByKey.set(key, collection);
            collections.push(collection);
          }
        }
      }
      if (collection) collection.pieces.push(pieces.length);

      // Price in whole dollars. Optional: a piece with no price just shows none.
      let price = null;
      if (p.price !== undefined) {
        const n = typeof p.price === "string" ? parseFloat(p.price) : Number(p.price);
        if (!Number.isFinite(n) || n < 0) note(`${where}: price should be a positive number, like 120. Ignored.`);
        else price = Math.round(n);
      }

      pieces.push(
        Object.freeze({
          id,
          name,
          ref,
          alt: cleanText(p.alt, 240, `${where}: alt`) || name,
          images: Object.freeze(images.slice(0, 12)),
          badges: Object.freeze(cleanBadges(p.badges, where) ?? fallback),
          price,
          orbit,
          category: category ? category.id : null,
          collection: collection ? collection.id : null,
          sold: p.sold === true,
        }),
      );
    });

    const priceOfPiece = (i) => pieces[i].price ?? -Infinity;

    // Each row: the shelf order above, applied to that category's own pieces.
    categories.forEach((c) => {
      if (!c.pieces.length) note(`Category "${c.label}" has no pieces yet, so its carousel is not shown.`);
      const order = arrangeCentered(c.pieces, priceOfPiece, (i) => pieces[i].id, 3);
      c.pieces.splice(0, c.pieces.length, ...order);
      Object.freeze(c.pieces);
      Object.freeze(c);
    });

    collections.forEach((c) => {
      if (c.pieces.length < 2) note(`Collection "${c.label}" has only one piece. Add another piece with the same collection name, or remove it.`);
      Object.freeze(c.pieces);
      Object.freeze(c);
    });
    // A collection's price, for ranking, is its priciest piece (the ring,
    // say, next to its cheaper earrings and pendant).
    const priceOfCollection = (c) => Math.max(...c.pieces.map(priceOfPiece));
    const orderedCollections = arrangeCentered(collections, priceOfCollection, (c) => c.id, 3);

    // The main carousel: the 5 priciest collections and the 6 priciest
    // pieces that aren't part of one, the single priciest of those 11
    // front and centre, the next two flanking it, the rest shelved in a
    // fixed shuffle between them.
    const standalone = pieces.map((_, i) => i).filter((i) => !pieces[i].collection);
    const topCollections = orderedCollections
      .map((c, ci) => ({ type: "collection", ci, price: priceOfCollection(c), key: `collection:${c.id}` }))
      // Iris is held out of the main carousel; it still has its own card in
      // the Collections row.
      .filter((e) => orderedCollections[e.ci].id !== "iris")
      .sort((a, b) => b.price - a.price)
      .slice(0, 5);
    const topPieces = standalone
      .map((i) => ({ type: "piece", i, price: priceOfPiece(i), key: `piece:${pieces[i].id}` }))
      .sort((a, b) => b.price - a.price)
      .slice(0, 6);
    const heroCandidates = [...topCollections, ...topPieces];
    const arranged =
      heroCandidates.length <= 3
        ? heroCandidates.slice().sort((a, b) => b.price - a.price)
        : (() => {
            const ranked = heroCandidates.slice().sort((a, b) => b.price - a.price);
            const [first, second, third] = ranked;
            const picked = new Set([first, second, third].map((e) => e.key));
            const rest = heroCandidates
              .filter((e) => !picked.has(e.key))
              .sort((a, b) => shuffleKey(a.key) - shuffleKey(b.key));
            return [first, second, ...rest, third];
          })();
    const hero = arranged.map(({ type, ci, i }) => (type === "collection" ? { type, ci } : { type, i }));

    return {
      settings,
      pieces: Object.freeze(pieces),
      hero: Object.freeze(hero),
      categories: Object.freeze(categories.filter((c) => c.pieces.length)),
      collections: Object.freeze(orderedCollections),
      notes,
    };
  }

  root.HUG_readCatalog = readCatalog;
})(typeof window !== "undefined" ? window : globalThis);
