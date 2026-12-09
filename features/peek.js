// link peek: hover a button or link and buffer shows where it really goes, even when the site hides it.
// links that leave the site get an orange "other site" tag. buttons that only run code say so.
(() => {
  if (window !== top) return;
  let on = false; const h = location.hostname.replace(/^www\./, "");
  const load = () => chrome.storage.sync.get({ peek: false, fpSkip: [] }, c => on = c.peek && !c.fpSkip.some(x => h === x || h.endsWith("." + x))); // "skip this site" = bodyguard off here
  load(); chrome.storage.onChanged.addListener(ch => { if (ch.peek || ch.fpSkip) load(); });
  const tip = document.createElement("div"); tip.id = "buffer-peek";
  tip.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;max-width:420px;font:700 11px/1.3 'Courier New',monospace;background:#fff;color:#000;border:2px solid #000;box-shadow:3px 3px 0 #000;padding:4px 7px;display:none;word-break:break-all";
  let t, cur;
  const target = el => {
    const a = el.closest("a[href], area[href]");
    if (a) { const raw = a.getAttribute("href") || ""; if (/^javascript:|^#$/i.test(raw)) return { code: 1 }; return { url: a.href }; }
    const d = el.closest("[data-href], [data-url], [data-link], [data-target-url]");
    if (d) { const v = d.dataset.href || d.dataset.url || d.dataset.link || d.dataset.targetUrl; try { return { url: new URL(v, location.href).href }; } catch {} }
    const btn = el.closest("button, input[type=submit], input[type=button], [role=button], [role=link], [onclick]");
    if (!btn) return null;
    const oc = btn.getAttribute("onclick") || "", m = oc.match(/(?:location(?:\.href)?\s*=|window\.open\(|location\.(?:assign|replace)\()\s*['"]([^'"]+)['"]/);
    if (m) { try { return { url: new URL(m[1], location.href).href }; } catch {} }
    const f = btn.form || btn.closest("form"); if (f && (btn.type === "submit" || btn.tagName === "BUTTON")) { try { return { url: new URL(f.getAttribute("action") || location.href, location.href).href, form: 1 }; } catch {} }
    return btn.getAttribute("role") === "link" || oc ? { code: 1 } : null;
  };
  addEventListener("mouseover", e => {
    if (!on) return; const el = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (!el || el === cur) return;
    cur = el; clearTimeout(t); tip.style.display = "none";
    const r = target(el); if (!r) return;
    t = setTimeout(() => {
      if (r.code) { tip.innerHTML = "⚙ runs code on this page, no visible link"; tip.style.background = "#fff"; }
      else { let u; try { u = new URL(r.url); } catch { return; }
        if (u.protocol === "mailto:" || u.protocol === "tel:") { tip.textContent = r.url; tip.style.background = "#fff"; }
        else { const other = u.hostname.replace(/^www\./, "") !== location.hostname.replace(/^www\./, "");
          tip.innerHTML = ""; const tag = document.createElement("b"); tag.textContent = other ? "other site → " : (r.form ? "sends form → " : "→ ");
          tag.style.color = other ? "#c45a00" : "#d43fd4"; tip.append(tag, document.createTextNode(u.hostname + (u.pathname.length > 1 ? u.pathname.slice(0, 60) : "")));
          tip.style.background = other ? "#fff1d6" : "#fff"; if (u.protocol === "http:") tip.append(document.createTextNode("  (not encrypted)")); } }
      if (!tip.isConnected) document.documentElement.append(tip);
      tip.style.display = "block"; move(e);
    }, 350);
  }, true);
  const move = e => { if (tip.style.display !== "block") return; const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 6), y = e.clientY + 20 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 20; tip.style.left = x + "px"; tip.style.top = y + "px"; };
  addEventListener("mousemove", move, { passive: true, capture: true });
  addEventListener("mouseout", e => { if (!e.relatedTarget || !cur?.contains(e.relatedTarget)) { clearTimeout(t); tip.style.display = "none"; cur = null; } }, true);
  addEventListener("scroll", () => { tip.style.display = "none"; }, { passive: true, capture: true });
})();
