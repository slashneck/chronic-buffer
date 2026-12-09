// little looping demos under each settings tab: a mini "screen" that shows what the feature does.
// cursor fx runs the real effect code (demo-fx.html). the rest are short scripted loops.
// a loop only runs while its tab is open.
(() => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const el = (tag, cls, html = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
  const CURSOR = `<svg viewBox="0 0 18 18"><path d="M2 1 L2 15 L6 11 L9 17 L11 16 L8 10 L14 10 Z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

  // a fake website + a fake mouse
  function screen(sec, label) {
    const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ " + label));
    const scr = el("div", "demo-scr", `<div class="ds-bar"><i></i><i></i><i></i></div><div class="ds-body"><div class="ds-main"><div class="ds-b" style="height:64px"></div><div class="ds-t" style="width:80%"></div><div class="ds-t" style="width:62%"></div><div class="ds-t" style="width:72%"></div><div class="ds-b" style="height:36px"></div></div><div class="ds-side"><div class="ds-b" style="height:44px"></div><div class="ds-b" style="height:44px"></div></div></div>`);
    const mouse = el("div", "ds-mouse", CURSOR); scr.append(mouse);
    wrap.append(scr); sec.append(wrap);
    const move = async (x, y, ms = 600) => { mouse.style.transition = `left ${ms}ms cubic-bezier(.45,0,.25,1),top ${ms}ms cubic-bezier(.45,0,.25,1)`; mouse.style.left = x + "%"; mouse.style.top = y + "%"; await sleep(ms); };
    const click = async () => { mouse.classList.add("down"); await sleep(140); mouse.classList.remove("down"); await sleep(120); };
    return { scr, mouse, move, click, visible: () => sec.classList.contains("on") };
  }
  const loop = (s, body) => (async () => { for (;;) { if (!s.visible()) { await sleep(400); continue; } try { await body(); } catch { await sleep(500); } } })();

  const DEMOS = {

    phone(sec) {
      const s = screen(sec, "qr code in the popup, phone scans it, page opens there");
      const qr = el("div", "ds-qr", ""); for (let i = 0; i < 49; i++) qr.append(el("i", Math.random() < .5 || [0,1,7,8,5,6,13,12,35,36,42,43].includes(i) ? "on" : ""));
      const ph = el("div", "ds-qphone", `<div class="scr"><div class="ds-b" style="height:30px"></div><div class="ds-t" style="width:80%"></div><div class="ds-t" style="width:60%"></div><div class="ds-b" style="height:22px"></div></div><div class="laser"></div>`);
      s.scr.append(qr, ph);
      loop(s, async () => {
        s.mouse.style.opacity = 0; qr.classList.remove("in"); ph.className = "ds-qphone"; await sleep(500);
        qr.classList.add("in"); await sleep(900);
        ph.classList.add("in"); await sleep(800); ph.classList.add("scan"); await sleep(1100);
        ph.classList.add("open"); const b = el("div", "ds-badge", "📱 opened"); s.scr.append(b); await sleep(1700); b.remove(); await sleep(400);
      });
    },

    grab(sec) {
      const s = screen(sec, "every pic on the page lands in one grid. pick, download.");
      const grid = el("div", "ds-ggrid", ""); const cols = ["#ff6fc1", "#5ad1ff", "#ffe600", "#8cff32", "#b98cff", "#ff8a1f"];
      s.scr.append(grid);
      loop(s, async () => {
        s.mouse.style.opacity = 0; grid.innerHTML = ""; grid.classList.remove("in");
        const pics = [...s.scr.querySelectorAll(".ds-b")].slice(0, 6); pics.forEach((p, i) => { p.style.transition = "background .3s"; p.style.background = cols[i]; });
        await sleep(900);
        pics.forEach(p => p.style.background = ""); grid.classList.add("in");
        const GP = ["scene1", "feed2", "scene3", "feed5", "scene4", "scene2"];
        for (let i = 0; i < 6; i++) { const c = el("div", "c", ""); c.style.background = `${cols[i]} url(art/demo/${GP[i]}.webp) center/cover`; grid.append(c); await sleep(140); }
        await sleep(400);
        for (const i of [0, 2, 3, 5]) { grid.children[i].classList.add("on"); await sleep(260); }
        const b = el("div", "ds-badge", "⬇ saved 4 files"); s.scr.append(b); await sleep(1700); b.remove(); await sleep(400);
      });
    },

    shot(sec) {
      const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ buffer scrolls, snaps each part, glues them into one picture"));
      const scr = el("div", "demo-scr", `<div class="ds-bar"><i></i><i></i><i></i></div>`);
      const page = el("div", "ds-page"), long = el("div", "ds-long"), out = el("div", "ds-out"), flash = el("div", "ds-flash");
      const H = [40, 10, 10, 30, 10, 44, 10, 10, 26, 10, 38, 10, 10, 30, 10, 10];
      H.forEach(h => long.append(el("div", h > 12 ? "ds-b" : "ds-t", "")));
      [...long.children].forEach((c, i) => c.style.height = H[i] + (H[i] > 12 ? "px" : "px"));
      page.append(long, el("div", "ds-frame"), flash); scr.append(page, el("div", "ds-arrow", "→"), out);
      wrap.append(scr); sec.append(wrap);
      const s = { visible: () => sec.classList.contains("on") };
      loop(s, async () => {
        out.innerHTML = ""; long.style.transition = "none"; long.style.top = "0px"; await sleep(500); long.style.transition = "";
        for (let k = 0; k < 4; k++) {
          long.style.top = -k * 120 + "px"; await sleep(650);
          flash.classList.remove("go"); void flash.offsetWidth; flash.classList.add("go");
          const sl = el("div", "sl", "<i></i><i></i><i></i>"); out.append(sl); await sleep(500);
        }
        const badge = el("div", "ds-badge", "📋 copied"); scr.append(badge); await sleep(1600); badge.remove(); await sleep(600);
      });
    },
    fx(sec) {
      const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ a few of the looks. pick urs above"));
      const f = el("iframe", "demo-scr"); f.src = "demo-fx.html"; f.title = "cursor fx preview"; f.tabIndex = -1; f.style.pointerEvents = "none";
      wrap.append(f); sec.append(wrap);
    },

    sweep(sec) {
      const s = screen(sec, "a cookie banner shows up. buffer says no for u.");
      loop(s, async () => {
        s.mouse.style.opacity = 0;
        const ban = el("div", "ds-cookie", `<b>🍪 we value ur privacy</b><span>we and our 847 partners use cookies to...</span><div><button class="ok">accept all</button><button class="no">reject all</button></div>`);
        s.scr.append(ban); await sleep(50); ban.classList.add("in"); await sleep(1300);
        const no = ban.querySelector(".no"); no.classList.add("hit"); await sleep(500);
        const badge = el("div", "ds-badge", "🧹 swept"); s.scr.append(badge);
        ban.classList.add("out"); await sleep(500); ban.remove(); await sleep(1200); badge.remove(); await sleep(900);
      });
    },

    img(sec) {
      // a picture feed. buffer grabs one, drops it on the zone, finds where it came from.
      const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ see a pic u like. drag it onto buffer. get the source."));
      const scr = el("div", "demo-scr ds-feed"); wrap.append(scr); sec.append(wrap);
      const grid = el("div", "ds-grid"); scr.append(grid);
      const likes = ["2.1k", "847", "12k", "306", "5.4k", "991"];
      const PICS = ["scene3", "feed1", "scene2", "feed4", "scene4", "feed6"]; // new big scenes mixed with the old feed pics
      const tiles = likes.map((n, i) => { const t = el("div", "ds-tile", `<img src="art/demo/${PICS[i]}.webp" alt=""><span>♥ ${n}</span>`); grid.append(t); return t; });
      const zone = el("div", "ds-zone", `<img src="art/s-img.webp" alt=""><span>drop it here</span>`); scr.append(zone);
      const mouse = el("div", "ds-mouse", CURSOR); scr.append(mouse);
      const ease = "cubic-bezier(.45,0,.25,1)";
      const at = (e, x, y, ms) => { e.style.transition = `left ${ms}ms ${ease},top ${ms}ms ${ease}`; e.style.left = x + "px"; e.style.top = y + "px"; return sleep(ms); };
      const s = { visible: () => sec.classList.contains("on") };
      let k = 0;
      loop(s, async () => {
        const t = tiles[k++ % tiles.length], R = scr.getBoundingClientRect(), r = t.getBoundingClientRect(), z = zone.getBoundingClientRect();
        const tx = r.left - R.left + r.width / 2, ty = r.top - R.top + r.height / 2;
        await at(mouse, R.width * 0.5, R.height * 0.9, 10); await sleep(300);
        await at(mouse, tx, ty, 800); t.classList.add("aim"); await sleep(250);
        mouse.classList.add("down"); zone.classList.add("in");
        const g = el("div", "ds-ghost", `<img src="${t.querySelector("img").src}" alt="">`); g.style.left = tx - 34 + "px"; g.style.top = ty - 34 + "px"; scr.append(g); await sleep(150);
        const zx = z.left - R.left + z.width / 2, zy = z.top - R.top + z.height / 2;
        await Promise.all([at(mouse, zx, zy, 900), at(g, zx - 34, zy - 34, 900)]);
        zone.classList.add("hot"); mouse.classList.remove("down"); t.classList.remove("aim"); g.remove();
        zone.querySelector("span").textContent = "sniffing..."; await sleep(900);
        const res = el("div", "ds-result", `<img src="${t.querySelector("img").src}" alt=""><div><b>🔍 found it</b><span>original post by the artist</span><span>+ ${3 + (k * 7) % 20} reposts</span></div>`); scr.append(res); await sleep(30); res.classList.add("in");
        await sleep(2300); res.remove(); zone.classList.remove("in", "hot"); zone.querySelector("span").textContent = "drop it here"; await sleep(500);
      });
    },

    nap(sec) {
      const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ tabs u forget about fall asleep + free up ram"));
      const scr = el("div", "demo-scr ds-tabs"); wrap.append(scr); sec.append(wrap);
      const names = ["youtube", "some recipe", "reddit thread", "docs", "that one wiki"];
      const tabs = names.map((n, i) => { const t = el("div", "ds-tab" + (i === 0 ? " act" : ""), `<i>●</i><span>${n}</span>`); scr.append(t); return t; });
      const ram = el("div", "ds-ram", `ram used <b>1.9 GB</b><div><i style="width:76%"></i></div>`); scr.append(ram);
      const s = { visible: () => sec.classList.contains("on") };
      loop(s, async () => {
        await sleep(900);
        for (const [i, gb] of [[2, "1.4"], [4, "1.0"], [3, "0.7"]]) {
          tabs[i].classList.add("zz"); tabs[i].querySelector("i").textContent = "💤";
          ram.querySelector("b").textContent = gb + " GB"; ram.querySelector("div i").style.width = (gb / 2.5 * 100) + "%"; await sleep(1100);
        }
        await sleep(1400);
        tabs.forEach(t => { t.classList.remove("zz"); t.querySelector("i").textContent = "●"; });
        ram.querySelector("b").textContent = "1.9 GB"; ram.querySelector("div i").style.width = "76%"; await sleep(600);
      });
    },

    eat(sec) {
      const s = screen(sec, "hover. click. gone. ctrl+z spits it back out.");
      const ad = el("div", "ds-ad", "BUY NOW!!! 🤑<small>ad</small>"); s.scr.querySelector(".ds-side").prepend(ad);
      loop(s, async () => {
        s.mouse.style.opacity = 1; ad.classList.remove("gone"); await s.move(30, 80, 10); await sleep(500);
        await s.move(86, 32, 800); ad.classList.add("aim"); await sleep(500);
        await s.click(); ad.classList.remove("aim"); ad.classList.add("gone");
        const chomp = el("div", "ds-chomp", "CHOMP"); chomp.style.left = "78%"; chomp.style.top = "26%"; s.scr.append(chomp);
        await sleep(900); chomp.remove(); await s.move(50, 60, 700); await sleep(1500);
      });
    },

    ig(sec) {
      // left: a reel with the real player bar. right: the feed scrolling, every video post gets the bar too.
      const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ reels + the feed get a real video player"));
      const bar = d => `<div class="ds-ctl"><span>▶</span><div class="ds-prog"><i style="animation-duration:${d}s"></i><b style="animation-duration:${d}s"></b></div><span>1×</span><span>⛶</span></div>`;
      const posts = [1, 4, 2, 6, 3, 5].map((n, i) => `<div class="ds-post"><div class="ds-ph"><i></i>user_${["mochi", "pixl", "nyan", "glitch", "soft", "zzz"][i]}</div><div class="ds-media" style="background-image:url(art/demo/feed${n}.webp)">${bar(5 + i)}</div><div class="ds-pt">♥ ${["2.1k", "847", "12k", "306", "5.4k", "991"][i]}</div></div>`).join("");
      const scr = el("div", "demo-scr ds-ig", `<div class="ds-phone"><div class="ds-vid" style="background-image:url(art/demo/feed3.webp)">${bar(6)}</div><small>reels</small></div><div class="ds-phone wide"><div class="ds-scroll">${posts}${posts}</div><small>feed</small></div>`);
      wrap.append(scr); sec.append(wrap);
    },

    fp(sec) {
      // what a site can read about u. with buffer on, the tell-tale parts come out different every time.
      const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ what sites read about u. buffer makes it lie."));
      const scr = el("div", "demo-scr ds-fp"); wrap.append(scr); sec.append(wrap);
      const hex = n => [...Array(n)].map(() => "0123456789abcdef"[Math.random() * 16 | 0]).join("");
      const rows = [["canvas fingerprint", () => hex(16), true], ["webgl image", () => hex(12), true], ["audio fingerprint", () => (124.04 + Math.random() * 0.01).toFixed(8), true],
        ["screen", () => "1920 × 1080", false], ["timezone", () => "Europe/Berlin", false], ["your id", () => "#" + hex(8), true]];
      const tbl = el("div", "ds-fptbl", rows.map(([k]) => `<div><span>${k}</span><b></b></div>`).join("")); scr.append(tbl);
      const tag = el("div", "ds-fptag", ""); scr.append(tag);
      const cells = [...tbl.querySelectorAll("b")];
      const s = { visible: () => sec.classList.contains("on") };
      const fixed = rows.map(r => r[1]());
      loop(s, async () => {
        tag.textContent = "😐 buffer off: same every visit = easy to follow"; tag.className = "ds-fptag off";
        cells.forEach((c, i) => { c.textContent = fixed[i]; c.className = ""; });
        await sleep(2600);
        tag.textContent = "🎭 buffer on: new noise every visit"; tag.className = "ds-fptag on";
        for (let n = 0; n < 4; n++) { rows.forEach(([, f, noisy], i) => { if (!noisy) return; const c = cells[i]; c.textContent = f(); c.className = "flip"; setTimeout(() => c.className = "", 300); }); await sleep(1100); }
      });
    },

    snitch(sec) {
      const wrap = el("div", "demo"); wrap.append(el("div", "demo-cap", "▶ buffer counts who's watching"));
      const scr = el("div", "demo-scr ds-snitch"); wrap.append(scr); sec.append(wrap);
      const icon = el("div", "ds-icon", `<img src="icons/buffer.png" alt=""><b>0</b>`); const list = el("ul", "ds-list"); scr.append(icon, list);
      const s = { visible: () => sec.classList.contains("on") };
      loop(s, async () => {
        list.innerHTML = ""; icon.querySelector("b").textContent = "0"; await sleep(700);
        const who = ["google analytics", "facebook pixel", "tiktok pixel", "hotjar", "doubleclick", "criteo"];
        for (let i = 0; i < who.length; i++) { const li = el("li", "", "👀 " + who[i]); list.append(li); icon.querySelector("b").textContent = i + 1; icon.classList.add("bump"); await sleep(120); icon.classList.remove("bump"); await sleep(480); }
        await sleep(2200);
      });
    },
  };

  for (const [k, make] of Object.entries(DEMOS)) { const sec = document.querySelector(`section[data-tab="${k}"]`); if (sec) make(sec); }
})();
