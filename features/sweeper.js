// popup sweeper: cookie banners get "reject" / "only necessary". never "accept".
// if there's no reject button, the banner just gets deleted. newsletter popups get deleted too.
(() => {
  if (window.__bufSweep) return; window.__bufSweep = 1;
  const inFrame = window.top !== window;
  // inside iframes only consent-manager frames (sourcepoint, trustarc...) are touched
  if (inFrame && !/consent|privacy|cmp|cookie|gdpr|sourcepoint|trustarc|truste/i.test(location.href)) return;

  // words that mean NO. checked first so a "reject" button is never mistaken for anything else
  const REJECT = /^(reject( all)?( cookies)?|decline( all)?( cookies)?|deny( all)?|refuse( all)?|disagree|i disagree|no,? thanks|(use )?(only )?(strictly )?(necessary|essential|required)( cookies)?( only)?|accept (only )?(necessary|essential|required)( cookies)?( only)?|allow (only )?(necessary|essential|required|selected)( cookies)?( only)?|continue without (accepting|agreeing|consent)|alle ablehnen|ablehnen|nicht zustimmen|nur (notwendige|erforderliche|essenzielle|technisch notwendige)( cookies)?( (akzeptieren|zulassen|erlauben))?|weiter ohne (einwilligung|zustimmung|zu akzeptieren)|tout refuser|refuser( tout)?|continuer sans accepter|rechazar( todo| todas)?|rifiuta( tutto)?|weigeren|alles weigeren|avvisa( alla)?|odrzuć wszystkie|odmítnout vše)$/i;
  // anything that says yes. a button matching this is NEVER clicked
  const YES = /accept all|allow all|agree|zustimmen|alle akzeptieren|akzeptieren und|einverstanden|annehmen|alle (cookies )?zulassen|tout accepter|j'accepte|aceptar|accetta|ok,? got it|^ok$|got it|i understand|verstanden|continue$|manage|settings|einstellungen|preferences|anpassen|customi[sz]e|more options|details|subscri|abonn|abo\b|kaufen|buy|pay|zahl|€|\$|£|premium|plus\b|ad-?lite|ad-?free|werbefrei|pur\b|log ?in|sign ?in|anmelden|registr/i;
  // known consent managers: their reject buttons by id/class
  const KNOWN = ["#onetrust-reject-all-handler", ".ot-pc-refuse-all-handler", "#CybotCookiebotDialogBodyButtonDecline", "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll",
    "#didomi-notice-disagree-button", ".didomi-continue-without-agreeing", "[data-testid='uc-deny-all-button']", "#truste-consent-required", ".cmpboxbtnno",
    ".sp_choice_type_REJECT_ALL", "[data-cookiebanner='accept_only_essential_button']", "button[data-cookiebanner='decline_all']", ".fc-cta-do-not-consent",
    "#cookiescript_reject", ".cky-btn-reject", "#wt-cli-reject-btn", ".cmplz-deny", "#hs-eu-decline-button", ".osano-cm-denyAll", "[data-action='reject-all']"];
  const BANNER = /cookie|consent|gdpr|cmp|onetrust|cookiebot|didomi|usercentrics|truste|qc-cmp|sp_message|privacy-?(banner|notice|popup)|cc-window|cookie-?law|cky-|cmplz|osano/i;
  const NEWS = /newsletter|subscribe|abonn|sign ?up for|join our|get \d+ ?% off|\d+ ?% (off|rabatt)|rabatt|discount code|gutschein|stay in the loop|don't miss/i;

  let swept = 0, lastClick = 0, busy = false;
  addEventListener("pointerdown", () => { lastClick = Date.now(); }, true);
  const label = el => (el.innerText || el.value || el.getAttribute("aria-label") || el.title || "").replace(/\s+/g, " ").trim();
  const visible = el => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const s = getComputedStyle(el); return s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.05; };
  const fixedRoot = el => { let top = null; for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === "fixed" || p === "sticky") top = e; } return top; };
  const roots = () => { const r = [document]; document.querySelectorAll("#usercentrics-root, #usercentrics-cmp-ui, aside#usercentrics-cmp-ui, #cmpwrapper, [id^='sp_message_container'], #shopify-pc__banner").forEach(h => h.shadowRoot && r.push(h.shadowRoot)); return r; };
  const unlockScroll = () => { [document.documentElement, document.body].forEach(e => { if (!e) return; const s = getComputedStyle(e); if (s.overflow === "hidden" || s.overflowY === "hidden") e.style.setProperty("overflow", "auto", "important"); if (s.position === "fixed" && e === document.body) e.style.setProperty("position", "static", "important"); }); document.documentElement.classList.remove("no-scroll", "noscroll", "modal-open"); document.body?.classList.remove("no-scroll", "noscroll", "modal-open", "overflow-hidden"); };
  // full-screen dim layers left behind after a popup is gone
  const killBackdrops = () => document.querySelectorAll("body > div, body > section").forEach(e => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if ((s.position === "fixed") && r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95 && !label(e) && +s.zIndex > 10) e.remove();
  });
  const done = what => { swept++; chrome.runtime.sendMessage({ swept: what }).catch(() => {}); };

  function rejectIn(scope){
    for (const sel of KNOWN) { const b = scope.querySelector(sel); if (b && visible(b) && !YES.test(label(b))) { b.click(); return true; } }
    const btns = [...scope.querySelectorAll("button, a[role='button'], [role='button'], input[type='button'], input[type='submit'], a")].filter(visible);
    const b = btns.find(x => { const t = label(x); return t.length < 60 && REJECT.test(t) && !YES.test(t); });
    if (b) { b.click(); return true; }
    return false;
  }
  function sweepCookies(){
    for (const r of roots()) {
      // 1) known managers or anything that looks like a cookie banner
      const cands = [...r.querySelectorAll("[id],[class],[aria-label],[role='dialog'],[role='alertdialog']")].filter(e => {
        const id = (e.id || "") + " " + (typeof e.className === "string" ? e.className : "") + " " + (e.getAttribute("aria-label") || "");
        return BANNER.test(id) && visible(e);
      });
      const textBanners = [...r.querySelectorAll("div,section,aside,dialog,form")].filter(e => e.childElementCount && e.childElementCount < 60 && /cookie|einwilligung|consent/i.test(e.innerText?.slice(0, 600) || "") && e.querySelector("button,a,[role=button]") && visible(e) && fixedRoot(e));
      // only things that really ask for consent count (a sticky footer with a privacy link doesn't)
      const asks = e => [...e.querySelectorAll("button,a,[role=button],input[type=button],input[type=submit]")].some(b => { const t = label(b); return t.length < 60 && (REJECT.test(t) || /accept|akzept|agree|zustimm|allow|zulassen|einverstanden|got it|^ok$/i.test(t)); });
      const small = e => { const f = fixedRoot(e) || e, r = f.getBoundingClientRect(); return r.height < innerHeight * 0.9 || r.width < innerWidth * 0.9 || BANNER.test(f.id + " " + f.className); };
      const all = [...new Set([...cands, ...textBanners])].filter(e => asks(e) && small(e));
      if (!all.length && r !== document) continue;
      if (rejectIn(r === document ? (all[0] ? (fixedRoot(all[0]) || all[0]) : null) || document.createElement("i") : r)) { done("cookie"); setTimeout(unlockScroll, 600); return true; }
      if (inFrame && rejectIn(document)) { done("cookie"); return true; }
      // 2) no reject button: delete the banner
      const kill = [...new Set(all.map(e => fixedRoot(e) || (r !== document ? r.host : null)).filter(Boolean))];
      if (kill.length) { kill.forEach(e => e.remove()); killBackdrops(); unlockScroll(); done("cookie"); return true; }
    }
    return false;
  }
  function sweepNewsletter(){
    if (inFrame || Date.now() - lastClick < 2500) return false; // something u just opened yourself stays
    const pops = [...document.querySelectorAll("[role='dialog'], [aria-modal='true'], dialog[open], div, section")].filter(e => {
      if (!e.querySelector("input[type='email'], input[name*='mail' i]") || e.querySelector("input[type='password']")) return false;
      const root = fixedRoot(e); if (!root || !visible(root)) return false;
      const r = root.getBoundingClientRect(); if (r.height > innerHeight * 1.2) return false;
      return NEWS.test(root.innerText?.slice(0, 800) || "");
    }).map(fixedRoot);
    const kill = [...new Set(pops)].filter(Boolean);
    if (!kill.length) return false;
    kill.forEach(e => e.remove()); killBackdrops(); unlockScroll(); done("newsletter"); return true;
  }
  // banners that live in their own frame (sourcepoint, trustarc...): the frame copy of buffer clicks reject if there is one.
  // if the banner is still up a moment later (no free reject, e.g. "reject = pay"), the main page deletes the whole thing.
  const CMP_FRAME = /consent|privacy|cmp|cookie|gdpr|sourcepoint|trustarc|truste|sp_message/i;
  const seen = new WeakMap();
  function sweepFrames(){
    if (inFrame) return false;
    const hosts = new Set();
    document.querySelectorAll("[id^='sp_message_container'], iframe").forEach(e => {
      const f = e.tagName === "IFRAME" ? e : e.querySelector("iframe");
      if (!f || !CMP_FRAME.test((f.src || "") + " " + (f.id || "") + " " + (f.title || "") + " " + (e.id || ""))) return;
      const h = e.id?.startsWith("sp_message_container") ? e : (fixedRoot(f) || f);
      if (visible(h)) hosts.add(h);
    });
    let hit = false;
    hosts.forEach(h => {
      if (!seen.has(h)) { seen.set(h, Date.now()); setTimeout(sweep, 1700); return; }
      if (Date.now() - seen.get(h) < 1500) return;
      h.remove(); hit = true;
    });
    if (hit) { document.documentElement.classList.remove("sp-message-open"); killBackdrops(); unlockScroll(); done("cookie"); }
    return hit;
  }
  function sweep(){ if (busy) return; busy = true; try { sweepCookies() || sweepFrames(); sweepNewsletter(); } catch {} busy = false; }

  chrome.storage.sync.get({ sweep: true }, c => {
    if (!c.sweep) return;
    sweep();
    // banners love to show up late, so keep watching for a while (newsletters can pop up much later)
    let t; const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(sweep, 250); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => mo.disconnect(), 90000);
  });
  chrome.runtime.onMessage.addListener((m, s, reply) => { if (m && m.sweptHere) reply(swept); });
})();
