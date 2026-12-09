// fingerprint scrambler (runs in the page itself, before the site's own code).
// sites can recognize u by how ur pc draws a hidden picture (canvas/webgl) or processes a sound (audio).
// this nudges a few of those values by an invisible amount, with a fresh random seed every page load,
// so the "fingerprint" never comes out the same twice. nothing u see or hear changes.
(() => {
  if (window.__bufFp) return; window.__bufFp = 1;
  // always loaded; stays off until fp-gate.js (which can read buffer's settings) says this site gets it.
  // settings need a moment to load, but fingerprint scripts run right away. so the last answer for this site is kept in the
  // site's own storage and read instantly; the fresh answer from fp-gate.js follows a few ms later and updates it.
  let on = false; try { on = localStorage.getItem("__bfp") === "1"; } catch {}
  if (on) window.__bufFp = 2;
  document.addEventListener("buffer-fp", e => { on = e.detail === "on"; window.__bufFp = on ? 2 : 1; });

  let s = crypto.getRandomValues(new Uint32Array(1))[0];
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seed = s;
  // flips the lowest bit of a few colour values. only on fully solid pixels: see-through pixels lose their colour when the
  // picture is saved as png, so noise there just vanished (why it did nothing on small, mostly empty test canvases).
  // same canvas content -> same noise within this page load, so a site checking twice sees a stable value.
  const noisy = (data, len) => {
    const px = len >> 2; if (px < 4) return;
    let h = seed ^ len; for (let i = 0; i < Math.min(len, 8192); i += 61) h = Math.imul(h ^ data[i], 16777619);
    const want = Math.min(64, Math.max(6, (px / 400) | 0)); let n = 0;
    for (let k = 0; k < want * 40 && n < want; k++) {
      h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
      const p = ((h >>> 0) % px) * 4; if (data[p + 3] !== 255) continue;
      data[p + ((h >>> 5) % 3)] ^= 1; n++;
    }
  };
  // wrapping with a Proxy keeps the function looking like the browser's own (toString, name, length)
  const mine = new WeakSet();
  const wrap = (obj, name, fn) => { const o = obj && obj[name]; if (typeof o !== "function" || mine.has(o)) return;
    const p = new Proxy(o, { apply: (t, self, args) => on ? fn(t, self, args) : Reflect.apply(t, self, args) }); mine.add(p); obj[name] = p; };

  // everything gets installed per window: this page and every same-site frame it makes,
  // because a classic trick is to grab clean canvas functions from a fresh empty iframe.
  const seen = new WeakSet();
  function install(w){
    try { if (!w || seen.has(w)) return; seen.add(w); } catch { return; }
    const C2D = w.CanvasRenderingContext2D?.prototype, CAN = w.HTMLCanvasElement?.prototype, OFF = w.OffscreenCanvasRenderingContext2D?.prototype;
    const getID = C2D?.getImageData, putID = C2D?.putImageData;
    for (const P of [C2D, OFF]) wrap(P, "getImageData", (t, self, a) => { const d = Reflect.apply(t, self, a); try { noisy(d.data, d.data.length); } catch {} return d; });
    // toDataURL / toBlob: copy the canvas, add the noise to the copy, export the copy (the visible canvas is untouched)
    const noisyCopy = cv => { const W = cv.width, H = cv.height; if (!W || !H || W * H > 4e6) return null;
      try { const c = w.document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.drawImage(cv, 0, 0); const d = getID.call(x, 0, 0, W, H); noisy(d.data, d.data.length); putID.call(x, d, 0, 0); return c; } catch { return null; } };
    wrap(CAN, "toDataURL", (t, self, a) => Reflect.apply(t, noisyCopy(self) || self, a));
    wrap(CAN, "toBlob", (t, self, a) => Reflect.apply(t, noisyCopy(self) || self, a));
    for (const P of [w.WebGLRenderingContext?.prototype, w.WebGL2RenderingContext?.prototype])
      wrap(P, "readPixels", (t, self, a) => { const r = Reflect.apply(t, self, a); const px = a[6]; if (px && px.length) try { noisy(px, px.length); } catch {} return r; });
    // audio: a whisper of noise (around 1/10,000,000, way below hearing) on read-back
    const touched = new WeakSet();
    wrap(w.AudioBuffer?.prototype, "getChannelData", (t, self, a) => { const d = Reflect.apply(t, self, a);
      if (!touched.has(d)) { touched.add(d); for (let i = 0; i < d.length; i += 100) d[i] += (rnd() - 0.5) * 1e-7; } return d; });
    wrap(w.AnalyserNode?.prototype, "getFloatFrequencyData", (t, self, a) => { const r = Reflect.apply(t, self, a); const d = a[0]; if (d) for (let i = 0; i < d.length; i += 10) d[i] += (rnd() - 0.5) * 1e-4; return r; });
    // ---- deeper: the stuff that describes ur hardware. answered with the most common values so u blend in ----
    // graphics card name (webgl "unmasked renderer"): one of the most unique things about a pc
    for (const P of [w.WebGLRenderingContext?.prototype, w.WebGL2RenderingContext?.prototype])
      wrap(P, "getParameter", (t, self, a) => a[0] === 37445 ? "Google Inc. (Intel)" : a[0] === 37446 ? "ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)" : Reflect.apply(t, self, a));
    // cpu cores + ram: most pcs report 8 + 8
    const NAV = w.Navigator?.prototype, getter = (P, k, fn) => { const d = P && Object.getOwnPropertyDescriptor(P, k); if (!d?.get || mine.has(d.get)) return;
      const g = new Proxy(d.get, { apply: (t, self, a) => on ? fn(Reflect.apply(t, self, a)) : Reflect.apply(t, self, a) }); mine.add(g); Object.defineProperty(P, k, { ...d, get: g }); };
    getter(NAV, "hardwareConcurrency", v => v > 8 ? 8 : v);
    getter(NAV, "deviceMemory", v => v > 8 ? 8 : v);
    // battery level + charge time can link u across sites for a few minutes: everyone is "plugged in, full"
    wrap(NAV, "getBattery", (t, self, a) => Reflect.apply(t, self, a).then(b => new Proxy(b, { get: (o, k) => k === "level" ? 1 : k === "charging" ? true : k === "chargingTime" ? 0 : k === "dischargingTime" ? Infinity : (typeof o[k] === "function" ? o[k].bind(o) : o[k]) })));
    // installed fonts get measured through text width: a tiny per-page nudge (way below a pixel) breaks the measurement
    const TM = w.TextMetrics?.prototype; const fuzz = 1 + ((seed & 0xff) - 128) * 1e-7;
    getter(TM, "width", v => v * fuzz);
    // frames made by this window get the same treatment the moment the page touches them
    const IF = w.HTMLIFrameElement?.prototype;
    for (const k of ["contentWindow", "contentDocument"]) {
      const d = IF && Object.getOwnPropertyDescriptor(IF, k); if (!d?.get || mine.has(d.get)) continue;
      const g = new Proxy(d.get, { apply: (t, self, a) => { const r = Reflect.apply(t, self, a); try { install(k === "contentWindow" ? r : r?.defaultView); } catch {} return r; } });
      mine.add(g); Object.defineProperty(IF, k, { ...d, get: g });
    }
  }
  install(window);
})();
