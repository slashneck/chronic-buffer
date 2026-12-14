// buffer's background: snitch badge, shortcuts, image search, tab nap, leave cleaner, quick cleanup, fingerprint scrambler
const DEF = { snitch: true, nap: true, napMin: 15, napSkip: [], imgEngine: "google", leave: "off", keep: [], fp: false, fpSkip: [] };
const get = () => new Promise(r => chrome.storage.sync.get(DEF, r));
const http = u => /^https?:/.test(u || "");
// little counters for the stats page (stored on this pc only)
const bump = k => chrome.storage.local.get({ [k]: 0 }, c => chrome.storage.local.set({ [k]: c[k] + 1 }));
// a sleeping tab's address is our sleep page; this gives back the real page it stands for
const SLEEP = chrome.runtime.getURL("sleep.html");
const real = u => { if (u && u.startsWith(SLEEP)) { try { return new URL(u).searchParams.get("u") || ""; } catch { return ""; } } return u || ""; };

// ---------- tracker snitch badge ----------
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (m?.snitch && s.tab) get().then(c => {
    const n = c.snitch ? m.snitch.length : 0;
    chrome.action.setBadgeText({ tabId: s.tab.id, text: n ? String(n) : "" });
    chrome.action.setBadgeBackgroundColor({ tabId: s.tab.id, color: "#d43fd4" });
  });
  if (m?.swept) chrome.storage.local.get({ sweptN: 0 }, c => chrome.storage.local.set({ sweptN: c.sweptN + 1 }));
  if (m?.imgSearch) search(m.imgSearch);
  if (m?.cropDone && s.tab) cropShot(s.tab, m.cropDone, m.dpr);
  if (m?.cleanNow) { cleanCurrent().then(reply); return true; }
  if (m?.napNow) { napAll().then(reply); return true; }
  if (m?.wakeAll) { wakeAll().then(reply); return true; }
  if (m?.quickClean) { quickClean(m.quickClean).then(reply); return true; }
});

// ---------- shortcuts ----------
chrome.commands.onCommand.addListener(async cmd => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  if (cmd === "eat") chrome.tabs.sendMessage(tab.id, { eat: true }).catch(() => {});
  if (cmd === "crop") chrome.tabs.sendMessage(tab.id, { crop: true }).catch(() => {});
});

// ---------- image search ----------
// right-click any image -> "search this image" (works even where sites block dragging)
chrome.runtime.onInstalled.addListener(() => chrome.contextMenus.create({ id: "bufimg", title: "search this image (buffer) 🔍", contexts: ["image"] }));
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "bufimg" || !info.srcUrl) return;
  if (/^https?:/.test(info.srcUrl)) return search({ url: info.srcUrl });
  try { const b = await (await fetch(info.srcUrl)).blob(); search({ data: await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }) }); } catch {}
});
// the image is parked in session storage (memory only, gone when the browser closes) just long enough for the search tab to grab it
async function search(img){
  const { imgEngine } = await get(), id = "img" + Date.now();
  await chrome.storage.session.set({ [id]: img });
  const list = imgEngine === "both" ? ["sauce", "google"] : [imgEngine];
  list.forEach((e, i) => chrome.tabs.create({ url: chrome.runtime.getURL(`search.html?e=${e}&id=${id}`), active: i === list.length - 1 }));
}
async function cropShot(tab, r, dpr){
  try {
    const shot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
    const bmp = await createImageBitmap(await (await fetch(shot)).blob());
    const k = tab.width ? bmp.width / tab.width : dpr; // real pixels per css pixel
    const c = new OffscreenCanvas(Math.max(1, Math.round(r.w * k)), Math.max(1, Math.round(r.h * k)));
    c.getContext("2d").drawImage(bmp, Math.round(r.x * k), Math.round(r.y * k), c.width, c.height, 0, 0, c.width, c.height);
    const b = await c.convertToBlob({ type: "image/png" });
    const data = await new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); });
    search({ data });
  } catch (e) { console.warn("crop failed", e); }
}

// ---------- tab nap ----------
// remembers when each tab was last looked at; tabs left alone longer than the set time get put to sleep:
// the page is swapped for buffer's sleep page (cat icon, "💤" title), which frees its memory. "wake up" brings it back,
// scrolled to where u were. tabs playing audio and pinned tabs never sleep.
const asleep = t => (t.url || "").startsWith(SLEEP);
const skipNap = (u, list) => { const h = new URL(u).hostname; return (list || []).some(k => h === k || h.endsWith("." + k)); };
async function nap(t){
  let y = 0; try { [{ result: y }] = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: () => scrollY }); } catch {}
  if (y > 50) { const r = (await chrome.storage.session.get({ scrolls: {} })).scrolls; r[t.url] = y; chrome.storage.session.set({ scrolls: r }); }
  bump("napN");
  await chrome.tabs.update(t.id, { url: `${SLEEP}?u=${encodeURIComponent(t.url)}&t=${encodeURIComponent(t.title || "")}` });
}
// woke up: put the scroll back once the page has loaded
chrome.tabs.onUpdated.addListener(async (id, ch, t) => {
  if (ch.status !== "complete" || !http(t.url)) return;
  const r = (await chrome.storage.session.get({ scrolls: {} })).scrolls, y = r[t.url]; if (!y) return;
  delete r[t.url]; chrome.storage.session.set({ scrolls: r });
  chrome.scripting.executeScript({ target: { tabId: id }, func: y => scrollTo(0, y), args: [y] }).catch(() => {});
});
const seen = async () => (await chrome.storage.session.get({ seen: {} })).seen;
async function touch(id){ const s = await seen(); s[id] = Date.now(); chrome.storage.session.set({ seen: s }); }
// switching tabs stamps the new tab; the minute check below keeps stamping whatever tab is open, so a tab's clock starts when u leave it
chrome.tabs.onActivated.addListener(async a => { const s = await seen(), now = Date.now(); s[a.tabId] = now;
  for (const t of await chrome.tabs.query({ active: true })) s[t.id] = now;
  chrome.storage.session.set({ seen: s }); });
chrome.tabs.onCreated.addListener(t => touch(t.id));
chrome.alarms.create("nap", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(async a => {
  if (a.name !== "nap") return;
  const c = await get(); if (!c.nap) return;
  const s = await seen(), now = Date.now(), limit = Math.max(1, +c.napMin || 15) * 60000;
  for (const t of await chrome.tabs.query({})) {
    if (!(t.id in s) || t.active || t.audible) { s[t.id] = now; continue; } // the clock counts from when u last had it open
    if (asleep(t) || t.audible || t.pinned || !http(t.url) || skipNap(t.url, c.napSkip)) continue;
    if (now - s[t.id] > limit) nap(t).catch(() => {});
  }
  chrome.storage.session.set({ seen: s });
});

async function napAll(){ // popup button: every tab except the one ur on goes to sleep right now
  let n = 0; const { napSkip } = await get();
  for (const t of await chrome.tabs.query({})) if (!t.active && !asleep(t) && !t.audible && !t.pinned && http(t.url) && !skipNap(t.url, napSkip)) { try { await nap(t); n++; } catch {} }
  return { n };
}

async function wakeAll(){ // popup button: every napping tab comes back, and every tab's nap timer starts over
  const tabs = await chrome.tabs.query({}), s = await seen(), now = Date.now();
  for (const t of tabs) s[t.id] = now;
  await chrome.storage.session.set({ seen: s }); // timers first, so the minute check can't nap them right again
  const zz = tabs.filter(asleep);
  chrome.runtime.sendMessage({ wakeUp: 1 }).catch(() => {}); // sleep pages wake themselves (keeps the back button clean)
  for (const t of zz) if (t.discarded) { // unloaded by the browser: nobody's home to hear it
    const u = new URL(t.url).searchParams.get("u"); if (u && http(u)) chrome.tabs.update(t.id, { url: u }).catch(() => {});
  }
  return { n: zz.length };
}

// ---------- leave cleaner ----------
// "auto": when u leave a site (its last tab closed or navigated away), its cookies + saved site data get wiped,
// unless it's on the keep list. "current": only when u press the button. history/passwords are never touched here.
const base = host => host.split(".").slice(-2).join("."); // good enough: example.com (not perfect for .co.uk)
const kept = (host, keep) => keep.some(k => host === k || host.endsWith("." + k) || base(host) === k);
const origins = host => { const b = base(host); return [...new Set([host, b, "www." + b])].flatMap(h => ["https://" + h, "http://" + h]); };
const WIPE = { cookies: true, localStorage: true, indexedDB: true, cacheStorage: true, serviceWorkers: true, fileSystems: true, webSQL: true };
async function wipe(host){ await chrome.browsingData.remove({ origins: origins(host) }, WIPE); }
const hosts = async () => (await chrome.storage.session.get({ hosts: {} })).hosts;
async function left(host){
  if (!host) return;
  const c = await get(); if (c.leave !== "auto" || kept(host, c.keep)) return;
  setTimeout(async () => { // still open in another tab? then it stays
    const open = (await chrome.tabs.query({})).some(t => http(real(t.url)) && base(new URL(real(t.url)).hostname) === base(host));
    if (!open) { wipe(host); bump("leftN"); }
  }, 4000);
}
chrome.tabs.onUpdated.addListener(async (id, ch) => {
  if (!ch.url) return;
  const u = real(ch.url), h = await hosts(), old = h[id], now = http(u) ? new URL(u).hostname : null;
  h[id] = now; chrome.storage.session.set({ hosts: h });
  if (old && (!now || base(old) !== base(now))) left(old);
});
chrome.tabs.onRemoved.addListener(async id => { const h = await hosts(), old = h[id]; delete h[id]; chrome.storage.session.set({ hosts: h }); left(old); });
async function cleanCurrent(){
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!t || !http(t.url)) return { ok: false };
  const host = new URL(t.url).hostname;
  await chrome.tabs.remove(t.id); await wipe(host);
  return { ok: true, host };
}

// ---------- deep clean ----------
// wipes whatever is ticked in the popup and reports back what it did (history comes with a count).
const NAMES = { history: "browsing history", downloads: "download list", cache: "cached files", cacheStorage: "offline site caches", formData: "autofill form text",
  serviceWorkers: "background site workers", fileSystems: "site file storage", webSQL: "old site databases", cookies: "cookies", localStorage: "site storage", indexedDB: "site databases", passwords: "saved passwords" };
async function quickClean({ range, what }){
  const since = { hour: Date.now() - 3600e3, day: Date.now() - 86400e3, week: Date.now() - 7 * 86400e3, month: Date.now() - 30 * 86400e3, all: 0 }[range] ?? 0;
  const pick = Object.fromEntries(Object.entries(what).filter(([k, v]) => v && k in NAMES));
  let pages = 0;
  if (pick.history) try { pages = (await chrome.history.search({ text: "", startTime: since, maxResults: 1e6 })).length; } catch {}
  await chrome.browsingData.remove({ since }, pick); bump("dcN");
  return { done: Object.keys(pick).map(k => NAMES[k] + (k === "history" ? ` (${pages.toLocaleString()} pages)` : "")) };
}

// ---------- fingerprint scrambler ----------
// a page-level script (features/fp.js) that adds tiny invisible noise to canvas / webgl / audio readouts.
// only registered while it's on; skipped sites are left out.
// fp.js + fp-gate.js are fixed content scripts now (manifest). this only removes the old dynamic registration from earlier versions.
const fpSync = () => chrome.scripting.unregisterContentScripts({ ids: ["fp"] }).catch(() => {});
fpSync(); // also when the service worker wakes up, in case the registration got lost
chrome.storage.onChanged.addListener((ch, area) => { if (area === "sync" && (ch.fp || ch.fpSkip)) fpSync(); });
chrome.runtime.onInstalled.addListener(fpSync);
chrome.runtime.onStartup.addListener(fpSync);
chrome.runtime.onInstalled.addListener(d => { if (d.reason === "install") chrome.tabs.create({ url: "welcome.html" }); }); // first install only, not updates

// ---------- shield: link cleaner, referrer trimming, webrtc leak block ----------
// link cleaner + referrer trimming are browser rules (declarativeNetRequest): fast, nothing runs on the page.
const TRACK = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id", "utm_name", "utm_brand", "utm_social", "utm_social-type",
  "fbclid", "gclid", "gbraid", "wbraid", "dclid", "gclsrc", "msclkid", "yclid", "twclid", "ttclid", "li_fat_id", "igshid", "igsh", "mc_eid", "mc_cid",
  "_hsenc", "_hsmi", "__hssc", "__hstc", "__hsfp", "hsCtaTracking", "mkt_tok", "oly_enc_id", "oly_anon_id", "vero_id", "vero_conv", "_openstat",
  "s_cid", "ef_id", "srsltid", "rb_clickid", "sc_cid", "wickedid", "epik", "_kx", "ss_email_id", "spm"];
const TRACK_RX = "[?&](" + TRACK.map(p => p.replace(/[-_]/g, m => "\\" + m)).join("|") + ")=";
async function shieldSync(){
  const c = await chrome.storage.sync.get({ linkClean: false, refTrim: false, webrtc: false, fpSkip: [] });
  const rules = [], skip = c.fpSkip.filter(h => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(h || ""));
  const cond = x => skip.length ? { ...x, excludedRequestDomains: skip, excludedInitiatorDomains: skip } : x; // "skip this site" = bodyguard off there
  if (c.linkClean) {
    rules.push({ id: 101, priority: 1, action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: TRACK } } } },
      condition: cond({ regexFilter: TRACK_RX, resourceTypes: ["main_frame", "sub_frame"] }) });
    // share ids on youtube + spotify links ("si=") say who shared it with who
    rules.push({ id: 103, priority: 1, action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: ["si", "pp", "feature"] } } } },
      condition: cond({ regexFilter: "^https://(www\\.|m\\.|music\\.)?(youtube\\.com|youtu\\.be)/.*[?&](si|pp|feature)=", resourceTypes: ["main_frame"] }) });
    rules.push({ id: 104, priority: 1, action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: ["si", "context"] } } } },
      condition: cond({ regexFilter: "^https://open\\.spotify\\.com/.*[?&](si|context)=", resourceTypes: ["main_frame"] }) });
  }
  // sites only learn which SITE u came from, never the full page address
  if (c.refTrim) rules.push({ id: 102, priority: 1, action: { type: "modifyHeaders", responseHeaders: [{ header: "referrer-policy", operation: "set", value: "strict-origin-when-cross-origin" }] },
    condition: cond({ resourceTypes: ["main_frame", "sub_frame"] }) });
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [101, 102, 103, 104], addRules: rules }).catch(e => console.warn("buffer shield:", e));
  // webrtc: video-call tech can leak ur real ip past a vpn. this makes it only use the proxied/vpn route.
  if (chrome.privacy?.network?.webRTCIPHandlingPolicy) {
    if (c.webrtc) chrome.privacy.network.webRTCIPHandlingPolicy.set({ value: "disable_non_proxied_udp" });
    else chrome.privacy.network.webRTCIPHandlingPolicy.clear({});
  }
}
chrome.storage.onChanged.addListener((ch, area) => { if (area === "sync" && (ch.linkClean || ch.refTrim || ch.webrtc || ch.fpSkip)) shieldSync(); });
chrome.permissions.onAdded.addListener(shieldSync);
chrome.runtime.onInstalled.addListener(shieldSync);
chrome.runtime.onStartup.addListener(shieldSync);

// ---------- download check ----------
// risky file types + fake double extensions ("invoice.pdf.exe") get paused until u say keep or delete.
const RISKY = /\.(exe|scr|com|pif|bat|cmd|msi|msix|msp|vbs|vbe|js|jse|wsf|wsh|hta|ps1|psm1|lnk|reg|jar|cpl|dll|appx|appxbundle|iso|img|vhd|vhdx|application|gadget|scf|inf)$/i;
const DOUBLE = /\.(pdf|docx?|xlsx?|pptx?|txt|jpe?g|png|gif|mp4|mp3|zip|rar)\s*\.(exe|scr|com|pif|bat|cmd|msi|vbs|js|hta|lnk|ps1|jar)$/i;
const checked = new Set();
async function dlCheck(item){
  if (!item?.filename || checked.has(item.id)) return; checked.add(item.id);
  const { dlCheck: on, fpSkip } = await chrome.storage.sync.get({ dlCheck: false, fpSkip: [] }); if (!on) return;
  let from = ""; try { from = new URL(item.referrer || item.url).hostname.replace(/^www\./, ""); } catch {}
  if (fpSkip.some(x => from === x || from.endsWith("." + x))) return;
  const name = item.filename.split(/[\\/]/).pop();
  const dbl = DOUBLE.test(name), risky = RISKY.test(name), plain = /^http:/.test(item.finalUrl || item.url || "");
  if (!dbl && !risky && !plain) return;
  chrome.downloads.pause(item.id).catch(() => {});
  const why = dbl ? "double" : risky ? "risky" : "http";
  chrome.windows.create({ url: `warn.html?id=${item.id}&why=${why}&name=${encodeURIComponent(name)}&from=${encodeURIComponent(item.finalUrl || item.url || "")}`, type: "popup", width: 440, height: 400 });
}
const dlHook = () => { if (!chrome.downloads?.onChanged || dlHook.done) return; dlHook.done = 1;
  chrome.downloads.onCreated.addListener(dlCheck);
  chrome.downloads.onChanged.addListener(d => { if (d.filename?.current) chrome.downloads.search({ id: d.id }).then(r => dlCheck(r[0])); }); };
dlHook(); chrome.permissions.onAdded.addListener(dlHook);

// ---------- full page screenshot ----------
// scrolls the page bit by bit, takes a picture of each part, glues them together. sticky headers only show once.
const wait = ms => new Promise(r => setTimeout(r, ms));
// best way (same as opera's): the browser draws the whole page in one go. no seams, no repeated headers.
// needs the "debugger" permission; chrome shows a small "buffer is debugging this tab" bar for a second while it works.
async function oneShot(tabId){
  const t = { tabId }, send = (m, p) => chrome.debugger.sendCommand(t, m, p);
  await chrome.debugger.attach(t, "1.3");
  try {
    // scroll through once so lazy pictures load, then back to where u were
    await chrome.scripting.executeScript({ target: { tabId }, func: async () => { const y0 = scrollY, se = document.scrollingElement || document.documentElement;
      for (let y = 0; y < Math.min(se.scrollHeight, 30000); y += innerHeight) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, y0); await new Promise(r => setTimeout(r, 150)); } });
    const lm = await send("Page.getLayoutMetrics");
    const sz = lm.cssContentSize || lm.contentSize, w = Math.ceil(sz.width), h = Math.min(Math.ceil(sz.height), 16000);
    const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, fromSurface: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
    return "data:image/png;base64," + r.data;
  } finally { await chrome.debugger.detach(t).catch(() => {}); }
}
let shotHow = "";
async function fullShot(tabId, windowId){
  shotHow = "glued";
  if (!chrome.debugger || !await chrome.permissions.contains({ permissions: ["debugger"] })) shotHow = "";
  else { try { const u = await oneShot(tabId); shotHow = "smooth"; return u; } catch (e) { shotHow = "glued (smooth failed: " + String(e.message || e).slice(0, 90) + ")"; } }
  const run = (func, args = []) => chrome.scripting.executeScript({ target: { tabId }, func, args }).then(r => r[0].result);
  const info = await run(() => { const se = document.scrollingElement || document.documentElement;
    return { H: Math.max(se.scrollHeight, document.body?.scrollHeight || 0), vh: innerHeight, vw: document.documentElement.clientWidth, dpr: devicePixelRatio, x: scrollX, y: scrollY }; });
  const maxH = Math.min(info.H, Math.floor(30000 / info.dpr));
  const shots = [];
  try {
    for (let y = 0; y < maxH; y += info.vh) {
      const at = await run((yy, first) => {
        if (!first) document.querySelectorAll("body *").forEach(e => { const p = getComputedStyle(e).position; if ((p === "fixed" || p === "sticky") && !e.dataset.bufShot) { e.dataset.bufShot = e.style.visibility || "-"; e.style.visibility = "hidden"; } });
        document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, yy); return scrollY; }, [y, y === 0]);
      await wait(350); // let lazy pictures pop in + chrome only allows ~2 captures a second
      shots.push({ y: at, url: await chrome.tabs.captureVisibleTab(windowId, { format: "png" }) });
      await wait(250);
    }
  } finally {
    await run((x, y) => { document.querySelectorAll("[data-buf-shot]").forEach(e => { e.style.visibility = e.dataset.bufShot === "-" ? "" : e.dataset.bufShot; delete e.dataset.bufShot; }); scrollTo(x, y); }, [info.x, info.y]).catch(() => {});
  }
  const first = await createImageBitmap(await (await fetch(shots[0].url)).blob());
  // scale = real screen pixels per page pixel. (the capture includes the scrollbar, the page width doesn't: measuring by width
  // drifted every part a bit further down, which made the white gaps + shifted blocks.) the scrollbar gets cut off too.
  const k = first.height / info.vh, W = Math.min(first.width, Math.round(info.vw * k)), cv = new OffscreenCanvas(W, Math.round(maxH * k)), cx = cv.getContext("2d");
  for (const s of shots) { const b = s === shots[0] ? first : await createImageBitmap(await (await fetch(s.url)).blob()); cx.drawImage(b, 0, 0, W, b.height, 0, Math.round(s.y * k), W, b.height); }
  const blob = await cv.convertToBlob({ type: "image/png" });
  const buf = new Uint8Array(await blob.arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return "data:image/png;base64," + btoa(bin);
}
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (!m?.fullShot) return;
  chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => fullShot(t.id, t.windowId)).then(url => reply({ url, how: shotHow }), e => reply({ err: String(e.message || e) }));
  return true;
});
// shortcut: take it right away, then a small window copies / downloads / shows it (depending on the setting)
let lastShot = null;
chrome.commands.onCommand.addListener(async cmd => {
  if (cmd !== "shot") return;
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); if (!t) return;
  const { shotMode } = await chrome.storage.sync.get({ shotMode: "copy" });
  let host = "page"; try { host = new URL(t.url).hostname.replace(/^www\./, ""); } catch {}
  try { lastShot = { url: await fullShot(t.id, t.windowId), host }; } catch (e) { lastShot = { err: String(e.message || e) }; }
  chrome.windows.create({ url: `shot.html?mode=${shotMode}`, type: "popup", width: 520, height: 560 });
});
chrome.runtime.onMessage.addListener((m, s, reply) => { if (m?.getShot) { reply(lastShot); lastShot = null; } });
