// cursor fx demo: the mouse drifts on a figure-8 and clicks. every few seconds it shows off another trail + click combo.
const me = document.getElementById("me"), lbl = document.getElementById("lbl");
const SHOW = [["sparkles", "comic", "✦ sparkles + POW!"], ["hearts", "hearts", "♥ hearts + 💕 hearts"], ["matrix", "words", "01 matrix + xD words"], ["fire", "boom", "🔥 fire + 💥 boom"], ["bubbles", "ripple", "○ bubbles + ◎ ripple"], ["pixels", "confetti", "▪ pixels + 🎉 confetti"]];
let i = -1;
const next = () => { i = (i + 1) % SHOW.length; const [trail, click, name] = SHOW[i]; window.bufferFx({ trail, click }); lbl.textContent = name; };
next(); setInterval(next, 3800);
const t0 = performance.now(); let lastClick = 0;
const ev = (type, x, y) => document.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true }));
(function frame(now) {
  const t = (now - t0) / 1000, W = innerWidth, H = innerHeight;
  const x = W / 2 + Math.sin(t * 0.9) * W * 0.34, y = H / 2 + Math.sin(t * 1.8) * H * 0.26;
  me.style.left = x + "px"; me.style.top = y + "px";
  ev("pointermove", x, y);
  if (now - lastClick > 1200) { lastClick = now; ev("pointerdown", x, y); me.classList.add("down"); setTimeout(() => me.classList.remove("down"), 140); }
  requestAnimationFrame(frame);
})(performance.now());
