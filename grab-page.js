// media grabber page: shows what the grabber found, u pick, buffer downloads.
const $ = s => document.querySelector(s);
let data = { items: [] }, kind = "all", picked = new Set();
const name = (u, i) => { try { const p = new URL(u).pathname.split("/").pop().split("?")[0]; if (p && /\.[a-z0-9]{2,5}$/i.test(p)) return decodeURIComponent(p).replace(/[\/:*?"<>|]/g, "_"); } catch {} return `media-${i + 1}`; };
const shown = () => data.items.filter(it => (kind === "all" || (kind === "video" ? it.type !== "img" : it.type === "img")) && !(($("#tiny").checked) && it.w && it.h && (it.w < 100 || it.h < 100)));
function draw(){
  const list = shown(); $("#grid").innerHTML = "";
  list.forEach(it => {
    const d = document.createElement("div"); d.className = "it" + (picked.has(it.url) ? " on" : "") + (it.type === "stream" ? " no" : "");
    const th = document.createElement("div"); th.className = "th";
    if (it.type === "img") { const im = new Image(); im.loading = "lazy"; im.src = it.url; im.onload = () => { it.w ||= im.naturalWidth; it.h ||= im.naturalHeight; size.textContent = it.w + "×" + it.h; }; th.append(im); }
    else if (it.type === "video") { const v = document.createElement("video"); v.src = it.url; v.muted = true; v.preload = "metadata"; th.append(v); }
    else th.textContent = "🔒 streamed video";
    const meta = document.createElement("div"); meta.className = "meta";
    const size = document.createElement("b"); size.textContent = it.w && it.h ? it.w + "×" + it.h : it.type === "img" ? "pic" : "vid";
    const nm = document.createElement("span"); nm.textContent = it.type === "stream" ? "can't save, the site streams it in pieces" : name(it.url, 0); nm.title = it.url;
    const op = document.createElement("a"); op.href = it.url; op.target = "_blank"; op.textContent = "open"; op.onclick = e => e.stopPropagation();
    meta.append(size, nm); if (it.type !== "stream") meta.append(op);
    const tick = document.createElement("div"); tick.className = "tick"; tick.textContent = picked.has(it.url) ? "✓" : "";
    d.append(th, meta, tick);
    if (it.type !== "stream") d.onclick = () => { picked.has(it.url) ? picked.delete(it.url) : picked.add(it.url); draw(); };
    $("#grid").append(d);
  });
  $("#n").textContent = picked.size;
  $("#msg").textContent = list.length ? "" : "nothing here with these filters.";
}
$("#kind").onclick = e => { const b = e.target.closest("button"); if (!b) return; kind = b.dataset.v; $("#kind").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); draw(); };
$("#tiny").onchange = draw;
$("#selAll").onclick = () => { shown().forEach(it => it.type !== "stream" && picked.add(it.url)); draw(); };
$("#selNone").onclick = () => { picked.clear(); draw(); };
$("#dl").onclick = async () => {
  if (!picked.size) { $("#msg").textContent = "pick something first (click a card)."; return; }
  // saving files from other sites needs the "downloads" permission. asked once, right in this click.
  if (!await chrome.permissions.request({ permissions: ["downloads"] })) { $("#msg").textContent = "buffer needs the downloads permission to save them."; return; }
  let host = "page"; try { host = new URL(data.page).hostname.replace(/^www\./, ""); } catch {}
  let i = 0, ok = 0;
  for (const u of picked) { try { await chrome.downloads.download({ url: u, filename: `buffer grabs/${host}/${name(u, i)}`, conflictAction: "uniquify" }); ok++; } catch {} i++; }
  $("#msg").textContent = `✓ saved ${ok} file${ok === 1 ? "" : "s"} to downloads/buffer grabs/${host}/`;
};
chrome.storage.session.get({ grab: null }, c => {
  if (!c.grab) { $("#msg").textContent = "nothing grabbed yet. open buffer on a page and press grab."; return; }
  data = c.grab; $("#src").textContent = (data.title || "") + "  ·  " + data.page; document.title = "buffer grabbed: " + (data.title || data.page);
  draw();
});
