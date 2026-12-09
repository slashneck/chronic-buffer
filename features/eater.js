// Buffer feature: page eater. turn it on, hover anything, click it and buffer eats it.
// esc = full (stop), ctrl+z = spit the last thing back out.
(() => {
  if (window !== top) return;
  let on = false, hovered = null, box, tip, toast;
  const eaten = [];
  const NOMS = ["nom", "nom nom", "*chomp*", "mlem", "crunch", "gone", "yum", "burp", "delicious ad", "tasty"];

  const mk = (css) => { const d = document.createElement("div"); d.style.cssText = css; d.dataset.bufferEater = "1"; return d; };
  const ours = el => el && el.closest && el.closest("[data-buffer-eater],#buffer-fx");

  function show(msg) {
    toast = toast || mk("position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;background:#d43fd4;color:#fff;border:2px solid #000;box-shadow:3px 3px 0 #000;font:12px 'Courier New',monospace;padding:6px 10px;pointer-events:none");
    toast.textContent = msg; document.documentElement.append(toast);
  }

  function start() {
    if (on) return; on = true;
    box = mk("position:fixed;z-index:2147483646;pointer-events:none;border:2px dashed #d43fd4;background:#d43fd422;transition:all .06s");
    tip = mk("position:fixed;z-index:2147483647;pointer-events:none;font:bold 11px 'Courier New',monospace;background:#ffe14d;border:1px solid #000;padding:1px 4px");
    document.documentElement.append(box, tip);
    show("buffer is hungry. click stuff to eat it · ctrl+z spits it out · esc when full");
    addEventListener("mousemove", move, true);
    addEventListener("click", eat, true);
    addEventListener("keydown", key, true);
  }
  function stop() {
    if (!on) return; on = false;
    box.remove(); tip.remove();
    removeEventListener("mousemove", move, true);
    removeEventListener("click", eat, true);
    removeEventListener("keydown", key, true);
    show(eaten.length ? `buffer ate ${eaten.length} thing${eaten.length > 1 ? "s" : ""}. refresh to bring it all back` : "buffer wasnt hungry after all");
    setTimeout(() => toast && toast.remove(), 2200);
  }
  function move(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || ours(el) || el === document.documentElement || el === document.body) { hovered = null; box.style.width = "0"; return; }
    hovered = el;
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    tip.textContent = "eat " + el.tagName.toLowerCase() + "?";
    Object.assign(tip.style, { left: e.clientX + 12 + "px", top: e.clientY + 14 + "px" });
  }
  function eat(e) {
    if (ours(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const el = hovered; if (!el) return;
    eaten.push({ el, style: el.getAttribute("style") });
    el.style.transition = "transform .25s ease-in, opacity .25s";
    el.style.transformOrigin = "center";
    el.style.transform = "scale(0) rotate(20deg)";
    el.style.opacity = "0";
    setTimeout(() => el.style.setProperty("display", "none", "important"), 250);
    const n = mk(`position:fixed;left:${e.clientX}px;top:${e.clientY}px;z-index:2147483647;pointer-events:none;font:900 16px Impact,sans-serif;color:#ffe14d;-webkit-text-stroke:1px #000;transition:all .7s;transform:translate(-50%,-50%)`);
    n.textContent = NOMS[Math.random() * NOMS.length | 0];
    document.documentElement.append(n);
    requestAnimationFrame(() => { n.style.transform = "translate(-50%,-180%)"; n.style.opacity = "0"; });
    setTimeout(() => n.remove(), 700);
    hovered = null; box.style.width = "0";
  }
  function key(e) {
    if (e.key === "Escape") { e.preventDefault(); stop(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault(); e.stopImmediatePropagation();
      const last = eaten.pop(); if (!last) return;
      if (last.style == null) last.el.removeAttribute("style"); else last.el.setAttribute("style", last.style);
      show("*spits it back out*");
    }
  }
  chrome.runtime.onMessage.addListener(m => { if (m && m.eat) on ? stop() : start(); });
})();
