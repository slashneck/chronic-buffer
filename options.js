// buffer settings page. reads + writes the same settings the popup uses (chrome.storage.sync).
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const DEF = { sweep: true, imgEngine: "google", imgDrag: true, nap: true, napMin: 15, napSkip: [], leave: "off", keep: [],
  fp: false, fpSkip: [], linkClean: false, refTrim: false, webrtc: false, phish: false, dlCheck: false, peek: false, shotMode: "copy", igcontrols: true, snitch: true, trail: "off", click: "off" };
const DC = [["history", "browsing history", 1], ["downloads", "download list (files stay)", 1], ["cache", "cached files + images", 1], ["cacheStorage", "offline site caches", 1],
  ["formData", "autofill form text", 1], ["serviceWorkers", "background site workers", 1], ["fileSystems", "site file storage", 1], ["webSQL", "old site databases", 1],
  ["cookies", "cookies", 0, "logs u out"], ["localStorage", "site storage", 0, "logs u out"], ["indexedDB", "site databases", 0, "logs u out"], ["passwords", "saved passwords", 0, "gone 4ever"]];
const set = (k, v) => chrome.storage.sync.set({ [k]: v });
const host = s => { s = s.trim().toLowerCase(); try { if (/^https?:/.test(s)) s = new URL(s).hostname; } catch {} return s.replace(/^www\./, "").replace(/\/.*$/, ""); };

// ---------- tabs (remembered, also via #hash) ----------
function tab(t){
  document.body.dataset.tab = t;
  $$("nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
  $$("section").forEach(s => s.classList.toggle("on", s.dataset.tab === t));
  history.replaceState(null, "", "#" + t);
}
$("#nav").onclick = e => { const b = e.target.closest("button"); if (b) tab(b.dataset.tab); };
tab($$("nav button").some(b => b.dataset.tab === location.hash.slice(1)) ? location.hash.slice(1) : "sweep");

// ---------- draw every control from storage ----------
function draw(c){
  $$(".sw input[data-k]").forEach(async i => { const need = i.dataset.need, has = need ? await chrome.permissions.contains({ permissions: [need] }) : true;
    i.checked = !!c[i.dataset.k] && has;
    i.onchange = () => { if (i.checked && need) { chrome.permissions.request({ permissions: [need] }).then(ok => { i.checked = ok; set(i.dataset.k, ok); }); return; } set(i.dataset.k, i.checked); }; });
  $$(".chips[data-k]").forEach(row => {
    const k = row.dataset.k, mark = v => row.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
    mark(c[k]); if (k === "leave") leaveHint(c[k]);
    row.onclick = e => { const b = e.target.closest("button"); if (!b) return; set(k, b.dataset.v); mark(b.dataset.v); if (k === "leave") leaveHint(b.dataset.v); };
  });
  $$("input[type=number][data-k]").forEach(i => { i.value = c[i.dataset.k];
    i.onchange = () => { const v = Math.min(1440, Math.max(1, Math.round(+i.value) || 15)); i.value = v; set(i.dataset.k, v); }; });
  $$(".list[data-k]").forEach(el => list(el, c[el.dataset.k] || []));
}
function leaveHint(v){ $("#leaveHint").textContent = { off: "does nothing.", auto: "when u leave a site (last tab closed), its cookies + site data get wiped. ur logged out there next time. the keep list below stays untouched.", current: "only when u press \"close + clean this site\" in the popup." }[v] || ""; }
// site lists: type a site (or paste a link), enter, done
function list(el, items){
  const k = el.dataset.k;
  el.innerHTML = `<form><input placeholder="${el.dataset.ph}" aria-label="add a site"><button class="mini">+ add</button></form><ul></ul>`;
  const ul = el.querySelector("ul"), save = () => set(k, items);
  const paint = () => { ul.innerHTML = ""; items.forEach(h => { const li = document.createElement("li"); li.textContent = h;
    const x = document.createElement("button"); x.textContent = "✕"; x.title = "remove " + h; x.onclick = () => { items = items.filter(i => i !== h); save(); paint(); };
    li.append(x); ul.append(li); }); };
  el.querySelector("form").onsubmit = e => { e.preventDefault(); const inp = el.querySelector("input"), h = host(inp.value);
    if (h && /\./.test(h) && !items.includes(h)) { items = [...items, h].sort(); save(); paint(); } inp.value = ""; };
  paint();
}
chrome.storage.sync.get(DEF, draw);

// ---------- deep clean ----------
chrome.storage.sync.get({ dc: null }, c => {
  const v = c.dc || Object.fromEntries(DC.map(([k, , on]) => [k, !!on]));
  $("#dcTicks").innerHTML = DC.map(([k, name, , warn]) => `<label class="${warn ? "out" : ""}"><input type="checkbox" data-k="${k}" ${v[k] ? "checked" : ""}> ${name}${warn ? ` <em>${warn}</em>` : ""}</label>`).join("");
  $$("#dcTicks input").forEach(i => i.onchange = () => { v[i.dataset.k] = i.checked; set("dc", v); });
});
$("#dcGo").onclick = async () => {
  const b = $("#dcGo"), what = Object.fromEntries($$("#dcTicks input").map(i => [i.dataset.k, i.checked]));
  if (!Object.values(what).some(Boolean)) return b.textContent = "tick something first";
  if ((what.cookies || what.localStorage || what.indexedDB || what.passwords) && b.dataset.sure !== "1") { b.dataset.sure = "1"; return b.textContent = "⚠ this logs u out. press again"; }
  b.dataset.sure = ""; b.textContent = "scrubbing...";
  const r = await chrome.runtime.sendMessage({ quickClean: { range: $("#dcRange").value, what } });
  b.textContent = "🧼 deep clean now"; $("#dcReport").hidden = false;
  $("#dcReport").innerHTML = "<b>cleaned:</b>" + (r?.done || []).map(x => `<span>${x}</span>`).join(""); stats();
};

// ---------- shortcuts ----------
chrome.commands.getAll(cmds => { const sh = cmds.find(c => c.name === "shot");
  if (sh) $("#shotKey").innerHTML = sh.shortcut ? sh.shortcut.split("+").map(k => `<kbd class="kk">${k.trim().toLowerCase()}</kbd>`).join(" + ") : '<kbd class="kk">not set</kbd> <small>set it under shortcuts</small>'; });
chrome.commands.getAll(cmds => { const e = cmds.find(c => c.name === "eat"); if (e && e.shortcut) $("#eatKey").textContent = e.shortcut.toLowerCase(); $("#keys").innerHTML = cmds.filter(c => c.description).map(c => `<div class="krow"><div class="caps">${c.shortcut ? c.shortcut.split("+").map(k => `<kbd>${k.trim()}</kbd>`).join("<s>+</s>") : '<kbd class="unset">not set</kbd>'}</div><span>${c.description}</span></div>`).join(""); });
$("#keysGo").onclick = () => chrome.tabs.create({ url: navigator.userAgent.includes("OPR/") ? "opera://extensions/shortcuts" : "chrome://extensions/shortcuts" });

// ---------- stats ----------
// stats as a trophy shelf: each count gets a rank + a bar to the next one
const RANKS = [[0, "not yet"], [1, "first one!"], [10, "getting there"], [50, "regular"], [200, "pro"], [1000, "legend"], [5000, "mythic"]];
function stats(){ chrome.storage.local.get({ sweptN: 0, napN: 0, leftN: 0, dcN: 0 }, c => {
  $("#st-swept").textContent = c.sweptN.toLocaleString();
  document.querySelectorAll(".tro").forEach(t => { const n = c[t.dataset.n] || 0;
    let r = 0; while (r + 1 < RANKS.length && n >= RANKS[r + 1][0]) r++;
    const [lo, name] = RANKS[r], hi = RANKS[r + 1]?.[0];
    t.querySelector("b").textContent = n.toLocaleString(); t.querySelector("em").textContent = name;
    t.querySelector("u").style.width = hi ? ((n - lo) / (hi - lo) * 100) + "%" : "100%";
    t.title = hi ? `${hi - n} more to the next rank` : "max rank"; t.classList.toggle("zero", !n); }); }); }
stats();
$("#stReset").onclick = () => chrome.storage.local.set({ sweptN: 0, napN: 0, leftN: 0, dcN: 0 }, stats);

// ---------- about + backup ----------
$("#ver").textContent = "v" + chrome.runtime.getManifest().version;
const msg = t => { $("#bkMsg").textContent = t; };
$("#exp").onclick = () => chrome.storage.sync.get(null, c => {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([JSON.stringify({ buffer: 1, settings: c }, null, 1)], { type: "application/json" })), download: "buffer-settings.json" });
  a.click(); msg("saved buffer-settings.json");
});
$("#imp").onchange = async e => {
  try { const d = JSON.parse(await e.target.files[0].text()); if (!d || d.buffer !== 1 || typeof d.settings !== "object") throw 0;
    const clean = Object.fromEntries(Object.entries(d.settings).filter(([k]) => k in DEF || k === "dc"));
    await chrome.storage.sync.set(clean); chrome.storage.sync.get(DEF, draw); msg("imported ✓"); }
  catch { msg("that's not a buffer settings file"); }
  e.target.value = "";
};
$("#rst").onclick = async () => {
  const b = $("#rst"); if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "sure? press again"; return; }
  b.dataset.sure = ""; b.textContent = "reset everything";
  await chrome.storage.sync.clear(); chrome.storage.sync.get(DEF, draw); location.reload();
};
// the popup + this page stay in sync
chrome.storage.onChanged.addListener((ch, area) => { if (area === "local") stats(); });

// art: small stickers in the tab list all look right, a big copy inside each panel looks left (toward the settings).
// these ones were drawn looking right already; the rest get mirrored.
const LOOKS_RIGHT = ["sweep", "img", "clean", "stats", "eat", "ig", "fx", "phone", "grab"];
$$("nav button").forEach(b => {
  const t = b.dataset.tab, img = b.querySelector("img"), right = LOOKS_RIGHT.includes(t);
  if (!right) img.classList.add("flip");
  const sec = $(`section[data-tab="${t}"]`); if (!sec) return;
  const hero = Object.assign(document.createElement("img"), { src: img.getAttribute("src"), alt: "", className: "hero" + (right ? " flip" : "") + (img.classList.contains("px") ? " px" : "") });
  sec.querySelector("h2").after(hero);
});
addEventListener("dragstart", e => { if (e.target.tagName === "IMG") e.preventDefault(); }); addEventListener("contextmenu", e => { if (e.target.tagName === "IMG") e.preventDefault(); });

// extra permissions: grant / take back
const permBtns = () => document.querySelectorAll("[data-perm]").forEach(async b => {
  const has = await chrome.permissions.contains({ permissions: [b.dataset.perm] });
  b.textContent = has ? "✓ allowed · take back" : "allow"; b.classList.toggle("on", has);
  b.onclick = async () => { has ? await chrome.permissions.remove({ permissions: [b.dataset.perm] }) : await chrome.permissions.request({ permissions: [b.dataset.perm] }); permBtns(); };
});
permBtns();

// press a drawn key = it pushes in
document.addEventListener("pointerdown", e => { const k = e.target.closest(".kb kbd"); if (!k) return; k.classList.add("press"); setTimeout(() => k.classList.remove("press"), 160); });
