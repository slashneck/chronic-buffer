// Buffer feature: turns on the browser's own video controls on Instagram videos (on instagram.com and on embeds),
// lifts the video above instagram's click-catching layers so the controls can be used. sound stays on instagram's own button.
(() => {
  const DEF = { igcontrols: true };
  let cfg = { ...DEF };
  let gesture = 0; // last time the user clicked or pressed a key anywhere
  let held = false; // mouse button is down (dragging a slider counts as "you" the whole time)
  addEventListener("pointerdown", () => { held = true; gesture = Date.now(); }, true);
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { held = false; gesture = Date.now(); }, true);
  addEventListener("wheel", () => { gesture = Date.now(); }, true);
  addEventListener("keydown", () => { gesture = Date.now(); }, true);

  function attach(v) {
    if (v.dataset.buf) return; v.dataset.buf = 1;
    v.controls = true;
    v.classList.add("buf-v");
    // instagram puts invisible layers on top of the video that eat clicks. pass clicks through them.
    let el = v; const box = postBox(v);
    for (let i = 0; i < 4 && el.parentElement && box.contains(el.parentElement); i++) {
      el = el.parentElement;
      for (const sib of el.children) if (sib !== v && !sib.contains(v) && sib.tagName !== "VIDEO") { sib.classList.add("buf-pass"); (v._bufPassed || (v._bufPassed = new Set())).add(sib); }
    }
    // tell the page around an embedded post when the video plays/stops, so sites like chronic wi-fi can pause their music
    if (window !== top) for (const ev of ["play", "pause", "ended"]) v.addEventListener(ev, () => parent.postMessage({ src: "buffer", ev }, "*"));
    // always replay: loop it, and if insta still ends it, start over ourselves (no "watch again" wall)
    v.loop = true;
    v.addEventListener("ended", () => { v.currentTime = 0; v.play().catch(() => {}); v.controls = true; });
    // instagram sometimes turns controls back off
    new MutationObserver(() => { if (cfg.igcontrols && !v.controls) v.controls = true; }).observe(v, { attributes: true, attributeFilter: ["controls"] });
  }

  // the bottom strip of a video is where the browser draws its controls
  const ZONE = 56;
  const videoAt = (x, y) => [...document.querySelectorAll("video.buf-v")].find(v => {
    const r = v.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
  const inZone = (v, y) => y >= v.getBoundingClientRect().bottom - ZONE;
  // the post itself: the closest wrapper around the video that's still about the video's size.
  // only layers inside it are ever made click-through, so the sidebar, menus and popups never are.
  const postBox = v => {
    const r = v.getBoundingClientRect(); let box = v.parentElement || v;
    for (let p = box.parentElement; p && p !== document.body; p = p.parentElement) {
      const q = p.getBoundingClientRect();
      if (q.width > r.width * 1.4 + 40 || q.height > r.height * 1.5 + 80) break;
      box = p;
    }
    return box;
  };
  // chrome's player goes fullscreen on double click. don't: a double click belongs to instagram (like the post).
  addEventListener("dblclick", e => { if (cfg.igcontrols && e.target instanceof HTMLVideoElement && e.target.classList.contains("buf-v")) e.preventDefault(); }, true);
  // instagram's own sound button + its volume slider live in the bottom-right corner. that corner stays instagram's.
  const CORNER_W = 64, CORNER_H = 170;
  const inCorner = (v, x, y) => { const r = v.getBoundingClientRect(); return x > r.right - CORNER_W && y > r.bottom - CORNER_H; };
  // links + buttons instagram draws on top of the video (on reels: the name, caption, audio, follow) stay instagram's.
  // found by position, because the layers they sit in may already be click-through.
  const CLICKY = 'a[href], button, [role="button"], [role="link"]';
  const linkAt = (v, x, y) => [...postBox(v).querySelectorAll(CLICKY)].find(el => {
    if (el.contains(v) || el === v) return false;
    const r = el.getBoundingClientRect(), vr = v.getBoundingClientRect();
    // a "button" covering most of the video is instagram's tap-to-pause layer, not a link
    if (r.width * r.height > vr.width * vr.height * 0.4) return false;
    return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
  // hand the spot back to instagram: undo click-through + drop the video below its layers again
  const giveBack = v => { (v._bufPassed || new Set()).forEach(el => el.classList.remove("buf-pass")); v.classList.add("buf-down"); };
  // 1) whatever instagram stacks on top of a video gets click-through while the mouse is over it, except in that corner
  addEventListener("pointermove", e => {
    if (!cfg.igcontrols) return;
    const v = videoAt(e.clientX, e.clientY); if (!v) return;
    const passed = v._bufPassed || (v._bufPassed = new Set());
    if (inCorner(v, e.clientX, e.clientY) || linkAt(v, e.clientX, e.clientY)) return giveBack(v);
    v.classList.remove("buf-down");
    passed.forEach(el => el.classList.add("buf-pass"));
    const box = postBox(v);
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (el === v) break;
      if (box.contains(el) && !el.contains(v)) { el.classList.add("buf-pass"); passed.add(el); }
    }
  }, true);
  // 2) clicks in the controls strip never reach instagram's own handlers (which would just pause)
  for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick", "touchstart", "touchend"]) {
    addEventListener(t, e => {
      if (!cfg.igcontrols) return;
      const pt = e.changedTouches ? e.changedTouches[0] : e;
      const v = e.target.closest?.("video.buf-v") || videoAt(pt.clientX, pt.clientY);
      if (v && inZone(v, pt.clientY) && !inCorner(v, pt.clientX, pt.clientY) && !v.classList.contains("buf-down")) { gesture = Date.now(); e.stopImmediatePropagation(); }
    }, true);
  }

  const scan = () => cfg.igcontrols && document.querySelectorAll("video").forEach(attach);
  chrome.storage.sync.get(DEF, got => {
    cfg = { ...DEF, ...got }; document.documentElement.dataset.bufOn = cfg.igcontrols ? "1" : "0"; scan();
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  });
  chrome.storage.onChanged.addListener(ch => {
    for (const k in ch) cfg[k] = ch[k].newValue;
    if ("igcontrols" in ch) {
      document.documentElement.classList.toggle("buf-off", !cfg.igcontrols);
      document.documentElement.dataset.bufOn = cfg.igcontrols ? "1" : "0";
      document.querySelectorAll("video.buf-v").forEach(v => { v.controls = cfg.igcontrols; });
      scan();
    }
  });
})();
