// phishing guard: when a page asks for a password, buffer checks if the site is pretending to be a big brand.
// fake letters (xn--), swapped look-alikes (paypa1, rnicrosoft), a brand name glued onto some other domain
// (paypal-login.xyz, paypal.com.evil.io). everything is checked on ur pc, no list gets sent anywhere.
(() => {
  if (window !== top || !/^https?:$/.test(location.protocol)) return;
  const BRANDS = { paypal: [], google: ["googleusercontent", "googleapis", "googlemail", "googlesource"], microsoft: ["microsoftonline"], apple: [], icloud: [],
    amazon: ["amazonaws"], facebook: ["facebookmail"], instagram: [], netflix: [], steam: ["steampowered", "steamcommunity", "steamstatic", "steamgames"],
    discord: ["discordapp"], epicgames: [], roblox: [], binance: [], coinbase: [], metamask: [], ebay: [], spotify: [], twitch: [], github: ["githubusercontent", "githubassets"],
    tiktok: [], whatsapp: [], telegram: [], outlook: [], dropbox: [], dhl: [], sparkasse: [], chase: [], wellsfargo: [], bankofamerica: [], revolut: [], klarna: [],
    linkedin: [], snapchat: [], twitter: [], playstation: [], xbox: [], nintendo: [], riotgames: [], blizzard: [], battle: [] };
  const PART2 = /^(co|com|net|org|gov|ac|edu)$/;
  const h = location.hostname.toLowerCase(), labels = h.split(".");
  const reg = labels.length > 2 && PART2.test(labels[labels.length - 2]) ? labels[labels.length - 3] : labels[labels.length - 2] || h; // "paypal" from paypal.co.uk
  const norm = s => s.replace(/rn/g, "m").replace(/vv/g, "w").replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/8/g, "b").replace(/[-_]/g, "");
  const near = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a === b) return false; let i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    return d + (a.length - i) + (b.length - j) === 1; };
  function verdict(){
    if (h.includes("xn--")) return { why: "this address uses look-alike letters from other alphabets. it can look exactly like a real site.", brand: null };
    for (const [b, ok] of Object.entries(BRANDS)) {
      if (reg === b || ok.includes(reg)) return null; // the real thing
      // brand as its own word inside a label ("paypal-login", "secure-paypal"), not hidden in a longer word ("purchase" has "chase")
      const word = new RegExp(`(^|-)${b}(-|$)`), subs = labels.slice(0, -1);
      if (b.length >= 5 && (norm(reg) === b || near(reg, b) || near(norm(reg), b))) return { why: `this is <b>${h}</b>, not ${b}. one letter is off.`, brand: b };
      if (subs.some(l => word.test(l) || word.test(l.replace(/rn/g, "m").replace(/0/g, "o").replace(/1/g, "l")))) return { why: `"${b}" is in the address, but the real site behind it is <b>${labels.slice(-2).join(".")}</b>. that's not ${b}.`, brand: b };
    }
    return null;
  }
  let shown = false;
  function check(){
    if (shown || !document.querySelector("input[type=password]")) return;
    chrome.storage.sync.get({ phish: false, phishOk: [], fpSkip: [] }, c => {
      if (!c.phish || c.phishOk.includes(h) || c.fpSkip.some(x => h === x || h.endsWith("." + x))) return;
      const v = verdict(); if (!v) return; shown = true;
      const bar = document.createElement("div"); bar.id = "buffer-phish";
      bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483647;background:#d43fd4;color:#fff;font:700 14px/1.4 'Courier New',monospace;padding:12px 16px;border-bottom:4px solid #000;box-shadow:0 6px 0 #0004;display:flex;gap:14px;align-items:center";
      bar.innerHTML = `<span style="font:24px Impact,sans-serif;color:#ffe14d;text-shadow:2px 2px 0 #000">careful!</span><span style="flex:1">buffer thinks this site might be fake. ${v.why} don't type ur password unless ur sure.</span>`;
      const b = (t, f) => { const x = document.createElement("button"); x.textContent = t; x.style.cssText = "font:700 12px 'Courier New',monospace;background:#fff;color:#000;border:3px solid #000;box-shadow:3px 3px 0 #000;padding:6px 10px;cursor:pointer"; x.onclick = f; bar.append(x); };
      b("get me out", () => { history.length > 1 ? history.back() : location.replace("about:blank"); });
      b("i trust this site", () => { chrome.storage.sync.set({ phishOk: [...c.phishOk, h] }); bar.remove(); });
      document.documentElement.append(bar);
    });
  }
  check(); addEventListener("focusin", e => { if (e.target?.type === "password") check(); }, true);
  new MutationObserver(check).observe(document.documentElement, { childList: true, subtree: true });
})();
