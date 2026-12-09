// image search, part 1 (in the page): a drop zone that only shows up while u drag an image,
// and the crop box (alt+shift+s or the popup button). the actual search happens in search.html.
(() => {
  if (window.top !== window || window.__bufImg) return; window.__bufImg = 1;
  let zone = null, src = null, hideT;
  const css = `position:fixed;z-index:2147483647;display:flex;align-items:center;justify-content:center;gap:8px;width:170px;height:90px;
    background:#fff7fe;border:3px dashed #d43fd4;box-shadow:4px 4px 0 #000;font:bold 13px "Courier New",monospace;color:#111;border-radius:8px;transition:transform .1s;pointer-events:auto`;
  const send = img => chrome.runtime.sendMessage({ imgSearch: img }).catch(() => {});
  const toData = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });

  function show(x, y){
    if (!zone) {
      zone = document.createElement("div"); zone.style.cssText = css;
      zone.innerHTML = `<img src="${chrome.runtime.getURL("art/s-img.webp")}" style="width:42px;height:42px;pointer-events:none"><span style="pointer-events:none">drop here to<br>search it 🔍</span>`;
      zone.addEventListener("dragover", e => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; zone.style.transform = "scale(1.08) rotate(-2deg)"; });
      zone.addEventListener("dragleave", () => { zone.style.transform = ""; });
      zone.addEventListener("drop", async e => {
        e.preventDefault(); e.stopPropagation(); const dragged = src; hide();
        const file = [...(e.dataTransfer.files || [])].find(f => f.type.startsWith("image/"));
        if (file) return send({ data: await toData(file) });
        const url = dragged || e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
        if (!url) return;
        if (/^https?:/.test(url) && !/^https?:\/\/(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(url)) return send({ url }); // public link: search engines fetch it themselves
        try { send({ data: await toData(await (await fetch(url)).blob()) }); } catch {} // blob: / data: images
      });
      document.documentElement.appendChild(zone);
    }
    // sits near the cursor but out of the way (top-right of it, kept on screen)
    zone.style.left = Math.min(innerWidth - 185, Math.max(8, x + 40)) + "px";
    zone.style.top = Math.min(innerHeight - 105, Math.max(8, y - 120)) + "px";
    clearTimeout(hideT); hideT = setTimeout(hide, 1200);
  }
  function hide(){ zone?.remove(); zone = null; src = null; }

  chrome.storage.sync.get({ imgDrag: true }, c => {
    if (!c.imgDrag) return;
    // what the mouse actually pressed on. on instagram etc. the image sits under see-through overlays + video
    // controls (our own progress bar too), so a drag there is the site's thing, not "i'm dragging this picture".
    let pressed = null, fromHere = false;
    addEventListener("pointerdown", e => { pressed = e.target; }, true);
    addEventListener("dragend", () => { fromHere = false; }, true);
    addEventListener("drop", () => { fromHere = false; }, true);
    addEventListener("dragstart", e => {
      fromHere = true;
      const t = e.target.nodeType === 1 ? e.target : e.target.parentElement;
      if (pressed && pressed.nodeType === 1 && (pressed.closest("input, video, [role=slider], [class*=buf-], [class*=buffer-], [id*=buffer-]") || (pressed.tagName !== "IMG" && pressed.querySelector?.("video")))) return;
      if (pressed && pressed.nodeType === 1 && pressed.tagName !== "IMG" && !pressed.matches("a, picture")) return; // pressed an overlay, not the picture
      // only a real image drag counts: the image itself, or a link that's just wrapping one.
      // (not "anything that has a picture somewhere inside", like youtube's progress bar with its preview)
      const img = t?.tagName === "IMG" ? t : t?.matches?.("a, picture") ? t.querySelector(":scope > img, :scope > picture > img, :scope > * > img") : null;
      if (!img || !(img.currentSrc || img.src)) return;
      setTimeout(() => { if (e.defaultPrevented) return; src = img.currentSrc || img.src; show(e.clientX, e.clientY); }, 0); // site cancelled the drag = no zone
    }, true);
    // image files from the desktop, or images dragged in from another tab/window (links alone don't count)
    addEventListener("dragenter", e => { const dt = e.dataTransfer; if (zone || !dt || fromHere) return; // drags that started on this page went through dragstart already
      const items = [...(dt.items || [])];
      if (items.some(i => i.kind === "file" && i.type.startsWith("image/")) || (items.some(i => i.type === "text/html") && items.some(i => i.type === "text/uri-list") )) show(e.clientX, e.clientY); }, true);
    // it never outstays the drag: no drag movement for a moment, mouse let go, or tab left = gone
    addEventListener("dragover", () => { if (zone) { clearTimeout(hideT); hideT = setTimeout(hide, 800); } }, true);
    addEventListener("dragend", hide, true);
    ["pointerup", "mouseup", "pointerdown", "keydown", "blur"].forEach(ev => addEventListener(ev, () => { if (zone) hide(); }, true));
    document.addEventListener("visibilitychange", () => { if (zone) hide(); });
    addEventListener("drop", e => { if (zone && !zone.contains(e.target)) hide(); }, true);
  });

  // crop: drag a box over anything, it gets screenshotted (only kept for the search) and searched
  function crop(){
    if (document.getElementById("buf-crop")) return;
    const o = document.createElement("div"); o.id = "buf-crop";
    o.style.cssText = "position:fixed;inset:0;z-index:2147483647;cursor:crosshair;background:rgba(20,0,20,.25)";
    o.innerHTML = `<div style="position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#d43fd4;color:#fff;font:bold 13px 'Courier New',monospace;padding:6px 12px;border:2px solid #000;box-shadow:3px 3px 0 #000;pointer-events:none">drag a box around what u wanna search · esc = nvm</div><div id="buf-crop-box" style="position:fixed;border:2px dashed #ffe14d;background:rgba(255,255,255,.12);box-shadow:0 0 0 9999px rgba(20,0,20,.35);display:none"></div>`;
    const box = o.querySelector("#buf-crop-box"); let sx, sy, on = false;
    const end = () => { o.remove(); removeEventListener("keydown", esc, true); };
    const esc = e => { if (e.key === "Escape") { e.preventDefault(); end(); } };
    o.onpointerdown = e => { on = true; sx = e.clientX; sy = e.clientY; box.style.display = "block"; Object.assign(box.style, { left: sx + "px", top: sy + "px", width: 0, height: 0 }); o.style.background = "none"; };
    o.onpointermove = e => { if (!on) return; const x = Math.min(sx, e.clientX), y = Math.min(sy, e.clientY); Object.assign(box.style, { left: x + "px", top: y + "px", width: Math.abs(e.clientX - sx) + "px", height: Math.abs(e.clientY - sy) + "px" }); };
    o.onpointerup = e => {
      if (!on) return; on = false;
      const r = { x: Math.min(sx, e.clientX), y: Math.min(sy, e.clientY), w: Math.abs(e.clientX - sx), h: Math.abs(e.clientY - sy) };
      end(); if (r.w < 8 || r.h < 8) return;
      // wait 2 frames so the overlay is really gone before the screenshot
      requestAnimationFrame(() => requestAnimationFrame(() => chrome.runtime.sendMessage({ cropDone: r, dpr: devicePixelRatio }).catch(() => {})));
    };
    addEventListener("keydown", esc, true);
    document.documentElement.appendChild(o);
  }
  chrome.runtime.onMessage.addListener(m => { if (m && m.crop) crop(); });
})();
