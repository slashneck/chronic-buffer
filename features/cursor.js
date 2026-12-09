// Buffer feature: cursor trails + click effects on every site. Pick presets in the popup / settings.
// everything is drawn on one see-through canvas with a bit of physics (gravity, drift, spin, glow),
// so it looks smooth instead of being emoji stuck to the mouse. the loop only runs while something is on screen.
(() => {
  if (window !== top && !window.BUFFER_DEMO) return; // only the main page, not every ad frame (the settings demo is the exception)
  const DEF = { trail: "off", click: "off" };
  let cfg = { ...DEF };
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.random() * a.length | 0];
  const RAINBOW = ["#ffe600", "#ff6fc1", "#5ad1ff", "#8cff32", "#b98cff", "#ff8a1f"];
  const PINKS = ["#ff4fa3", "#ff8fc7", "#ff2d7a", "#e040c8"];

  // ---- one canvas over the page, never catches clicks ----
  let cv, cx, mounted = false;
  const fit = () => { const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const mount = () => {
    if (mounted || !document.documentElement) return;
    cv = document.createElement("canvas"); cv.id = "buffer-fx";
    cv.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;display:block";
    cx = cv.getContext("2d"); document.documentElement.append(cv); fit(); addEventListener("resize", fit); mounted = true;
  };

  // ---- shapes ----
  const star4 = r => { cx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .28 : r; cx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } cx.closePath(); };
  const star5 = r => { cx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .45 : r; cx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } cx.closePath(); };
  const heart = r => { cx.beginPath(); cx.moveTo(0, r * .55); cx.bezierCurveTo(-r * 1.1, -r * .15, -r * .5, -r * .85, 0, -r * .25); cx.bezierCurveTo(r * .5, -r * .85, r * 1.1, -r * .15, 0, r * .55); cx.closePath(); };
  const flake = r => { cx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), bx = c * r * .55, by = s * r * .55; cx.moveTo(0, 0); cx.lineTo(c * r, s * r); for (const b of [a + .6, a - .6]) { cx.moveTo(bx, by); cx.lineTo(bx + Math.cos(b) * r * .3, by + Math.sin(b) * r * .3); } } };

  // a particle: position, speed, life, and draw(p, t) where t goes 0 -> 1 over its life
  const parts = [];
  const add = p => { mount(); if (!mounted) return; p.age = 0; p.vx ??= 0; p.vy ??= 0; p.g ??= 0; p.drag ??= 1; p.rot ??= 0; p.spin ??= 0; parts.push(p); if (parts.length > 600) parts.shift(); wake(); };

  // ---- trails ----
  const pts = []; // recent mouse points for the comet ribbon
  const TRAILS = {
    sparkles: (x, y) => add({ x: x + R(-4, 8), y: y + R(-4, 8), vx: R(-.6, .6), vy: R(-.4, .6), g: .03, life: R(600, 900), r: R(4, 8), c: pick(RAINBOW), spin: R(-.08, .08),
      draw(p, t) { cx.globalAlpha = (1 - t) * (.6 + .4 * Math.sin(p.age / 50)); cx.fillStyle = p.c; cx.shadowColor = p.c; cx.shadowBlur = 8; star4(p.r * (1 - t * .6)); cx.fill(); } }),
    hearts: (x, y) => add({ x, y, vx: R(-.5, .5), vy: R(-1.4, -.6), drag: .985, life: R(800, 1200), r: R(6, 10), c: pick(PINKS), sway: R(0, 6),
      draw(p, t) { p.x += Math.sin(p.age / 140 + p.sway) * .35; const s = t < .15 ? t / .15 : 1; cx.globalAlpha = 1 - t * t; cx.fillStyle = p.c; heart(p.r * s); cx.fill(); cx.fillStyle = "#fff9"; cx.beginPath(); cx.arc(-p.r * .4 * s, -p.r * .25 * s, p.r * .14 * s, 0, 7); cx.fill(); } }),
    stars: (x, y) => add({ x, y, vx: R(-1, 1), vy: R(-1, 1), drag: .95, life: R(600, 900), r: R(5, 9), c: pick(RAINBOW), spin: R(-.12, .12),
      draw(p, t) { cx.globalAlpha = 1 - t; cx.fillStyle = p.c; cx.shadowColor = p.c; cx.shadowBlur = 10; star5(p.r * (1 - t * .5)); cx.fill(); cx.shadowBlur = 0; cx.lineWidth = 1.2; cx.strokeStyle = "#0006"; cx.stroke(); } }),
    pixels: (x, y) => add({ x: Math.round(x / 4) * 4, y: Math.round(y / 4) * 4, vx: R(-1.2, 1.2), vy: R(-2, 0), g: .18, life: 700, s: pick([4, 6, 8]), c: pick(RAINBOW), norot: 1, snap: 1,
      draw(p, t) { cx.globalAlpha = t > .7 ? (1 - t) / .3 : 1; const X = Math.round(-p.s / 2), s = p.s; cx.fillStyle = "#000"; cx.fillRect(X + 2, X + 2, s, s); cx.fillStyle = p.c; cx.fillRect(X, X, s, s); } }),
    comet: (x, y) => { pts.push({ x, y, at: performance.now() }); mount(); wake();
      if (Math.random() < .35) add({ x, y, vx: R(-.8, .8), vy: R(-.8, .8), drag: .94, life: 500, r: R(1.5, 3), draw(p, t) { cx.globalAlpha = 1 - t; cx.fillStyle = "#fff"; cx.shadowColor = "#e040c8"; cx.shadowBlur = 8; cx.beginPath(); cx.arc(0, 0, p.r, 0, 7); cx.fill(); } }); },
    bubbles: (x, y) => add({ x: x + R(-6, 6), y, vx: R(-.4, .4), vy: R(-1.2, -.4), drag: .99, life: R(1100, 1600), r: R(4, 11), wob: R(0, 6),
      draw(p, t) {
        p.x += Math.sin(p.age / 180 + p.wob) * .4;
        if (t > .93) { cx.globalAlpha = (1 - t) / .07; cx.strokeStyle = "#7fc8ff"; cx.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; cx.beginPath(); cx.moveTo(Math.cos(a) * p.r, Math.sin(a) * p.r); cx.lineTo(Math.cos(a) * p.r * 1.5, Math.sin(a) * p.r * 1.5); cx.stroke(); } return; }
        const g = cx.createRadialGradient(-p.r * .3, -p.r * .3, 0, 0, 0, p.r); g.addColorStop(0, "#ffffffaa"); g.addColorStop(.6, "#bfe6ff22"); g.addColorStop(1, "#7fc8ff55");
        cx.globalAlpha = .9; cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, p.r, 0, 7); cx.fill(); cx.strokeStyle = "#5ab0ee"; cx.lineWidth = 1.2; cx.stroke();
        cx.fillStyle = "#fff"; cx.beginPath(); cx.ellipse(-p.r * .4, -p.r * .45, p.r * .22, p.r * .13, -.6, 0, 7); cx.fill(); } }),
    matrix: (x, y) => { const col = Math.round(x / 12) * 12; for (let i = 0; i < 4; i++) add({ x: col, y: y - i * 13, vy: 1.6, life: 900, ch: pick("01アイウエオカキクケコｱｲｳ#$%"), lead: i === 0, norot: 1,
      draw(p, t) { if (Math.random() < .08) p.ch = pick("01アイウエオカキクｱｲｳ"); cx.globalAlpha = (1 - t) * (p.lead ? 1 : .55 - i * .1); cx.font = "700 13px monospace"; cx.textAlign = "center"; cx.fillStyle = p.lead ? "#d9ffe6" : "#1fd860"; cx.shadowColor = "#2bff7a"; cx.shadowBlur = 6; cx.fillText(p.ch, 0, 0); } }); },
    snow: (x, y) => add({ x: x + R(-14, 14), y: y + R(-6, 6), vx: R(-.3, .3), vy: R(.3, .9), life: R(1400, 2000), r: R(3, 7), spin: R(-.03, .03), sw: R(0, 6),
      draw(p, t) { p.x += Math.sin(p.age / 300 + p.sw) * .3; cx.globalAlpha = 1 - t; cx.lineCap = "round"; cx.strokeStyle = "#5ab8ff"; cx.lineWidth = 3; flake(p.r); cx.stroke(); cx.strokeStyle = "#fff"; cx.lineWidth = 1.4; cx.stroke(); } }),
    fire: (x, y) => { for (let i = 0; i < 2; i++) add({ x: x + R(-4, 4), y: y + R(-2, 4), vx: R(-.5, .5), vy: R(-1.8, -.8), drag: .97, life: R(500, 800), r: R(5, 9), norot: 1,
      draw(p, t) { const c = t < .25 ? "#fff3a0" : t < .5 ? "#ffb020" : t < .75 ? "#ff4a1a" : "#5a4a52"; cx.globalAlpha = t < .75 ? .9 : (1 - t) * 1.6; cx.fillStyle = c; cx.shadowColor = "#ff6a00"; cx.shadowBlur = t < .75 ? 12 : 0; cx.beginPath(); cx.arc(0, 0, p.r * (t < .75 ? 1 - t * .6 : .6 + (t - .75) * 2), 0, 7); cx.fill(); } }); },
  };

  // ---- clicks ----
  const WORDS = [":3", "xD", "lol", "rofl", "+1", "owned", "epic win", "fail", "^_^", "o_O", "lmao", "pwnd", "wut", "noob", "rawr", "<3", "1337", "w00t", "FIRST", "kek", "bruh", "oof", "sus", "W", "L", "no u", "O RLY?", "YA RLY", "9001", "cool story bro"];
  const text = (x, y, s, font, fill, shadow, life = 900) => add({ x, y, vy: -1.6, drag: .96, life, rot: R(-.25, .25),
    draw(p, t) { const k = t < .12 ? .4 + t / .12 * .75 : t < .25 ? 1.15 - (t - .12) / .13 * .15 : 1; cx.scale(k, k); cx.globalAlpha = t > .7 ? (1 - t) / .3 : 1;
      cx.font = font; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.lineJoin = "round";
      if (shadow) { cx.fillStyle = shadow; cx.fillText(s, 3, 3); } cx.lineWidth = 5; cx.strokeStyle = "#000"; cx.strokeText(s, 0, 0); cx.fillStyle = fill; cx.fillText(s, 0, 0); } });
  const ring = (x, y, c, size, life, w, delay = 0) => add({ x, y, life, delay, draw(p, t) { const e = 1 - (1 - t) ** 3; cx.globalAlpha = 1 - t; cx.strokeStyle = c; cx.lineWidth = w * (1 - t) + .5; cx.beginPath(); cx.arc(0, 0, 4 + e * size, 0, 7); cx.stroke(); } });
  const CLICKS = {
    words: (x, y) => text(x, y - 6, pick(WORDS), "700 20px Impact, 'Arial Black', sans-serif", pick(["#ff4fa3", "#6b7bff", "#8cff32", "#ff8a1f", "#5ad1ff", "#b98cff", "#ffe600"])),
    comic: (x, y) => {
      add({ x, y, life: 450, rot: R(0, 1), draw(p, t) { cx.globalAlpha = 1 - t; const r = 26 + t * 14; cx.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, d = i % 2 ? r * .62 : r; cx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } cx.closePath(); cx.fillStyle = "#fff"; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = "#000"; cx.stroke(); } });
      text(x, y, pick(["POW!", "BAM!", "WHAM!", "BONK!", "ZAP!", "KAPOW!"]), "900 24px Impact, sans-serif", "#ffe600", "#e8212b", 800);
    },
    ripple: (x, y) => { ring(x, y, "#d43fd4", 34, 550, 4); ring(x, y, "#ff8fc7", 22, 550, 3, 90); },
    confetti: (x, y) => { for (let i = 0; i < 26; i++) { const a = R(-Math.PI, 0), v = R(3, 7); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, g: .16, drag: .97, life: R(900, 1400), w: R(5, 8), h: R(8, 12), c: pick(RAINBOW), spin: R(-.25, .25), fl: R(0, 6),
      draw(p, t) { cx.globalAlpha = t > .75 ? (1 - t) / .25 : 1; cx.scale(1, Math.cos(p.age / 70 + p.fl)); cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.fillStyle = "#0002"; cx.fillRect(-p.w / 2, 0, p.w, p.h / 2); } }); } },
    hearts: (x, y) => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + R(-.2, .2), v = R(2, 4); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, g: .07, drag: .95, life: R(800, 1100), r: R(7, 12), c: pick(PINKS), spin: R(-.05, .05),
      draw(p, t) { const s = t < .15 ? t / .15 : 1; cx.globalAlpha = 1 - t * t; cx.fillStyle = p.c; heart(p.r * s); cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = "#0005"; cx.stroke(); } }); } },
    boom: (x, y) => {
      add({ x, y, life: 220, draw(p, t) { cx.globalAlpha = 1 - t; const g = cx.createRadialGradient(0, 0, 0, 0, 0, 45); g.addColorStop(0, "#fff"); g.addColorStop(.35, "#ffe066"); g.addColorStop(1, "#ff6a0000"); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, 20 + t * 25, 0, 7); cx.fill(); } });
      ring(x, y, "#ffb020", 60, 500, 5);
      for (let i = 0; i < 16; i++) { const a = R(0, Math.PI * 2), v = R(3, 8); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .12, drag: .93, life: R(400, 700), c: pick(["#fff3a0", "#ffb020", "#ff4a1a"]), norot: 1,
        draw(p, t) { cx.globalAlpha = 1 - t; cx.strokeStyle = p.c; cx.lineWidth = 2.5 * (1 - t) + .5; cx.lineCap = "round"; cx.shadowColor = "#ff6a00"; cx.shadowBlur = 6; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-p.vx * 3, -p.vy * 3); cx.stroke(); } }); }
      for (let i = 0; i < 7; i++) { const a = R(0, Math.PI * 2), v = R(.5, 1.6); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .6, drag: .97, life: R(700, 1000), delay: 80, r: R(8, 14),
        draw(p, t) { cx.globalAlpha = (1 - t) * .45; cx.fillStyle = "#6a5a66"; cx.beginPath(); cx.arc(0, 0, p.r * (.6 + t), 0, 7); cx.fill(); } }); }
    },
  };

  // ---- the loop: only runs while something is alive ----
  let running = false, prev = 0;
  const wake = () => { if (!running && mounted) { running = true; prev = performance.now(); requestAnimationFrame(tick); } };
  function tick(now) {
    const dt = Math.min(now - prev, 50), f = dt / 16.7; prev = now;
    cx.clearRect(0, 0, innerWidth, innerHeight);
    // comet: a glowing ribbon through the last mouse points, thin at the tail, white-hot at the head
    while (pts.length && now - pts[0].at > 260) pts.shift();
    if (pts.length > 1) {
      cx.save(); cx.lineCap = "round"; cx.lineJoin = "round"; cx.shadowColor = "#e040c8"; cx.shadowBlur = 12;
      for (let i = 1; i < pts.length; i++) { const k = i / pts.length; cx.globalAlpha = k; cx.strokeStyle = k > .8 ? "#fff" : "#ff6fd8"; cx.lineWidth = 1 + k * 7; cx.beginPath(); cx.moveTo(pts[i - 1].x, pts[i - 1].y); cx.lineTo(pts[i].x, pts[i].y); cx.stroke(); }
      cx.restore();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      p.vx *= p.drag ** f; p.vy = p.vy * p.drag ** f + p.g * f; p.x += p.vx * f; p.y += p.vy * f; p.rot += p.spin * f;
      cx.save(); cx.translate(p.snap ? Math.round(p.x) : p.x, p.snap ? Math.round(p.y) : p.y); if (!p.norot && p.rot) cx.rotate(p.rot);
      p.draw(p, p.age / p.life); cx.restore();
    }
    if (parts.length || pts.length) requestAnimationFrame(tick); else { running = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  // spawn by distance moved, so fast swipes leave a full trail and standing still leaves nothing
  let lx = null, ly = null;
  const STEP = { sparkles: 14, hearts: 22, stars: 16, pixels: 10, bubbles: 22, matrix: 24, snow: 18, fire: 8 };
  addEventListener("pointermove", e => {
    const f = TRAILS[cfg.trail]; if (!f) { lx = null; return; }
    const x = e.clientX + 9, y = e.clientY + 15; // trails come out of the bottom end of the arrow, not its tip
    if (lx === null) { lx = x; ly = y; }
    const d = Math.hypot(x - lx, y - ly);
    if (cfg.trail === "comet") { if (d > 1) { f(x, y); lx = x; ly = y; } return; }
    const n = Math.min(d / (STEP[cfg.trail] || 14) | 0, 6);
    for (let i = 1; i <= n; i++) f(lx + (x - lx) * i / n, ly + (y - ly) * i / n);
    if (n) { lx = x; ly = y; }
  }, { passive: true, capture: true });
  addEventListener("pointerdown", e => { const f = CLICKS[cfg.click]; if (f && e.button === 0) f(e.clientX, e.clientY); }, { passive: true, capture: true });

  if (window.BUFFER_DEMO) { window.bufferFx = c => { cfg = { ...DEF, ...c }; }; return; } // settings demo drives it itself
  chrome.storage.sync.get(DEF, got => { cfg = { ...DEF, ...got }; });
  chrome.storage.onChanged.addListener(ch => { for (const k in ch) if (k in DEF) cfg[k] = ch[k].newValue; });
})();
