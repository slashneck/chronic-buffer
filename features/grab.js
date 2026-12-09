// media grabber: collects every picture + video the page has loaded (or links to), biggest version where the page offers one.
// runs once when u press the button, returns the list to buffer. nothing is downloaded until u pick.
(() => {
  const seen = new Map(), abs = u => { try { return new URL(u, location.href).href; } catch { return null; } };
  const add = (url, type, w = 0, h = 0, alt = "") => {
    url = abs(url); if (!url || url.startsWith("data:image/svg") || /^(javascript|about):/.test(url)) return;
    if (url.startsWith("data:") && url.length < 3000) return; // tiny inline icons/spacers
    const old = seen.get(url); if (old) { old.w = Math.max(old.w, w); old.h = Math.max(old.h, h); return; }
    seen.set(url, { url, type, w, h, alt: (alt || "").slice(0, 80) });
  };
  const biggest = el => { const ss = el.getAttribute("srcset") || el.getAttribute("data-srcset"); if (!ss) return null;
    let best = null, bw = 0; ss.split(",").forEach(p => { const [u, d] = p.trim().split(/\s+/); const n = parseFloat(d) || 1; if (n >= bw) { bw = n; best = u; } }); return best; };
  document.querySelectorAll("img").forEach(i => { const u = biggest(i) || i.currentSrc || i.src || i.dataset.src || i.dataset.original; if (u) add(u, "img", i.naturalWidth, i.naturalHeight, i.alt); });
  document.querySelectorAll("picture source[srcset]").forEach(s => { const u = biggest(s); if (u) add(u, "img"); });
  document.querySelectorAll("video").forEach(v => { const u = v.currentSrc || v.src || v.querySelector("source")?.src; if (u) add(u, u.startsWith("blob:") ? "stream" : "video", v.videoWidth, v.videoHeight); if (v.poster) add(v.poster, "img"); });
  document.querySelectorAll("a[href]").forEach(a => { if (/\.(jpe?g|png|gif|webp|avif|bmp|mp4|webm|mov|m4v)(\?|#|$)/i.test(a.href)) add(a.href, /\.(mp4|webm|mov|m4v)/i.test(a.href) ? "video" : "img"); });
  document.querySelectorAll("*").forEach(e => { const bg = getComputedStyle(e).backgroundImage; if (bg && bg !== "none") for (const m of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)) add(m[1], "img", e.offsetWidth, e.offsetHeight); });
  document.querySelectorAll('meta[property="og:image"], meta[property="og:video"], meta[name="twitter:image"]').forEach(m => add(m.content, /video/.test(m.getAttribute("property") || "") ? "video" : "img"));
  return { page: location.href, title: document.title, items: [...seen.values()] };
})();
