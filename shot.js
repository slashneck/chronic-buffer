// result window for the screenshot shortcut
const msg = document.getElementById("msg"), img = document.getElementById("img");
let shot = null;
const name = () => (shot?.host || "page") + "-" + new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-") + ".png";
async function copy(){ try { const b = await (await fetch(shot.url)).blob(); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); msg.textContent = "✓ copied. paste it anywhere (ctrl+v)."; return true; } catch { msg.textContent = "couldn't copy, press download instead."; return false; } }
function save(){ const a = Object.assign(document.createElement("a"), { href: shot.url, download: name() }); document.body.append(a); a.click(); a.remove(); msg.textContent = "✓ saved to ur downloads."; }
document.getElementById("copy").onclick = copy;
document.getElementById("save").onclick = save;
chrome.runtime.sendMessage({ getShot: 1 }).then(async r => {
  if (!r?.url) { msg.textContent = "couldn't screenshot that page (browser pages + the web store are off limits)."; return; }
  shot = r; img.src = r.url; msg.textContent = "";
  const mode = new URLSearchParams(location.search).get("mode");
  if (mode === "copy") { window.focus(); if (await copy()) setTimeout(() => window.close(), 1400); }
  if (mode === "save") { save(); setTimeout(() => window.close(), 1400); }
});
