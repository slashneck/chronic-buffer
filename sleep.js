// a napping tab: buffer asleep on a cloud + a wake up button. waking goes back to the page (and where u were on it).
const q = new URLSearchParams(location.search), url = q.get("u") || "", title = q.get("t") || url;
document.title = "💤 " + title;
document.getElementById("t").textContent = title;
const wake = () => { if (/^https?:/.test(url)) location.replace(url); };
document.getElementById("wake").onclick = wake;
chrome.runtime.onMessage.addListener(m => { if (m.wakeUp) wake(); }); // "wake all tabs" in the popup
addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") wake(); });

// extra twinkles in the sky part of the picture (top ~45%), never on the cat
const scene = document.getElementById("scene");
for (let i = 0; i < 26; i++) {
  const s = document.createElement("i"); s.className = "tw" + (Math.random() < 0.5 ? " x" : "");
  let x, y; do { x = Math.random() * 100; y = Math.random() * 45; } while (x > 25 && x < 75 && y > 16);
  s.style.cssText = `left:${x}%;top:${y}%;--d:${2.5 + Math.random() * 3.5}s;--w:${-Math.random() * 6}s`;
  scene.append(s);
}
addEventListener("dragstart", e => { if (e.target.tagName === "IMG") e.preventDefault(); }); addEventListener("contextmenu", e => { if (e.target.tagName === "IMG") e.preventDefault(); });
