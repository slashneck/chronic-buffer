// open/closed boxes are remembered
chrome.storage.local.get({ open: [] }, c => {
  document.querySelectorAll("details.box").forEach(d => {
    d.open = c.open.includes(d.dataset.id);
    d.ontoggle = () => chrome.storage.local.set({ open: [...document.querySelectorAll("details.box[open]")].map(x => x.dataset.id) });
  });
});

// little on/off tag on the closed box
const tag = (id, on) => { const t = document.querySelector(`.state[data-for="${id}"]`); if (t) { t.textContent = on ? "on" : "off"; t.classList.toggle("on", on); } };

chrome.storage.sync.get({ igcontrols: true }, c => {
  const box = document.getElementById("igcontrols");
  box.checked = c.igcontrols; tag("igcontrols", c.igcontrols);
  box.onchange = () => { chrome.storage.sync.set({ igcontrols: box.checked }); tag("igcontrols", box.checked); };
});

// preset chips: one pick per row
chrome.storage.sync.get({ trail: "off", click: "off" }, c => {
  const cur = { ...c };
  const fxTag = () => tag("fx", cur.trail !== "off" || cur.click !== "off");
  fxTag();
  document.querySelectorAll('.chips[data-k="trail"], .chips[data-k="click"]').forEach(row => {
    const k = row.dataset.k;
    const mark = v => row.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
    mark(c[k]);
    row.onclick = e => { const b = e.target.closest("button"); if (!b) return; chrome.storage.sync.set({ [k]: b.dataset.v }); cur[k] = b.dataset.v; mark(b.dataset.v); fxTag(); };
  });
});

// page eater: tell the current tab to start eating, then close the popup so u can click the page
document.getElementById("eat").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  chrome.tabs.sendMessage(tab.id, { eat: true }).then(() => window.close()).catch(() => {
    document.getElementById("eat").textContent = "cant eat this page (refresh it or its a browser page)";
  });
};

// tracker snitch line
(async () => {
  const el = document.querySelector("#snitch span"), list = document.getElementById("snitchlist");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let names = null;
  try { names = await chrome.tabs.sendMessage(tab.id, { snitchList: 1 }); } catch {}
  if (!names) { el.textContent = "no snitch check on this page"; return; }
  el.textContent = names.length ? `${names.length} snitch${names.length > 1 ? "es" : ""} on this page` : "no snitches here. clean page";
  names.forEach(n => { const li = document.createElement("li"); li.textContent = n; list.append(li); });
  document.getElementById("snitch").onclick = () => { if (names.length) list.hidden = !list.hidden; };
})();

// ---------- simple on/off switches ----------
const sw = (id, def) => chrome.storage.sync.get({ [id]: def }, c => {
  const box = document.getElementById(id); box.checked = c[id]; tag(id, c[id]);
  box.onchange = () => { chrome.storage.sync.set({ [id]: box.checked }); tag(id, box.checked); };
});
sw("sweep", true); sw("nap", true); sw("imgDrag", true);
chrome.storage.local.get({ sweptN: 0 }, c => { document.getElementById("sweptN").textContent = c.sweptN ? `swept ${c.sweptN} popup${c.sweptN > 1 ? "s" : ""} so far` : ""; });

// ---------- chips for image engine + leave cleaner (same chip rows as cursor fx) ----------
chrome.storage.sync.get({ imgEngine: "google", leave: "off" }, c => {
  ["imgEngine", "leave"].forEach(k => {
    const row = document.querySelector(`.chips[data-k="${k}"]`);
    const mark = v => { row.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v)); if (k === "leave") leaveUi(v); };
    mark(c[k]);
    row.onclick = e => { const b = e.target.closest("button"); if (!b) return; e.stopImmediatePropagation(); chrome.storage.sync.set({ [k]: b.dataset.v }); mark(b.dataset.v); };
  });
});
function leaveUi(v){
  tag("leave", v !== "off");
  document.getElementById("leaveHint").textContent = { off: "does nothing.", auto: "when u leave a site, its cookies + site data get wiped. ur logged out there next time. sites on the keep list stay.", current: "only when u press the button below." }[v];
  document.getElementById("cleanNow").hidden = v === "off"; document.getElementById("keepBox").hidden = v !== "auto";
}

const activeTab = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
const hostOf = t => { try { return /^https?:/.test(t.url) ? new URL(t.url).hostname.replace(/^www\./, "") : null; } catch { return null; } };

// ---------- keep list ----------
function drawKeep(list){
  const ul = document.getElementById("keep"); ul.innerHTML = "";
  list.forEach(h => { const li = document.createElement("li"); li.textContent = h; const x = document.createElement("button"); x.textContent = "✕"; x.title = "remove";
    x.onclick = () => { const n = list.filter(k => k !== h); chrome.storage.sync.set({ keep: n }); drawKeep(n); }; li.append(x); ul.append(li); });
}
chrome.storage.sync.get({ keep: [] }, c => drawKeep(c.keep));
document.getElementById("keepAdd").onclick = async () => { const h = hostOf(await activeTab()); if (!h) return;
  chrome.storage.sync.get({ keep: [] }, c => { if (!c.keep.includes(h)) { c.keep.push(h); chrome.storage.sync.set({ keep: c.keep }); } drawKeep(c.keep); }); };
document.getElementById("cleanNow").onclick = async () => { const b = document.getElementById("cleanNow"); b.textContent = "cleaning...";
  const r = await chrome.runtime.sendMessage({ cleanNow: 1 }); b.textContent = r?.ok ? `🧽 ${r.host} is gone + clean` : "cant clean this page"; };

// ---------- deep clean ----------
// ticks are remembered. everything that would log u out starts unticked.
const DC_DEF = { history: true, downloads: true, cache: true, cacheStorage: true, formData: true, serviceWorkers: true, fileSystems: true, webSQL: true, cookies: false, localStorage: false, indexedDB: false, passwords: false };
chrome.storage.sync.get({ dc: DC_DEF }, c => { const v = { ...DC_DEF, ...c.dc };
  document.querySelectorAll("#dc input").forEach(i => { i.checked = v[i.dataset.k]; i.onchange = () => { v[i.dataset.k] = i.checked; chrome.storage.sync.set({ dc: v }); }; }); });
let askedHistory = true; chrome.storage.local.get({ askedHistory: false }, k => askedHistory = k.askedHistory); // read early: the permission ask must happen right on the click
document.getElementById("qcGo").onclick = async () => {
  const b = document.getElementById("qcGo"), rep = document.getElementById("dcReport");
  const what = Object.fromEntries([...document.querySelectorAll("#dc input")].map(i => [i.dataset.k, i.checked]));
  // history gets wiped either way; the permission is only so buffer can say how many pages. asked once, first time.
  if (what.history && !askedHistory) { askedHistory = true; chrome.storage.local.set({ askedHistory: true }); try { await chrome.permissions.request({ permissions: ["history"] }); } catch {} }
  if (!Object.values(what).some(Boolean)) { b.textContent = "tick something first"; return; }
  if ((what.cookies || what.localStorage || what.indexedDB || what.passwords) && b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "⚠ this logs u out. press again"; return; }
  b.dataset.sure = ""; b.textContent = "scrubbing...";
  const r = await chrome.runtime.sendMessage({ quickClean: { range: document.getElementById("qcRange").value, what } });
  b.textContent = "🧼 deep clean"; rep.hidden = false;
  rep.innerHTML = "<b>✓ cleaned:</b>" + (r?.done || []).map(x => `<span>${x}</span>`).join("");
};

// ---------- tab nap time ----------
document.getElementById("napNow").onclick = async () => { const r = await chrome.runtime.sendMessage({ napNow: 1 });
  document.getElementById("napNow").textContent = r?.n ? `💤 ${r.n} tab${r.n > 1 ? "s" : ""} asleep` : "nothing to put to sleep"; };
document.getElementById("wakeAll").onclick = async () => { const r = await chrome.runtime.sendMessage({ wakeAll: 1 });
  document.getElementById("wakeAll").textContent = r?.n ? `☀️ ${r.n} tab${r.n > 1 ? "s" : ""} awake, timers reset` : "nobody's asleep. timers reset"; };
chrome.storage.sync.get({ napMin: 15 }, c => { const i = document.getElementById("napMin"); i.value = c.napMin;
  i.onchange = () => { const v = Math.min(1440, Math.max(1, Math.round(+i.value) || 15)); i.value = v; chrome.storage.sync.set({ napMin: v }); }; });

// ---------- image search ----------
document.getElementById("imgCrop").onclick = async () => { const t = await activeTab();
  chrome.tabs.sendMessage(t.id, { crop: true }).then(() => window.close()).catch(() => { document.getElementById("imgCrop").textContent = "cant crop here (refresh it or its a browser page)"; }); };
document.getElementById("imgPaste").onclick = async () => {
  const b = document.getElementById("imgPaste");
  if (!(await chrome.permissions.request({ permissions: ["clipboardRead"] }).catch(() => false))) { b.textContent = "buffer needs clipboard access for this"; return; }
  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find(t => t.startsWith("image/"));
      if (type) { const blob = await item.getType(type); const data = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
        chrome.runtime.sendMessage({ imgSearch: { data } }); return window.close(); }
      if (item.types.includes("text/plain")) { const t = (await (await item.getType("text/plain")).text()).trim();
        if (/^https?:\/\/\S+$/.test(t)) { chrome.runtime.sendMessage({ imgSearch: { url: t } }); return window.close(); } }
    }
    b.textContent = "no image copied. copy one first";
  } catch { b.textContent = "couldn't read ur clipboard"; }
};

// ---------- fingerprint: skip this site ----------
(async () => { const h = hostOf(await activeTab()), box = document.getElementById("fpHere");
  if (!h) { box.disabled = true; return; }
  chrome.storage.sync.get({ fpSkip: [] }, c => { box.checked = c.fpSkip.includes(h);
    box.onchange = () => chrome.storage.sync.get({ fpSkip: [] }, d => { const n = d.fpSkip.filter(x => x !== h); if (box.checked) n.push(h); chrome.storage.sync.set({ fpSkip: n }); }); }); })();

// ⚙ all settings
document.getElementById("gear").onclick = () => { chrome.runtime.openOptionsPage(); window.close(); };
addEventListener("dragstart", e => { if (e.target.tagName === "IMG") e.preventDefault(); }); addEventListener("contextmenu", e => { if (e.target.tagName === "IMG") e.preventDefault(); });

// ---------- privacy shield ----------
// webrtc + download check need an extra browser permission. it's asked the first time u switch them on (and only then).
const NEEDS = { webrtc: "privacy", dlCheck: "downloads" };
const SHIELD = { fp: false, linkClean: false, refTrim: false, webrtc: false, phish: false, dlCheck: false, peek: false };
chrome.storage.sync.get(SHIELD, async c => {
  const cur = { ...c }, any = () => tag("guard", Object.values(cur).some(Boolean));
  for (const k of Object.keys(SHIELD)) {
    const box = document.getElementById(k), perm = NEEDS[k];
    const has = perm ? await chrome.permissions.contains({ permissions: [perm] }) : true;
    box.checked = c[k] && has; cur[k] = box.checked;
    box.onchange = () => {
      if (box.checked && perm) {
        // must be asked right inside the click, before anything async
        chrome.permissions.request({ permissions: [perm] }).then(ok => { box.checked = ok; cur[k] = ok; chrome.storage.sync.set({ [k]: ok }); any(); });
        return;
      }
      cur[k] = box.checked; chrome.storage.sync.set({ [k]: box.checked }); any();
    };
  }
  any();
});

// ---------- full page screenshot ----------
async function shot(mode){
  const msg = document.getElementById("shotMsg"), btns = [document.getElementById("shotCopy"), document.getElementById("shotSave")];
  btns.forEach(b => b.disabled = true); msg.textContent = "📸 scrolling + snapping... hands off the page for a sec";
  const r = await chrome.runtime.sendMessage({ fullShot: 1 }).catch(e => ({ err: String(e) }));
  btns.forEach(b => b.disabled = false);
  if (!r?.url) { msg.textContent = "couldn't screenshot this page (browser pages + the web store are off limits)." + (r?.err ? " " + r.err.slice(0, 80) : ""); return; }
  if (mode === "copy") {
    try { const blob = await (await fetch(r.url)).blob(); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); msg.textContent = "✓ copied. paste it anywhere (ctrl+v)." + (r.how && r.how !== "smooth" ? " [" + r.how + "]" : ""); }
    catch { msg.textContent = "copy didn't work here, downloading instead."; mode = "save"; }
  }
  if (mode === "save") {
    const t = await activeTab(), name = (hostOf(t) || "page") + "-" + new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-") + ".png";
    const a = Object.assign(document.createElement("a"), { href: r.url, download: name }); document.body.append(a); a.click(); a.remove();
    msg.textContent = "✓ saved to ur downloads as " + name + (r.how && r.how !== "smooth" ? " [" + r.how + "]" : "");
  }
}
document.getElementById("shotCopy").onclick = () => shot("copy");
document.getElementById("shotSave").onclick = () => shot("save");

document.getElementById("guardMore") && (document.getElementById("guardMore").onclick = e => { e.preventDefault(); chrome.tabs.create({ url: chrome.runtime.getURL("options.html#fp") }); });

// ---------- send to phone ----------
// the qr code is made right here in the popup (features/qr.js). nothing goes through any server.
(async () => {
  const t = await activeTab(), cv = document.getElementById("qr"), msg = document.getElementById("qrMsg");
  if (!t?.url || !/^https?:/.test(t.url)) { cv.hidden = true; msg.textContent = "only works on normal web pages."; return; }
  const face = new Image(); face.src = "icons/buffer.png"; await face.decode().catch(() => {});
  if (!qrDraw(cv, t.url, 6, face)) { cv.hidden = true; msg.textContent = "this link is too long for a qr code."; return; }
  msg.textContent = "point ur phone camera at it.";
})();

// ---------- media grabber ----------
document.getElementById("grabGo").onclick = async () => {
  const t = await activeTab(), msg = document.getElementById("grabMsg");
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["features/grab.js"] });
    const found = r?.result; if (!found?.items?.length) { msg.textContent = "found nothing to grab here."; return; }
    await chrome.storage.session.set({ grab: found });
    chrome.tabs.create({ url: "grab.html", index: t.index + 1 }); window.close();
  } catch { msg.textContent = "can't grab from this page (browser pages are off limits)."; }
};
